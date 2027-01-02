/*! The Dash Wave Standard, version 1 (draft): reads a Wave and checks it.
    https://github.com/InitiumBuilders/Dash-Wave-Standard
    MIT License, Copyright (c) 2026 August James
    With noble-curves and noble-hashes, MIT License, Copyright (c) 2022 Paul Miller (noble-license.txt) */

/* What this file does is written for people in STANDARD.md. Whoever changes one of them changes the other.

     checkWave(file)         is it a Wave? What comes back has nothing in it that breaks a rule
     readWave(address)       fetches one from its home, and goes from a copy to where it lives
     readList(address)       the homes of all Waves of a site
     isProven(home, entry)   does the key of a Dash address say that it belongs to this Wave?
     writeWave(wave)         a Wave as a file
     tidy(typed)             what somebody typed, as the address of a page

   There are two kinds of mistakes. Without its home, name, story and trust base a file is no Wave, and `ok` is
   false. Anything else that breaks a rule is left out and told in `faults`, and the rest still stands. */
import { sha256 } from '@noble/hashes/sha2'
import { VERSION, LIMITS, fileOf, sentence } from './values.js'
import { isHome, isLink, text, isCount, isDay, isTime, isAmount, isAsset, isSigned } from './values.js'

export { VERSION, LIMITS, fileOf, sentence }
export { isHome, isLink, isDay, isTime, isAmount, isAsset, isSigned }

const HASH = /^[0-9a-f]{64}$/
const LANGUAGE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/
const PROOF = /^[A-Za-z0-9+/]{86}[AEIMQUYcgkosw048]=$/ // 65 bytes, and the two bits left over are zero
const OTHER_ADDRESS = /^[A-Za-z0-9][A-Za-z0-9:._-]{3,119}$/
const DOCUMENT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ // 32 bytes, and each zero at the beginning is one letter

// --- a Dash address -----------------------------------------------------------------------------------

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

/* The bytes, or null if there is a letter in it that base58 doesn't have. */
export function base58(s) {
  const bytes = [] // the smallest first
  for (const letter of s) {
    let carry = BASE58.indexOf(letter)
    if (carry < 0) return null
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58
      bytes[i] = carry & 255
      carry >>= 8
    }
    while (carry) {
      bytes.push(carry & 255)
      carry >>= 8
    }
  }
  for (const letter of s) {
    if (letter !== '1') break
    bytes.push(0)
  }
  return Uint8Array.from(bytes.reverse())
}

const VERSION_BYTES = {
  0x4c: ['main', 'key'], // X…
  0x10: ['main', 'keys'], // 7…
  0x8c: ['test', 'key'], // y…
  0x13: ['test', 'keys'], // 8… or 9…
}

/* { address, network, kind, hash }, or null. One wrong letter and it is none: its last four bytes begin the double
   hash of the ones before them. */
export function dashAddress(s) {
  if (typeof s !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{26,35}$/.test(s)) return null
  const bytes = base58(s)
  if (!bytes || bytes.length !== 25) return null
  const sum = sha256(sha256(bytes.subarray(0, 21)))
  for (let i = 0; i < 4; i++) if (sum[i] !== bytes[21 + i]) return null
  const known = VERSION_BYTES[bytes[0]]
  return known ? { address: s, network: known[0], kind: known[1], hash: bytes.slice(1, 21) } : null
}

// --- what is said about a mistake ---------------------------------------------------------------------

export const SAYS = {
  'not-json': 'This is not a file a computer can read as JSON.',
  'too-big': 'The file is larger than 64 KB.',
  'too-deep': 'The file has lists in lists beyond any use, or a number without an end.',
  'not-a-wave': 'It does not say that it is a Dash Wave ("dashwave": 1).',
  newer: 'It follows a newer version than this reader knows.',
  missing: 'This part is missing.',
  'not-text': 'This has to be text.',
  empty: 'This is empty.',
  'too-long': 'This is too long.',
  'hidden-characters': 'There are hidden characters in this text.',
  'not-a-home': 'This is no address a Wave can live at.',
  'not-a-number': 'This has to be a whole number, 1 or more.',
  'not-a-day': 'This is no date. Write it like 2027-03-01.',
  'not-a-time': 'This is no time. Write it like 2027-03-01T18:00:00Z.',
  'not-a-link': 'This is no https link.',
  'not-an-amount': 'This is no amount. Write it like "12.5".',
  'not-an-asset': 'This is no name of a currency or an asset.',
  'not-signed': 'More than half of the trust base has to sign this first.',
  'not-an-address': 'This is no address. One letter may be wrong.',
  'wrong-network': 'This address belongs to the other network.',
  'not-a-signature': 'This is no signature of a Dash wallet.',
  'two-guides': 'A Wave has one Wave Guide. More than one is marked here.',
  'too-many': 'There are too many of these. The first ones are kept.',
  'more-names-than-people': 'More names stand here than people.',
  'not-a-list': 'This has to be a list.',
  'not-an-object': 'This has to be an object.',
  'not-a-hash': 'This is no hash: 64 characters, 0 to 9 and a to f.',
  'not-a-language': 'This is no language code, like en or pt-BR.',
  'not-a-document': 'This is no document of Dash Platform.',
}

