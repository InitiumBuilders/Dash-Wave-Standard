/* Broken files, thousands of them, for both readers at once. They have to come to the same result for every one:

     npm run fuzz                    ten thousand files
     npm run fuzz -- 200000 7        more of them, from another seed

   It begins with files that are right, breaks something in them, and gives them to src/dashwave.js and tests/reader.py.
   Where the two disagree, one of them is wrong or the text can be read in two ways. Then the file belongs into
   vectors.json. */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { checkWave, isProven, LIMITS } from '../src/dashwave.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const many = Number(process.argv[2]) || 10000
let seed = Number(process.argv[3]) || 1

/* The same seed gives the same files. */
function random() {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const below = (n) => Math.floor(random() * n)
const pick = (list) => list[below(list.length)]
const chance = (p) => random() < p
const times = (n, make) => Array.from({ length: n }, make).join('')

const { files, signing } = JSON.parse(fs.readFileSync(path.join(root, 'vectors.json'), 'utf8'))
const right = files.filter((f) => f.is_wave && f.file).map((f) => f.file)

const LETTERS = [
  ...'aZ09 .-_~!$&\'()*+,;=:@%/?#[]{}"\\<>|^`\n\r\t\0\b\x1f\x7f\x85',
  ...'\u00a0\u00ad\u0300\u034f\u061c\u115f\u1160\u1680\u180e\u2000\u200a\u200b\u200c\u200d\u200e\u200f\u2028\u2029',
  ...'\u202a\u202e\u202f\u205f\u2060\u2061\u2066\u2069\u206a\u2800\u3000\u3164\ufe0f\ufeff\uffa0\ufff9\ufffc\ufffd\uffff',
  ...['\ud83c\udf0a', '\ud83d\udc68\u200d\ud83d\udc69', '\ud800', '\udfff', '\ue000', '\u0378', '\u05d0', '\u0645', '\u20ac', '\u4e2d'],
  ...['\r\n', '\n\r', '\ud83e\udeea', '\u212a', '\u017f', '\ud83c\udff4\udb40\udc67', '\udb40\udd00', '\udb40\uddef', '\udb40\uddf0', '\udbff\udfff', '\u0660', '\u00bd', '\u2164', '\u02b0', '\u0903', '\u20dd'],
]
const HOSTS = ['example.org', 'a.b', 'a.1b', 'A.org', 'a..b', '-a.org', 'a-.org', 'a_b.org', 'xn--bcher-kva.example', '1.2.3.4', 'a']
HOSTS.push('a.org.', '[::1]', 'localhost', times(63, () => 'a') + '.org', times(64, () => 'a') + '.org', 'a.' + times(63, () => 'b'))
const PORTS = ['', '', '', ':443', ':0443', ':1', ':0', ':65535', ':65536', ':080', ':', ':99999', ':8443', ':-1', ':1a']
const PATHS = ['/', '/table', '/waves', '/waves/', '/waves/x', '/a//b', '//', '/.', '/..', '/a/.', '/a/../b', '/a.json', '/.json']
PATHS.push('/wave', '/a/wave', '/%2e%2e/b', '/a%2Fb', '/%5Cb', '/%c3%A4', '/%252e', '/%zz', '/a/', '/a b', '/%7e', '/%', '/ä', '', '?x', '#y', '/a?b#c', '/a#', '/\\', "/'()*!$&+,;=:@", '/"', '/<', '/[', '/~')
const url = () => pick(['https://', 'https://', 'https://', 'HTTPS://', 'http://', 'https:/', '//', '']) + pick(HOSTS) + pick(PORTS) + pick(PATHS)
const near = (n) => Math.max(0, n + pick([-1, 0, 0, 1, 2]))
const words = () => {
  const length = near(pick([0, 1, 3, 12, LIMITS.name, LIMITS.story, LIMITS.move, LIMITS.person, LIMITS.vouches, LIMITS.title, LIMITS.url]))
  const letter = pick(['a', 'a', '\ud83c\udf0a', '\u00e9', ' '])
  const s = times(length, () => (chance(0.02) ? pick(LETTERS) : letter))
  return pick(['', '', ' ', '\u3000', '\n']) + s + pick(['', '', ' ', '\u00a0', '\n\n'])
}
const two = (n) => String(below(n)).padStart(2, '0')
const day = () => pick(['2027', '2024', '1900', '2000', '0999', '1000', '9999', '0000', '27', '+2027']) + '-' + two(14) + '-' + two(33)
const time = () => day() + pick(['T', 'T', 'T', 't', ' ']) + two(26) + ':' + two(62) + ':' + two(62) + pick(['', '', '.1', '.123', '.1234', '.', ',5']) + pick(['Z', 'Z', 'Z', 'z', '', '+00:00'])
const digits = (n) => times(n, () => below(10))
const amount = () => pick(['', '', '-', '+', ' ']) + pick(['0', '00', '1', digits(near(15)), digits(3)]) + pick(['', '.', '.5', ',5', '.' + digits(near(18)), 'e3']) + pick(['', '', ' '])
const asset = () => pick(['DASH', 'dash', 'D.A.S.H', 'DASHX', 'xDash', 'DAS', 'USD', 'usd', 'A', 'AB', '.AB', 'A.B.', 'U S', times(near(12), () => 'A'), 'D.ASH.', 'ＤＡＳＨ', 'DÄSH'])
const hash = () => times(near(64), () => pick([...'0123456789abcdef'])).replace(/^./, () => pick([...'0aAgG']))
const addressOf = () => {
  const s = pick([signing.address, 'XagqqFetxiDb9wbartKDrXgnqLah6SqX2S', '7SQekjmcMtR25wEPPiL6m1Mb5586R5ut33', 'bc1qexample', words(), url()])
  return chance(0.3) ? s.replace(pick([...s]) || 'x', pick([...'1ABCabcOIl0 '])) : s
}
const signed = () => pick([{ by: 2, of: 3 }, { by: 1, of: 2 }, { by: 1, of: 1 }, { by: 2, of: 1 }, { by: number(), of: number() }, { by: 2 }, null, [2, 3]])
const number = () => pick([0, 1, 2, 3, -1, 1.5, 1000000, 1000001, 1e21, -0, 0.1 + 0.2, 1e-7, 4294967297, true, '3', null])
const anything = () => pick([number, words, url, day, time, amount, asset, hash, addressOf, signed, () => [], () => ({}), () => [[]], () => [null, 1, {}], () => true, () => null])()
const byName = { home: url, url, link: url, name: words, story: words, text: words, title: words, vouches_for: words, by: day, on: day, began: day }
Object.assign(byName, { ended: day, updated: time, since: time, amount, asset, tx: hash, proposal: hash, address: addressOf, proof: () => signing.signature.replace(pick([...signing.signature]), pick([...'AQgw=+/0 '])), signed, people: number, of: number })
byName.language = () => pick(['en', 'pt-BR', 'EN', 'e', 'engl', 'zh-Hant-TW', 'en-', 'en-a', 'en-abcdefghi', 'en' + times(near(4), () => '-abcdefgh')])
byName.platform = () => times(near(44), () => pick([...'123ABCabcxyz0OIl']))
byName.network = () => pick(['test', 'main', 'TEST', true, null, 1, 'Ethereum', times(near(40), () => 'n'), words()])
byName.guide = () => pick([true, false, 'true', 1, null])
byName.dashwave = () => pick([1, 1, 1, 2, 0, -1, 1.5, '1', true, null])

/* Every place in a file: the object or list it is in, and its key. */
function places(x, found = []) {
  for (const key of Object.keys(x)) {
    found.push([x, key])
    if (x[key] && typeof x[key] === 'object') places(x[key], found)
  }
  return found
}
function breakSomething(file) {
  const [where, key] = pick(places(file))
  const how = below(10)
  if (how < 4) where[key] = (byName[key] || anything)()
  else if (how < 5) where[key] = anything()
  else if (how < 6) Array.isArray(where) ? where.splice(Number(key), 1) : delete where[key]
  else if (how < 7 && typeof where[key] === 'string') {
    const s = [...where[key]]
    s.splice(below(s.length + 1), below(2), pick(LETTERS))
    where[key] = s.join('')
  } else if (how < 8 && Array.isArray(where)) where.push(...Array.from({ length: pick([1, 1, 2, 5, 10, 60]) }, () => structuredClone(pick(where))))
  else if (how < 9 && !Array.isArray(where)) where[pick(['x_new', 'Name', ' home', '__proto__x', 'constructor', 'length', 'toString'])] = anything()
  else {
    const [other, its] = pick(places(file))
    const kept = structuredClone(where[key])
    if (other[its] !== undefined && where[key] !== undefined) [where[key], other[its]] = [structuredClone(other[its]), kept]
  }
}
/* What only the text of a file can have: a name twice, numbers written in odd ways, white space, a file that ends early. */
function breakText(s) {
  const how = below(12)
  const at = below(s.length)
  if (how === 0) return s.slice(0, at)
  if (how === 1) return pick(['\ufeff', ' ', '\n', '\u00a0', '\0', '//x\n']) + s
  if (how === 2) return s + pick([' ', '\n', '}', ',', '\0', '\u00a0', 'null'])
  if (how === 3) return s.replace(/"people":\d+/, '"people":' + pick(['3.0', '3e0', '30E-1', '03', '3.', '.3', '+3', '-3', '0x3', '3.' + '0'.repeat(near(30)), '3e400', 'NaN', 'Infinity', '9007199254740993', '1' + '0'.repeat(near(31))]))
  if (how === 4) return s.replace('{', '{' + pick(['"name":"First",', '"home":1,', '"dashwave":2,', '"story":null,', '"x":' + '['.repeat(near(31)) + ']'.repeat(near(31)) + ',']))
  if (how === 5) return s.replace(/}$/, pick([',"name":"Last"', ',"updated":null', ',"dashwave":1.0', ',"trust_base":{"people":1}', ',', ',"x":"' + '\\u00' + pick(['41', '00', '7f', 'zz']) + '"']) + '}')
  if (how === 6) return s.replace(/"story":"/, '"story":"' + pick(['\\u200b', '\\ud83c', '\\ud83c\\udf0a', '\\/', '\\x', '\t', '\\u2028', '\u2028', '\\n', '\\b']))
  if (how === 7) return s.replaceAll(',"', pick([', "', ' ,\n"', ',\t"', ',\f"', ',,"', ',\u00a0"']))
  if (how === 8) return s.slice(0, at) + pick(LETTERS) + s.slice(at)
  if (how === 9) return s.slice(0, at) + s.slice(at + 1 + below(3))
  if (how === 10) return s.replace(/"/g, (q) => (chance(0.02) ? "'" : q))
  return s.replace(/true|false|null/g, (w) => pick([w, w.toUpperCase(), 'undefined']))
}
function makeFile() {
  const file = structuredClone(pick(right))
  for (let i = pick([1, 1, 1, 2, 2, 3, 5]); i > 0; i--) breakSomething(file)
  const s = JSON.stringify(file)
  return chance(0.35) ? breakText(s) : s
}

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'dash-wave-fuzz-'))
const python = ['python3', 'python'].find((name) => spawnSync(name, ['--version']).status === 0)
if (!python) throw new Error('There is no Python here, so there is no second reader to ask.')
let done = 0
let waves = 0
let slowest = 0
const different = []
while (done < many) {
  const texts = Array.from({ length: Math.min(5000, many - done) }, makeFile)
  /* A lone half of a character can't be sent in UTF-8. In a file it is written as \\ud83c, and so it is here. */
  const given = { files: texts.map((text, n) => ({ n, text: text.toWellFormed() === text ? text : text.replace(/\p{Cs}/gu, (c) => '\\u' + c.charCodeAt(0).toString(16)) })), reads: [] }
  fs.writeFileSync(path.join(folder, 'given.json'), JSON.stringify(given))
  const run = spawnSync(python, [path.join(root, 'tests/reader.py'), path.join(folder, 'given.json'), path.join(folder, 'answers.json')], { encoding: 'utf8' })
  if (run.status !== 0) throw new Error(run.stderr)
  const answers = JSON.parse(fs.readFileSync(path.join(folder, 'answers.json'), 'utf8')).files
  for (const { n, text } of given.files) {
    const begun = performance.now()
    const { ok, wave } = checkWave(text)
    slowest = Math.max(slowest, performance.now() - begun)
    const proven = await Promise.all((wave?.funding ?? []).map((entry) => isProven(wave.home, entry)))
    waves += ok
    if (answers[n].is_wave !== ok || !isDeepStrictEqual(answers[n].wave ?? null, wave && JSON.parse(JSON.stringify(wave))) || !isDeepStrictEqual(answers[n].proven ?? [], proven))
      different.push({ text, here: { ok, wave, proven }, there: answers[n] })
  }
  done += texts.length
}
fs.rmSync(folder, { recursive: true })
console.log(`${done} files, ${waves} of them still Waves. The readers disagree about ${different.length}. The slowest took ${slowest.toFixed(1)} ms.`)
for (const { text, here, there } of different.slice(0, 12)) {
  console.log('\n' + text.slice(0, 1500))
  console.log('  JavaScript', JSON.stringify(here).slice(0, 600))
  console.log('  Python    ', JSON.stringify(there).slice(0, 600))
}
if (different.length) process.exit(1)
