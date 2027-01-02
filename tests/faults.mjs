/* What src/dashwave.js says about a mistake: where it is, and which kind. The standard leaves this to each reader. */
import fs from 'node:fs'

const { files } = JSON.parse(fs.readFileSync(new URL('../vectors.json', import.meta.url), 'utf8'))
const find = (name) => files.find((f) => f.name === name).file
const small = find('the smallest Wave')
const full = find('everything a Wave can have')

/* The file with one place changed: at('next_move.cost.amount', '12o'). `undefined` takes the place away. */
export function at(place, value, file = full) {
  const changed = structuredClone(file)
  const path = place.replace(/\[(\d+)\]/g, '.$1').split('.')
  const last = path.pop()
  const inside = path.reduce((o, key) => o[key], changed)
  if (value === undefined) delete inside[last]
  else inside[last] = value
  return changed
}

const place = (path, value, code, where = path) => [at(path, value), where, code]

export const faults = [
  ['{', '', 'not-json'],
  [' '.repeat(65537), '', 'too-big'],
  ['['.repeat(33), '', 'too-deep'],
  [JSON.parse('['.repeat(33) + ']'.repeat(33)), '', 'too-deep'],
  ['null', 'dashwave', 'not-a-wave'],
  [[1], 'dashwave', 'not-a-wave'],
  place('dashwave', '1', 'not-a-wave'),
  place('dashwave', 2, 'newer'),
  place('home', undefined, 'missing'),
  place('home', 'example.org', 'not-a-home'),
  place('name', undefined, 'missing'),
  place('name', 7, 'not-text'),
  place('name', '  ', 'empty'),
  place('name', 'a'.repeat(81), 'too-long'),
  place('name', 'a\u200bb', 'hidden-characters'),
  place('story', undefined, 'missing'),
  place('story', null, 'missing'),
  place('updated', 'now', 'not-a-time'),
  place('trust_base', undefined, 'missing'),
  place('trust_base', [], 'not-an-object'),
  place('trust_base.people', undefined, 'missing'),
  place('trust_base.people', 0, 'not-a-number'),
  place('trust_base.people', 1, 'more-names-than-people', 'trust_base.named'),
  place('trust_base.named', {}, 'not-a-list'),
  place('trust_base.named', [{ name: 'Alex', guide: true }, { name: 'Kai', guide: true }], 'two-guides'),
  place('trust_base', { people: 61, named: Array.from({ length: 61 }, () => ({ name: 'Alex' })) }, 'too-many', 'trust_base.named'),
  place('trust_base.named[1]', 'Alex', 'not-an-object'),
  place('trust_base.named[1].name', undefined, 'missing'),
  place('trust_base.named[1].name', 7, 'not-text'),
  place('trust_base.named[1].vouches_for', 1, 'not-text'),
  place('trust_base.named[1].link', 'example.org', 'not-a-link'),
  place('next_move', 'Rent the hall.', 'not-an-object'),
  place('next_move.text', undefined, 'missing'),
  place('next_move.text', 7, 'not-text'),
  place('next_move.signed', undefined, 'not-signed'),
  place('next_move.by', '2027-02-29', 'not-a-day'),
  place('next_move.since', '2027-02-28', 'not-a-time'),
  place('next_move.cost', '12 DASH', 'not-an-object'),
  place('next_move.cost.amount', undefined, 'missing'),
  place('next_move.cost.amount', 12, 'not-an-amount'),
  place('next_move.cost.asset', undefined, 'missing'),
  place('next_move.cost.asset', 'dash', 'not-an-asset'),
  place('done[0].text', undefined, 'missing'),
  place('done[0].text', 7, 'not-text'),
  place('done[0].on', undefined, 'missing'),
  place('done[0].on', 'today', 'not-a-day'),
  place('done[0].link', 'example.org', 'not-a-link'),
  place('done[0].tx', 'abc', 'not-a-hash'),
  place('done[0].signed', { by: 1, of: 2 }, 'not-signed'),
  place('funding[0].asset', undefined, 'missing'),
  place('funding[0].asset', '?', 'not-an-asset'),
  place('funding[0].signed', { by: 1, of: 2 }, 'not-signed'),
  place('funding[0].address', undefined, 'missing'),
  place('funding[0].address', 'XagqqFetxiDb9wbartKDrXgnqLah6SqX2T', 'not-an-address'),
  place('funding[0].address', 'XagqqFetxiDb9wbartKDrXgnqLah6SqX2S', 'wrong-network'),
  place('funding[0].proof', 'x', 'not-a-signature'),
  place('funding[1].address', undefined, 'missing'),
  place('funding[1].address', '?', 'not-an-address'),
  place('funding[1].network', 'n'.repeat(41), 'too-long'),
  place('links[0].title', undefined, 'missing'),
  place('links[0].title', 7, 'not-text'),
  place('links[0].url', undefined, 'missing'),
  place('links[0].url', 'example.org', 'not-a-link'),
  place('proposal', 'abc', 'not-a-hash'),
  place('language', 'English', 'not-a-language'),
  place('platform', 'abc', 'not-a-document'),
  place('began', 'today', 'not-a-day'),
  place('ended', 'today', 'not-a-day'),
]
export { small, full }