// --- is it a Wave? ------------------------------------------------------------------------------------

const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x)
const has = (o, key) => o[key] !== undefined && o[key] !== null
const isHash = (s) => typeof s === 'string' && HASH.test(s)
const isLanguage = (s) => typeof s === 'string' && s.length <= LIMITS.language && LANGUAGE.test(s)
const isDocument = (s) => typeof s === 'string' && DOCUMENT.test(s) && (base58(s) || []).length === 32
const isOtherAddress = (s) => typeof s === 'string' && OTHER_ADDRESS.test(s)
const isSignature = (s) => typeof s === 'string' && PROOF.test(s)

/* The object without the fields that are not there. */
const clean = (o) => {
  for (const key of Object.keys(o)) if (o[key] === undefined) delete o[key]
  return o
}

/* Every reader has to be able to take a file, whatever it is written in. So its depth and the length of its numbers
   are looked at in the text, before anything is read from it. */
function isTame(s) {
  let deep = 0
  let digits = 0
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (/[0-9+.eE-]/.test(c)) {
      if (++digits > LIMITS.digits) return false
      continue
    }
    digits = 0
    if (c === '"') {
      for (i++; i < s.length && s[i] !== '"'; i++) if (s[i] === '\\') i++ // over a string
    } else if (c === '{' || c === '[') {
      if (++deep > LIMITS.deep) return false
    } else if (c === '}' || c === ']') deep--
  }
  return true
}

/* What stood in a file: { given }, or { no: what is wrong with it }. */
function open(s, most) {
  if (new TextEncoder().encode(s).length > most) return { no: 'too-big' }
  if (!isTame(s)) return { no: 'too-deep' }
  try {
    return { given: JSON.parse(s) }
  } catch {
    return { no: 'not-json' }
  }
}

/* Too deep, or more in it than any file can have: an object of a program can hold itself. */
function isTooMuch(x, deep = 1, left = { n: LIMITS.file }) {
  if (!x || typeof x !== 'object') return false
  if (deep > LIMITS.deep) return true
  return Object.values(x).some((y) => --left.n < 0 || isTooMuch(y, deep + 1, left))
}

/* `file` is what stood in it, as text or as an object. Back comes { ok, wave, faults }: `faults` says where something
   is wrong (`at`), which kind of mistake it is (`code`), and what to tell a person (`say`). */
