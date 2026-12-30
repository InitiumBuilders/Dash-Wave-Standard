/* What every build of the reader has to do. `npm test` asks this of src/ and of dist/, and `npm run sabotage` of
   hundreds of readers that are broken on purpose. */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { faults, full } from './faults.mjs'
import { getFrom } from './web.mjs'

const { files, reads, lists } = JSON.parse(fs.readFileSync(new URL('../vectors.json', import.meta.url), 'utf8'))
const waves = files.filter((file) => file.is_wave)
const withoutSchema = ({ $schema, ...file }) => file

export const checks = {
  async 'makes of every test file what it should'(reader) {
    for (const { name, file, text, is_wave, wave, proven } of files) {
      const got = reader.checkWave(text ?? file)
      assert.equal(got.ok, is_wave, name)
      assert.deepEqual(got.wave, wave ?? null, name)
      const its = await Promise.all((got.wave?.funding ?? []).map((entry) => reader.isProven(got.wave.home, entry)))
      assert.deepEqual(its, proven ?? [], name)
    }
  },

  async 'finds a Wave where it lives, and nowhere else'(reader) {
    for (const { name, asked, web, wave_at, wave } of reads) {
      const got = await reader.readWave(asked, { get: getFrom(web) })
      assert.equal(got.ok ? got.home : null, wave_at, name)
      assert.deepEqual(got.wave, wave ?? null, name)
    }
  },

  async 'finds the homes in the list of a site'(reader) {
    for (const { name, asked, web, homes } of lists) {
      const got = await reader.readList(asked, { get: getFrom(web) })
      assert.deepEqual(got.ok ? got.homes : null, homes, name)
    }
    const sizes = []
    const long = (n) => ({ status: 200, body: '{"dashwave":1,"waves":[]}'.padEnd(n) })
    const get = (n) => async (url, most) => (sizes.push(most), long(n))
    assert.deepEqual(await reader.readList('https://example.org', { get: get(524288) }), { ok: true, homes: [], status: 200 })
    assert.deepEqual(await reader.readList('https://example.org', { get: get(524289) }), { ok: false, homes: [], status: 200 })
    assert.deepEqual(sizes, [524288, 524288])
    const failed = await reader.readList('https://example.org', { get: async () => { throw new Error('no signal') } })
    assert.deepEqual(failed, { ok: false, homes: [], status: 0 })
  },

  'says where something is wrong, and what'(reader) {
    for (const [file, at, code] of faults)
      assert.deepEqual(reader.checkWave(file).faults, [{ at, code, say: reader.SAYS[code] }], at + ' ' + code)
    const tried = new Set(faults.map(([, , code]) => code))
    assert.deepEqual(Object.keys(reader.SAYS).filter((code) => !tried.has(code)), [])
  },

  'finds no mistake in a file that has none'(reader) {
    for (const { name, wave } of waves)
      assert.deepEqual(reader.checkWave({ x_ours: 1, ...wave }), { ok: true, wave, faults: [] }, name)
    const deep = (n) => (n ? [deep(n - 1)] : [])
    assert.ok(reader.checkWave({ ...waves[0].wave, x_deep: deep(30) }).ok, '32 deep, the file itself being the first')
    assert.ok(!reader.checkWave({ ...waves[0].wave, x_deep: deep(31) }).ok, '33 deep')
  },

  'writes what it can read again'(reader) {
    for (const { name, wave } of waves) assert.deepEqual(reader.checkWave(reader.writeWave(wave)).wave, wave, name)
    const written = reader.writeWave(reader.checkWave(full).wave)
    assert.equal(Object.keys(JSON.parse(written)).slice(0, 6).join(), '$schema,dashwave,home,name,language,story')
    assert.equal(written, JSON.stringify(JSON.parse(written), null, 2) + '\n')
    assert.deepEqual(withoutSchema(JSON.parse(written)), withoutSchema(full))
    // As large as a file may be only without its white space, and too large in any case.
    const large = (n) => ({ ...waves[0].wave, done: Array.from({ length: 60 }, () => ({ text: '\u4e2d'.repeat(n), on: '2027-03-01' })) })
    assert.deepEqual(reader.checkWave(reader.writeWave(large(300))).wave, large(300))
    const full60 = { ...large(300), trust_base: { people: 60, named: Array.from({ length: 60 }, () => ({ name: 'Alex', vouches_for: '\u4e2d'.repeat(180) })) } }
    assert.throws(() => reader.writeWave(full60), RangeError)
  },

  'takes an object the way it takes a file'(reader) {
    // A home that is another one the second time somebody looks, or the third, or the fourth.
    for (let bad = 0; bad < 8; bad++) {
      let times = 0
      const trick = { ...waves[0].wave, get home() { return times++ === bad ? 'javascript:alert(1)' : waves[0].wave.home } }
      assert.notEqual(reader.checkWave(trick).wave?.home, 'javascript:alert(1)')
    }
    let many = { x: 1 }
    for (let i = 0; i < 30; i++) many = { a: many, b: many }
    const itself = {}
    itself.x = itself
    for (const x of [many, itself, { ...waves[0].wave, x: Array(70000).fill(0) }])
      assert.deepEqual(reader.checkWave(x).faults.map((fault) => fault.code), ['too-deep'])
    for (const x of [undefined, null, 7, () => 1]) assert.equal(reader.checkWave(x).ok, false)
  },

  'leaves what is given to it as it was'(reader) {
    const freeze = (o) => {
      for (const x of Object.values(o)) if (x && typeof x === 'object') freeze(x)
      return Object.freeze(o)
    }
    const { wave } = reader.checkWave(freeze(structuredClone(full)))
    freeze(full)
    wave.trust_base.named[0].name = wave.next_move.cost.amount = 'changed' // throws if it is a part of what was given
    wave.next_move.signed.by = wave.funding[0].signed.by = 3
  },

  async 'says what it found, and why nothing'(reader) {
    const home = 'https://example.org/table'
    const wave = JSON.stringify(full)
    const other = JSON.stringify({ ...full, home: 'https://example.org/other' })
    const look = async (answers, asked = home) => {
      const get = async (url) => (answers[url] === undefined ? { status: 404 } : answers[url])
      const { at, ok, home, status, moved, faults } = await reader.readWave(asked, { get })
      return [at, ok, home, status, moved, faults.map((fault) => fault.code).join()]
    }
    const file = (body) => ({ status: 200, body })
    const O = 'https://example.org/other'
    assert.deepEqual(await look({ [home + '.json']: file(wave) }), ['home', true, home, 200, undefined, ''])
    assert.deepEqual(await look({ [home + '.json']: file(other), [O + '.json']: file(other) }), ['elsewhere', true, O, 200, undefined, ''])
    assert.deepEqual(await look({ [home + '.json']: file(other) }), ['copy', false, O, 404, undefined, ''])
    assert.deepEqual(await look({ [home + '.json']: file(other), [O + '.json']: file('{') }), ['copy', false, O, 200, undefined, 'not-json'])
    assert.deepEqual(await look({ [home + '.json']: file('{') }), ['broken', false, home, 200, undefined, 'not-json'])
    assert.deepEqual(await look({}), ['nothing', false, home, 404, undefined, ''])
    assert.deepEqual(await look({ [home + '.json']: { status: 301, moved: true } }), ['nothing', false, home, 301, true, ''])
    assert.deepEqual(await look({ [home + '.json']: null }), ['nothing', false, home, 0, undefined, ''])
    assert.deepEqual(await look({}, 'http://example.org/table'), ['nothing', false, '', 0, undefined, 'not-a-home'])
    assert.deepEqual(await look({ [home + '.json']: { status: 404, body: wave } }), ['nothing', false, home, 404, undefined, ''])
    const there = async (url) => (url === O + '.json' || url === home + '.json' ? file(other) : { status: 404 })
    const stayed = await reader.readWave(home, { get: there, stay: true })
    assert.deepEqual([stayed.at, stayed.ok, stayed.home, stayed.wave], ['copy', false, O, null])
    const failed = await reader.readWave(home, { get: () => Promise.reject(new Error('no signal')) })
    assert.deepEqual([failed.at, failed.status, failed.proven], ['nothing', 0, []])
  },

  'makes an address of what somebody typed'(reader) {
    for (const [typed, home] of [
      ['example.org/table', 'https://example.org/table'],
      ['  http://Example.org/table?from=mail#top ', 'https://example.org/table'],
      ['HTTPS://example.org/table.json', 'https://example.org/table'],
      ['https://example.org/wave.json', 'https://example.org/'],
      ['https://example.org/wave.json/more.json5', 'https://example.org/wave.json/more.json5'],
      ['example.org', 'https://example.org/'],
      ['example.org/https://other.org/', 'https://example.org/https://other.org/'],
      ['example.org/tisch für alle', 'https://example.org/tisch%20f%C3%BCr%20alle'],
      ['', ''],
      ['   ', ''],
      ['https://', ''],
      [undefined, ''],
    ])
      assert.equal(reader.tidy(typed), home, typed)
  },
}
