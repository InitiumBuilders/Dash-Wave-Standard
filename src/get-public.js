/* A `get` for servers (STANDARD.md, part 6):

     import { readWave } from './dashwave.js'
     import { getPublic } from './get-public.js'
     const result = await readWave(address, { get: getPublic })

   A server that fetches addresses other people type can be sent to the machines beside it. So this one opens only
   public addresses, and looks at what the name leads to, at the moment it connects. It follows no redirect, reads no
   more than a file may have, and gives up after ten seconds. It is for Node; a browser guards itself. */
import { request } from 'node:https'
import { Resolver, lookup } from 'node:dns'
import { BlockList, isIP } from 'node:net'
import { LIMITS } from './values.js'

/* IANA's lists of special addresses, and multicast. */
const CLOSED_4 = new BlockList()
for (const [net, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.31.196.0', 24],
  ['192.52.193.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['192.175.48.0', 24],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
  ['168.63.129.16', 32], // in Azure this one leads inside
])
  CLOSED_4.addSubnet(net, bits, 'ipv4')

/* Of IPv6 only the global addresses are open, without those that carry an IPv4 address inside or are examples. */
const OPEN_6 = new BlockList()
OPEN_6.addSubnet('2000::', 3, 'ipv6')
const CLOSED_6 = new BlockList()
for (const [net, bits] of [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['2620:4f:8000::', 48],
  ['3fff::', 20],
])
  CLOSED_6.addSubnet(net, bits, 'ipv6')

export function isPublic(address) {
  const family = isIP(address)
  if (family === 4) return !CLOSED_4.check(address, 'ipv4')
  if (family === 6) return OPEN_6.check(address, 'ipv6') && !CLOSED_6.check(address, 'ipv6')
  return false
}

/* Asks the name servers itself. The system's own `lookup` keeps one of Node's few threads for every slow name, and a dozen
   of them would stop every lookup in the whole program. */
function findName(host, { signal }, done) {
  const resolver = new Resolver({ timeout: 5000, tries: 1 })
  signal.addEventListener('abort', () => resolver.cancel(), { once: true })
  const found = []
  const errors = []
  const collect = (family) => (error, addresses = []) => {
    errors.push(error?.code)
    found.push(...addresses.map((address) => ({ address, family })))
    if (errors.length < 2) return
    // On some machines Node knows no name server. There the system is asked.
    if (errors.every((code) => code === 'ECONNREFUSED')) askSystem(host, signal, done)
    else done(null, found)
  }
  resolver.resolve4(host, collect(4))
  resolver.resolve6(host, collect(6))
}

/* One name after the other, so that slow ones never keep more than one thread. */
let line = Promise.resolve()
function askSystem(host, signal, done) {
  const ask = () => new Promise((next) => lookup(host, { all: true }, (error, found = []) => next(done(error, found))))
  line = line.then(() => (signal.aborted ? done(null, []) : ask()))
}

/* One address inside among good ones is enough to say no. */
const publicOnly = (find, signal) => (host, options, done) =>
  find(host, { signal }, (error, found) => {
    if (error) return done(error)
    if (!found.length || !found.every((x) => isPublic(x.address))) return done(new Error('not a public address'))
    return options.all ? done(null, found) : done(null, found[0].address, found[0].family)
  })

/* In tests `find` stands in for the DNS and `send` for https.request. `wait` is in milliseconds. */
export const makeGet = ({ find = findName, send = request, wait = 10000 } = {}) => (url, most = LIMITS.file) =>
  new Promise((resolve) => {
    const nothing = () => resolve({ status: 0 })
    const signal = AbortSignal.timeout(wait)
    let target
    try {
      target = new URL(url)
    } catch {
      return nothing()
    }
    // A bare number needs no DNS, so nobody would look at it. No home is written that way.
    if (target.protocol !== 'https:' || isIP(target.hostname.replace(/^\[|\]$/g, ''))) return nothing()
    const ask = send(target, {
      agent: false,
      lookup: publicOnly(find, signal),
      signal,
      headers: { accept: 'application/json', 'accept-encoding': 'identity', 'user-agent': 'dash-wave-reader' },
    })
    ask.on('error', nothing)
    ask.on('close', nothing) // the last thing that happens, so nobody can keep a reader waiting without an answer
    ask.on('response', (answer) => {
      const { statusCode: status, headers } = answer
      const stop = (result) => {
        resolve(result)
        ask.destroy()
      }
      if (status > 299 && status < 400) return stop({ status, moved: true })
      if (status !== 200) return stop({ status })
      const plain = !headers['content-encoding'] || headers['content-encoding'] === 'identity'
      if (!plain || !/^application\/json\s*(?:;|$)/i.test(headers['content-type'] || '')) return stop({ status: 415 })
      const parts = []
      let size = 0
      answer.on('error', nothing)
      answer.on('data', (part) => {
        parts.push(part)
        size += part.length
        // Too large is no Wave. The reader says so when it sees one byte more than it may have.
        if (size > most) stop({ status, body: ' '.repeat(most + 1) })
      })
      answer.on('end', () => {
        try {
          const body = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.concat(parts))
          resolve({ status, body })
        } catch {
          resolve({ status, body: '' }) // no UTF-8, so no Wave
        }
      })
    })
    ask.end()
  })

export const getPublic = makeGet()