export function checkWave(file) {
  if (typeof file !== 'string') {
    // As a file it would have no getters and nothing twice, so that is how it is looked at.
    if (!isTooMuch(file)) return checkWave(JSON.stringify(file) ?? '')
    return { ok: false, wave: null, faults: [{ at: '', code: 'too-deep', say: SAYS['too-deep'] }] }
  }
  const faults = []
  const fault = (at, code) => {
    faults.push({ at, code, say: SAYS[code] })
    return undefined
  }
  const none = (at, code) => {
    fault(at, code)
    return { ok: false, wave: null, faults }
  }

  const { given, no } = open(file, LIMITS.file)
  if (no) return none('', no)
  if (!isObject(given) || !Number.isInteger(given.dashwave) || given.dashwave < 1) return none('dashwave', 'not-a-wave')
  if (given.dashwave > VERSION) return none('dashwave', 'newer')

  // What a field may be. Each of these gives back the value, or undefined where there is none that keeps its rule.
  const words = (o, key, at, most, lines) => {
    if (!has(o, key)) return undefined
    const t = text(o[key], most, lines)
    return t.no ? fault(at, t.no) : t.v
  }
  const value = (o, key, at, isRight, code) => {
    if (!has(o, key)) return undefined
    return isRight(o[key]) ? o[key] : fault(at, code)
  }
  const list = (o, key, at, most, read) => {
    if (!has(o, key)) return undefined
    if (!Array.isArray(o[key])) return fault(at, 'not-a-list')
    if (o[key].length > most) fault(at, 'too-many')
    const kept = o[key]
      .slice(0, most)
      .map((x, i) => (isObject(x) ? read(x, `${at}[${i}]`) : fault(`${at}[${i}]`, 'not-an-object')))
      .filter(Boolean)
    return kept.length ? kept : undefined
  }
  const must = (v, at) => {
    if (v === undefined && !faults.some((f) => f.at === at)) fault(at, 'missing')
    return v
  }

  const readCost = (o, at) => {
    if (!has(o, 'cost')) return undefined
    if (!isObject(o.cost)) return fault(at, 'not-an-object')
    const amount = must(value(o.cost, 'amount', at + '.amount', isAmount, 'not-an-amount'), at + '.amount')
    const asset = must(value(o.cost, 'asset', at + '.asset', isAsset, 'not-an-asset'), at + '.asset')
    return amount === undefined || asset === undefined ? undefined : { amount, asset }
  }

  const readMove = (o) => {
    if (!has(o, 'next_move')) return undefined
    const move = o.next_move
    const at = 'next_move'
    if (!isObject(move)) return fault(at, 'not-an-object')
    const what = must(words(move, 'text', at + '.text', LIMITS.move), at + '.text')
    const cost = readCost(move, at + '.cost')
    const by = value(move, 'by', at + '.by', isDay, 'not-a-day')
    const since = value(move, 'since', at + '.since', isTime, 'not-a-time')
    if (what === undefined) return undefined
    if (!isSigned(move.signed)) return fault(at + '.signed', 'not-signed')
    return clean({ text: what, by, cost, signed: { by: move.signed.by, of: move.signed.of }, since })
  }

  const readPerson = (o, at) => {
    const name = must(words(o, 'name', at + '.name', LIMITS.person), at + '.name')
    const vouches_for = words(o, 'vouches_for', at + '.vouches_for', LIMITS.vouches)
    const link = value(o, 'link', at + '.link', isLink, 'not-a-link')
    if (name === undefined) return undefined
    return clean({ name, guide: o.guide === true ? true : undefined, vouches_for, link })
  }

  const readTrustBase = (o) => {
    const at = 'trust_base'
    if (!has(o, at)) return fault(at, 'missing')
    if (!isObject(o[at])) return fault(at, 'not-an-object')
    const people = must(value(o[at], 'people', at + '.people', isCount, 'not-a-number'), at + '.people')
    let named = list(o[at], 'named', at + '.named', LIMITS.named, readPerson)
    if (people === undefined) return undefined
    if (named && named.length > people) {
      fault(at + '.named', 'more-names-than-people')
      named = named.slice(0, people)
    }
    if (named && named.filter((person) => person.guide).length > 1) {
      fault(at + '.named', 'two-guides')
      named = named.map(({ guide, ...person }) => person)
    }
    return clean({ people, named })
  }

  const readDone = (o, at) => {
    const what = must(words(o, 'text', at + '.text', LIMITS.move), at + '.text')
    const on = must(value(o, 'on', at + '.on', isDay, 'not-a-day'), at + '.on')
    const link = value(o, 'link', at + '.link', isLink, 'not-a-link')
    const tx = value(o, 'tx', at + '.tx', isHash, 'not-a-hash')
    const signed = value(o, 'signed', at + '.signed', isSigned, 'not-signed')
    return what === undefined || on === undefined ? undefined : clean({ text: what, on, link, tx, signed: signed && { by: signed.by, of: signed.of } })
  }

  const readFunding = (o, at) => {
    const asset = must(value(o, 'asset', at + '.asset', isAsset, 'not-an-asset'), at + '.asset')
    if (asset === undefined) return undefined
    if (!isSigned(o.signed)) return fault(at + '.signed', 'not-signed')
    const signed = { by: o.signed.by, of: o.signed.of }
    if (asset !== 'DASH') {
      const address = must(value(o, 'address', at + '.address', isOtherAddress, 'not-an-address'), at + '.address')
      const network = words(o, 'network', at + '.network', LIMITS.network)
      return address === undefined ? undefined : clean({ asset, network, address, signed })
    }
    const dash = dashAddress(o.address)
    if (!dash) return fault(at + '.address', has(o, 'address') ? 'not-an-address' : 'missing')
    if (dash.network !== (o.network === 'test' ? 'test' : 'main')) return fault(at + '.address', 'wrong-network')
    const network = dash.network === 'test' ? 'test' : undefined
    const proof = value(o, 'proof', at + '.proof', isSignature, 'not-a-signature')
    return clean({ asset, network, address: dash.address, signed, proof })
  }

  const readLink = (o, at) => {
    const title = must(words(o, 'title', at + '.title', LIMITS.title), at + '.title')
    const url = must(value(o, 'url', at + '.url', isLink, 'not-a-link'), at + '.url')
    return title === undefined || url === undefined ? undefined : { title, url }
  }

  const wave = clean({
    dashwave: VERSION,
    home: must(value(given, 'home', 'home', isHome, 'not-a-home'), 'home'),
    name: must(words(given, 'name', 'name', LIMITS.name), 'name'),
    story: must(words(given, 'story', 'story', LIMITS.story, true), 'story'),
    next_move: readMove(given),
    trust_base: readTrustBase(given),
    done: list(given, 'done', 'done', LIMITS.done, readDone),
    funding: list(given, 'funding', 'funding', LIMITS.funding, readFunding),
    proposal: value(given, 'proposal', 'proposal', isHash, 'not-a-hash'),
    links: list(given, 'links', 'links', LIMITS.links, readLink),
    language: value(given, 'language', 'language', isLanguage, 'not-a-language'),
    platform: value(given, 'platform', 'platform', isDocument, 'not-a-document'),
    began: value(given, 'began', 'began', isDay, 'not-a-day'),
    ended: value(given, 'ended', 'ended', isDay, 'not-a-day'),
    updated: value(given, 'updated', 'updated', isTime, 'not-a-time'),
  })
  const ok = ['home', 'name', 'story', 'trust_base'].every((key) => wave[key] !== undefined)
  return { ok, wave: ok ? wave : null, faults }
}

