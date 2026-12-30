/* The values of a Wave: what a home, a link, a text, a day and an amount are (STANDARD.md, parts 1 to 3).
   Nothing is imported here, so a page that only writes a Wave stays light. */

export const VERSION = 1

export const LIMITS = {
  file: 65536, // bytes in the file of a Wave
  list: 524288, // bytes in the list of a site (part 8)
  waves: 1000, // homes in that list
  deep: 32, // objects and lists in each other
  digits: 32, // characters of a number
  url: 300,
  name: 80,
  story: 1200,
  move: 300,
  person: 60,
  vouches: 180,
  title: 60,
  network: 40,
  language: 35,
  people: 1000000,
  named: 60, // entries
  done: 60,
  funding: 5,
  links: 10,
}

/* One rule leads from the page of a Wave to its file. */
export const fileOf = (home) => (home.endsWith('/') ? home + 'wave.json' : home + '.json')

/* The line the key of an address signs (part 5). It names the home, so a signature for one Wave says nothing
   for another. */
export const sentence = (home, address) => `This address belongs to the Dash Wave at ${home}: ${address}`

// --- where a Wave lives -------------------------------------------------------------------------------

const HOST =
  '(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?(?::[1-9][0-9]{0,4})?'
const HOME = new RegExp('^https://' + HOST + "/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*$")
const LINK = new RegExp('^https://' + HOST + '(?:[/?#].*)?$')

const portIsRight = (url) => {
  const m = /^https:\/\/[^/?#:]+:(\d+)/.exec(url)
  return !m || (Number(m[1]) <= 65535 && m[1] !== '443')
}

/* `%` with two digits behind it, and never a dot, a slash or a backslash: some browsers and servers would take
   https://example.org/alice/%2e%2e/bob for the page of Bob. */
const BAD_PERCENT = /%(?![0-9a-f]{2})|%(?:2e|2f|5c)/i

export function isHome(s) {
  if (typeof s !== 'string' || s.length > LIMITS.url || !HOME.test(s)) return false
  if (!portIsRight(s) || BAD_PERCENT.test(s) || s.endsWith('.json')) return false
  const path = s.slice(s.indexOf('/', 8) + 1).split('/')
  // Its file would be the list of all Waves of the site, or the file of the home that ends with the slash.
  if ((path.length === 1 && path[0] === 'waves') || path[path.length - 1] === 'wave') return false
  return path.every((part, i) => (part !== '' || i === path.length - 1) && part !== '.' && part !== '..')
}

/* The host of a link may have capital letters. `https://` may not. The signs are looked at first, because a few letters
   of other alphabets become ASCII when they are made small. */
const SIGNS = /^https:\/\/[!#-;=?-[\]_a-z~]*$/

export function isLink(s) {
  if (typeof s !== 'string' || s.length > LIMITS.url || !SIGNS.test(s)) return false
  const end = s.slice(8).search(/[/?#]/)
  const host = end < 0 ? s : s.slice(0, 8 + end)
  const rest = end < 0 ? '' : s.slice(8 + end)
  return LINK.test(host.toLowerCase() + rest) && portIsRight(s)
}

// --- texts --------------------------------------------------------------------------------------------

/* Control characters, and marks that turn a line around or can't be seen. The line break has a rule of its own. */
const HIDDEN = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/
/* Nobody sees these, and a machine reads them: words for an AI agent can be hidden in them. They are cut out. */
const UNSEEN = /[\u{e0000}-\u{e01ef}]/gu
/* A text has something that can be seen: a letter, a number, a punctuation mark or a symbol, or a character that is
   newer than the tables here (Cn). A few letters are drawn as nothing and don't count. */
const SEEN = /[\p{L}\p{N}\p{P}\p{S}\p{Cn}]/u
const DRAWN_AS_NOTHING = /[\u115f\u1160\u2800\u3164\uffa0]/g

const isWellFormed = (s) => {
  try {
    encodeURIComponent(s) // throws at half of a character
    return true
  } catch {
    return false
  }
}

/* Unicode code points, not UTF-16 units. */
export const length = (s) => [...s].length

/* { v: the text } or { no: what is wrong with it } */
export function text(v, most, lines = false) {
  if (typeof v !== 'string') return { no: 'not-text' }
  const whole = lines ? v.replace(/\r\n/g, '\n') : v
  if (HIDDEN.test(whole) || (!lines && v.includes('\n')) || !isWellFormed(v)) return { no: 'hidden-characters' }
  const s = whole.replace(UNSEEN, '').trim()
  if (!SEEN.test(s.replace(DRAWN_AS_NOTHING, ''))) return { no: 'empty' }
  return length(s) > most ? { no: 'too-long' } : { v: s }
}

// --- days, times, amounts -----------------------------------------------------------------------------

export function isDay(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(typeof s === 'string' ? s : '')
  if (!m) return false
  const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]))
  return +m[1] >= 1000 && d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3]
}

export function isTime(s) {
  const m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d):(\d\d)(?:\.\d{1,3})?Z$/.exec(typeof s === 'string' ? s : '')
  return !!m && isDay(m[1]) && +m[2] < 24 && +m[3] < 60 && +m[4] < 60
}

const AMOUNT = /^(?:0|[1-9][0-9]{0,14})(?:\.[0-9]{1,18})?$/
export const isAmount = (s) => typeof s === 'string' && AMOUNT.test(s)

/* Nothing else carries the name of Dash. As another coin called "Dash", "D.ASH" or "tDASH" an address with a
   wrong letter would slip through. */
const ASSET = /^[A-Za-z0-9][A-Za-z0-9.]{1,11}$/
export function isAsset(s) {
  if (typeof s !== 'string' || !ASSET.test(s)) return false
  return s === 'DASH' || !s.replace(/\./g, '').toUpperCase().includes('DASH')
}

export const isCount = (n) => Number.isInteger(n) && n >= 1 && n <= LIMITS.people

/* { by, of }: more than half of the trust base, as it was when they signed. */
export const isSigned = (s) =>
  !!s && typeof s === 'object' && isCount(s.by) && isCount(s.of) && s.by <= s.of && s.by * 2 > s.of
