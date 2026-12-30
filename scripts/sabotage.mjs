/* Do the test files notice when a reader is wrong? This breaks src/dashwave.js in hundreds of small ways, one at a
   time (`<` becomes `<=`, 300 becomes 301, a check is left out), and gives each broken reader the test files:

     npm run sabotage

   What nobody noticed is listed. Most of it changes nothing a Wave could show. The rest is a test file that is
   missing. */
import fs from 'node:fs'
import { registerHooks } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { checks } from '../tests/checks.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const SOURCES = Object.fromEntries(
  ['values.js', 'dashwave.js', 'proof.js'].map((name) => [name, fs.readFileSync(path.join(root, 'src', name), 'utf8').replace(/\r\n/g, '\n')]),
)
const source = (name) => SOURCES[name]

/* What is looked for, and what takes its place. */
const more = (n) => String(Number(n) + 1)
const less = (n) => String(Math.max(0, Number(n) - 1))
const CHANGES = [
  ...[[' < ', ' <= '], [' > ', ' >= '], [' && ', ' || '], [' === ', ' !== '], [' + ', ' - ']].flatMap(([a, b]) => [[a, b], [b, a]]),
  ...[['true', 'false'], ['false', 'true'], ['.trim()', ''], ['.filter(Boolean)', ''], ['must(', '((v) => v)('], [' ? ', ' && false ? ']],
  ...[['a-z', 'a-y'], ['A-Z', 'A-Y'], ['0-9', '0-8'], ['^', ''], ['$/', '/'], ["$'", "'"]],
  [/\b\d+\b/g, more],
  [/\b\d+\b/g, less],
  [/!(?=[a-zA-Z(])/g, () => ''],
  [/\\u[0-9a-f]{4}/g, () => 'x'],
  [/return fault\(.*\)/g, () => 'return undefined'],
]

function* mutants() {
  for (const file of Object.keys(SOURCES)) {
    const text = source(file)
    // The same length, without its comments and without what it says to people.
    const code = text
      .replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, (c) => c.replace(/[^\n]/g, '~'))
      .replace(/export const SAYS = [\s\S]*?\n}/, (c) => c.replace(/[^\n]/g, '~'))
      .replace(/async function getInBrowser[\s\S]*?\n}/, (c) => c.replace(/[^\n]/g, '~'))
    for (const [what, by] of CHANGES) {
      const found = typeof what === 'string' ? new RegExp(what.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g') : what
      for (const { 0: was, index } of code.matchAll(found)) {
        const now = typeof by === 'string' ? by : by(was)
        if (now !== was) yield { file, index, was, now, text: text.slice(0, index) + now + text.slice(index + was.length) }
      }
    }
  }
}

/* The broken readers never touch the disk: `dashwave.js?7` is the reader with the seventh change in it. */
function serve(all) {
  registerHooks({
    resolve(name, context, next) {
      const found = next(name, context)
      const its = context.parentURL?.split('?')[1]
      return its && name.startsWith('./') ? { ...found, url: found.url + '?' + its } : found
    },
    load(url, context, next) {
      const [at, n] = url.split('?')
      if (n === undefined) return next(url, context)
      const name = path.basename(at)
      return { format: 'module', source: all[n].file === name ? all[n].text : source(name), shortCircuit: true }
    },
  })
}

/* One thread tries every n-th of them. If a broken reader never comes to an end, the thread is stopped and another one
   goes on behind it. */
function tryFrom(first, step, count, unnoticed) {
  return new Promise((done, failed) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: { first, step } })
    let clock
    const wait = (n) => {
      clearTimeout(clock)
      clock = setTimeout(() => worker.terminate().then(() => done(tryFrom(n + step, step, count, unnoticed))), 8000)
    }
    worker.on('message', ({ n, noticed }) => {
      if (noticed === false) unnoticed.push(n)
      wait(noticed === undefined ? n : n + step)
      if (n + step >= count && noticed !== undefined) {
        clearTimeout(clock)
        done()
      }
    })
    worker.on('error', failed)
  })
}

const all = [...mutants()]
if (isMainThread) {
  const threads = Math.max(1, Math.min(6, os.availableParallelism() - 2))
  const unnoticed = []
  await Promise.all(Array.from({ length: threads }, (_, i) => tryFrom(i, threads, all.length, unnoticed)))
  console.log(`${all.length} broken readers. The tests noticed ${all.length - unnoticed.length} of them.\n`)
  for (const { file, index, was, now } of unnoticed.sort((a, b) => a - b).map((n) => all[n])) {
    const lines = source(file).slice(0, index).split('\n').length
    const line = source(file).split('\n')[lines - 1].trim()
    console.log(`${file}:${lines}  ${JSON.stringify(was)} became ${JSON.stringify(now)} in  ${line.slice(0, 110)}`)
  }
} else {
  serve(all)
  const reader = pathToFileURL(path.join(root, 'src', 'dashwave.js'))
  for (let n = workerData.first; n < all.length; n += workerData.step) {
    parentPort.postMessage({ n })
    const broken = await import(reader + '?' + n).catch(() => null)
    let noticed = !broken
    for (const check of Object.values(checks)) {
      if (noticed) break
      noticed = await (async () => check(broken))().then(() => false, () => true)
    }
    parentPort.postMessage({ n, noticed })
  }
}