// --- is the address theirs? ---------------------------------------------------------------------------

/* `entry` is one of `funding`. An address with several keys can't be proven this way, and neither can another coin. */
export async function isProven(home, entry) {
  if (!entry || entry.asset !== 'DASH' || !isSignature(entry.proof)) return false
  const address = dashAddress(entry.address)
  if (!address || address.kind !== 'key') return false
  const { signedBy } = await import('./proof.js') // only who needs it loads the curve
  return signedBy(address, sentence(home, entry.address), entry.proof)
}

// --- read one, from where it lives --------------------------------------------------------------------

/* A file from somebody else's site, for browsers: from that very address, sent as JSON, never more of it than it may
   have, and ten seconds at most. Where the address leads on to another one nothing is followed (`moved` says so):
   with an open redirect on somebody's site a stranger could have a Wave live there.
   A server brings a `get` of its own that opens only public addresses: get-public.js. Every `get` gives back
   { status, body }, with a body only for status 200, or { status, moved: true } where it leads on. */
async function getInBrowser(url, most = LIMITS.file) {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 10000)
  try {
    const answer = await fetch(url, {
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      redirect: 'manual',
      signal: stop.signal,
    })
    if (answer.type === 'opaqueredirect' || (answer.status > 299 && answer.status < 400))
      return { status: answer.status || 308, moved: true }
    if (answer.status !== 200) return { status: answer.status }
    if (!/^application\/json\s*(?:;|$)/i.test(answer.headers.get('content-type') || '')) return { status: 415 }
    const reader = answer.body.getReader()
    const parts = []
    let size = 0
    while (size <= most) {
      const { done, value } = await reader.read()
      if (done) break
      parts.push(value)
      size += value.length
    }
    const tooLarge = size > most
    if (tooLarge) stop.abort()
    const all = new Uint8Array(size)
    let at = 0
    for (const part of parts) {
      all.set(part, at)
      at += part.length
    }
    try {
      const body = new TextDecoder('utf-8', { fatal: !tooLarge, ignoreBOM: true }).decode(all)
      return { status: 200, body }
    } catch {
      return { status: 200, body: '' } // no UTF-8, so no Wave
    }
  } finally {
    clearTimeout(timer)
  }
}

/* `address` is the page of a Wave. Back comes { at, home, ok, wave, proven, faults, status }, and `at` says what was found:

     home        it lives there
     elsewhere   this was a copy, and what comes back is the Wave at its own home (`home`)
     copy        it names a home where no such Wave stands. Nothing of it is to be trusted
     broken      something stands there, and it isn't a Wave
     nothing     nothing could be read: it is gone, there is no signal, or its site lets no other site read it

   `proven` has one true or false for each entry of the Wave's `funding`. `proposal` isn't looked up here.
   With `stay` nobody is led to another home. That is for homes out of a list (part 8). */
export async function readWave(address, { get = getInBrowser, stay = false } = {}) {
  const look = async (home) => {
    try {
      const file = await get(fileOf(home))
      if (file && file.status === 200 && typeof file.body === 'string') return checkWave(file.body)
      return { status: (file && file.status) || 0, moved: !!(file && file.moved) }
    } catch {
      return { status: 0 }
    }
  }
  const found = async (at, home, wave, faults = []) => ({
    at,
    home,
    ok: true,
    wave,
    faults,
    status: 200,
    proven: await Promise.all((wave.funding || []).map((entry) => isProven(wave.home, entry))),
  })
  const none = (at, home, { faults = [], status = 200, moved = false } = {}) => ({
    at,
    home,
    ok: false,
    wave: null,
    faults,
    status,
    ...(moved ? { moved } : {}),
    proven: [],
  })

  if (!isHome(address)) {
    const code = 'not-a-home'
    return none('nothing', '', { status: 0, faults: [{ at: 'home', code, say: SAYS[code] }] })
  }
  const first = await look(address)
  if (first.status !== undefined) return none('nothing', address, first)
  if (!first.ok) return none('broken', address, first)
  if (first.wave.home === address) return found('home', address, first.wave, first.faults)
  const home = first.wave.home
  if (stay) return none('copy', home)
  const second = await look(home)
  if (second.ok && second.wave.home === home) return found('elsewhere', home, second.wave, second.faults)
  return none('copy', home, second)
}

/* The homes of all Waves of a site (part 8): `address` is the site, or any page of it. Back comes { ok, homes, status }.
   Read each of them with readWave(home, { stay: true }). */
export async function readList(address, { get = getInBrowser } = {}) {
  const [site] = /^https:\/\/[^/?#]+/.exec(address) || ['']
  if (!isHome(site + '/')) return { ok: false, homes: [], status: 0 }
  const file = await Promise.resolve(get(site + '/waves.json', LIMITS.list)).catch(() => null)
  const status = (file && file.status) || 0
  if (status !== 200 || typeof file.body !== 'string') return { ok: false, homes: [], status }
  const { given } = open(file.body, LIMITS.list)
  if (!isObject(given) || given.dashwave !== VERSION || !Array.isArray(given.waves)) return { ok: false, homes: [], status }
  const homes = given.waves.slice(0, LIMITS.waves).filter((home) => isHome(home) && home.startsWith(site + '/'))
  return { ok: true, homes: [...new Set(homes)], status }
}

/* What somebody typed, as the address of a page. An empty string if it can't be one. */
export function tidy(typed) {
  let s = String(typed || '').trim()
  if (!s) return ''
  if (!/^[a-z]+:\/\//i.test(s)) s = 'https://' + s
  try {
    const url = new URL(s)
    if (url.protocol === 'http:') url.protocol = 'https:'
    s = url.origin + url.pathname
  } catch {
    return ''
  }
  return s.replace(/\/wave\.json$/, '/').replace(/\.json$/, '')
}

// --- write one ----------------------------------------------------------------------------------------

export const SCHEMA = 'https://www.motus.love/waves/v1/schema.json'

/* Always in this order, so that two files can be laid beside each other. */
const FIELDS =
  'dashwave home name language story next_move trust_base done funding proposal platform links began ended updated'
    .split(' ')

export function writeWave(wave) {
  const fields = FIELDS.filter((key) => wave[key] !== undefined).map((key) => [key, wave[key]])
  const file = Object.fromEntries([['$schema', SCHEMA], ...fields])
  // A very large one is written without white space, so that it stays a Wave.
  for (const s of [JSON.stringify(file, null, 2) + '\n', JSON.stringify(Object.fromEntries(fields))])
    if (new TextEncoder().encode(s).length <= LIMITS.file) return s
  throw new RangeError(SAYS['too-big'])
}
