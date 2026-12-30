/* Do the text, the readers, the schema and the contract still say the same?      npm test */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { secp256k1 } from '@noble/curves/secp256k1'
import { sha256 } from '@noble/hashes/sha2'
import * as source from '../src/dashwave.js'
import { messageHash } from '../src/proof.js'
import { build } from '../scripts/build.mjs'
import { sign } from '../scripts/sign.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n')
const { files, reads, signing, key_words } = JSON.parse(read('vectors.json'))
const schema = JSON.parse(read('schema.json'))
const contract = JSON.parse(read('contract.json'))
const standard = read('STANDARD.md')
const { LIMITS } = source

/* What stands in a `web` of the test files, given back the way a `get` gives it back. */
const getFrom = (web) => async (url) => {
  const answer = web[url] || { status: 404 }
  return answer.status === 200 ? answer : { status: answer.status, moved: !!answer.location }
}

for (const [name, reader] of [
  ['src/dashwave.js', source],
  ['dist/dashwave.js', await import('../dist/dashwave.js')],
]) {
  test(name + ' makes of every test file what it should', async () => {
    for (const file of files) {
      const { ok, wave } = reader.checkWave(file.text ?? file.file)
      assert.equal(ok, file.is_wave, file.name)
      assert.deepEqual(wave, file.wave ?? null, file.name)
      const proven = await Promise.all((wave?.funding ?? []).map((entry) => reader.isProven(wave.home, entry)))
      assert.deepEqual(proven, file.proven ?? [], file.name)
    }
  })

  test(name + ' finds a Wave where it lives, and nowhere else', async () => {
    for (const { name, asked, web, wave_at, wave } of reads) {
      const result = await reader.readWave(asked, { get: getFrom(web) })
      assert.equal(result.ok ? result.home : null, wave_at, name)
      assert.deepEqual(result.wave, wave ?? null, name)
    }
  })
}

test('a second reader, written in Python from the text alone, comes to the same result', (t) => {
  const python = ['python3', 'python'].find((name) => spawnSync(name, ['--version']).status === 0)
  if (!python) return t.skip('there is no Python here')
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'dash-wave-'))
  try {
    const given = path.join(folder, 'given.json')
    const answers = path.join(folder, 'answers.json')
    const input = {
      files: files.map((f, n) => ({ n, ...(f.text === undefined ? { file: f.file } : { text: f.text }) })),
      reads: reads.map(({ asked, web }, n) => ({ n, asked, web })),
    }
    fs.writeFileSync(given, JSON.stringify(input))
    const run = spawnSync(python, [path.join(root, 'tests/reader.py'), given, answers], { encoding: 'utf8' })
    assert.equal(run.status, 0, run.stderr)
    const got = JSON.parse(fs.readFileSync(answers, 'utf8'))
    files.forEach((file, i) => {
      assert.equal(got.files[i].is_wave, file.is_wave, file.name)
      assert.deepEqual(got.files[i].wave, file.wave ?? null, file.name)
      assert.deepEqual(got.files[i].proven, file.proven ?? [], file.name)
    })
    reads.forEach((one, i) => {
      assert.equal(got.reads[i].wave_at, one.wave_at, one.name)
      assert.deepEqual(got.reads[i].wave, one.wave ?? null, one.name)
    })
  } finally {
    fs.rmSync(folder, { recursive: true })
  }
})

test('the test key signs what it says it signs', () => {
  const key = sha256(new TextEncoder().encode(key_words))
  assert.equal(Buffer.from(secp256k1.getPublicKey(key, true)).toString('hex'), signing.public_key)
  assert.equal(signing.line, source.sentence('https://example.org/table', signing.address))
  assert.equal(Buffer.from(messageHash(signing.line)).toString('hex'), signing.hash)
  assert.equal(sign(signing.line), signing.signature)
})

test('the example in the text is a Wave, and nothing in it breaks a rule', () => {
  const [example, line] = [...standard.matchAll(/```(?:json)?\n([\s\S]*?)```/g)].map((block) => block[1])
  const { ok, wave, faults } = source.checkWave(example)
  assert.deepEqual(faults, [])
  assert.ok(ok)
  assert.deepEqual(JSON.parse(source.writeWave(wave)), JSON.parse(example))
  assert.equal(line.trim(), source.sentence('https://example.org/table', 'XagqqFetxiDb9wbartKDrXgnqLah6SqX2S'))
})

test('so is the one in the README, and the living example', async () => {
  const [given] = [...read('README.md').matchAll(/```json\n([\s\S]*?)```/g)].map((block) => block[1])
  for (const file of [given, read('examples/example.json')]) {
    const { ok, faults } = source.checkWave(file)
    assert.deepEqual(faults, [])
    assert.ok(ok)
  }
  const { wave } = source.checkWave(read('examples/example.json'))
  assert.equal(read('examples/example.json'), source.writeWave(wave))
  assert.equal(await source.isProven(wave.home, wave.funding[0]), true)
})

test('every number in the text is the one the reader keeps', () => {
  const n = (x) => x.toLocaleString('en-US')
  for (const [words, times] of [
    [`At most ${LIMITS.url} characters.`, 2],
    [`One line, at most ${LIMITS.name} characters.`, 1],
    [`At most ${n(LIMITS.story)} characters`, 1],
    [`One line, at most ${LIMITS.move} characters.`, 1],
    [`(one line, at most ${LIMITS.move} characters)`, 1],
    [`One line, at most ${LIMITS.person} characters.`, 1],
    [`One line, at most ${LIMITS.vouches} characters.`, 1],
    [`(one line, at most ${LIMITS.title} characters)`, 1],
    [`At most ${LIMITS.language} characters`, 1],
    [`at most ${LIMITS.done}. Each has`, 1],
    [`at most ${LIMITS.funding} (part 5)`, 1],
    [`At most ${LIMITS.links}. Each has`, 1],
    [`who are named, at most ${LIMITS.named}.`, 1],
    [`from 1 to ${n(LIMITS.people)}`, 1],
    [`at most ${n(LIMITS.file)} bytes`, 1],
    [`at most ${n(LIMITS.list)} bytes`, 1],
    [`after ${n(LIMITS.waves)} homes`, 1],
    [`at most ${LIMITS.deep} deep`, 1],
    [`at most ${LIMITS.digits} characters long`, 1],
  ])
    assert.equal(standard.split(words).length - 1, times, words)
})

/* The names in the first column of a table in the text. */
const firstColumn = (from, to) => {
  const table = standard.slice(standard.indexOf(from), standard.indexOf(to))
  const cells = [...table.matchAll(/^\| ([^|]+) \|/gm)].map((row) => row[1])
  return cells.flatMap((cell) => [...cell.matchAll(/`([a-z_]+)`/g)].map((name) => name[1])).sort()
}

test('the text, the schema and the contract name the same things', () => {
  const fields = firstColumn('| Field | Must it be there?', '`$schema` may lead')
  assert.deepEqual(fields, Object.keys(schema.properties).sort())
  const documents = firstColumn('| Document | Who writes it', 'The network itself makes sure')
  assert.deepEqual(documents, Object.keys(contract).sort())
})

/* Dash's own library looks at the form of a contract, and not at how its types point at each other. This does. */
function looseEnds(types) {
  const found = []
  const identifier = 'application/x.dash.dpp.identifier'
  const kindOf = (type, name) => {
    if (['$ownerId', '$id', '$creatorId'].includes(name)) return identifier
    const property = types[type]?.properties[name]
    return property && (property.contentMediaType || property.type)
  }
  const follow = (type, name, to) => {
    if (to.anyOf) return to.anyOf.forEach((one) => follow(type, name, one))
    const where = `${type}.${name} -> ${to.documentType}`
    const target = types[to.documentType]
    if (!target) return found.push(where + ': there is no such type')
    if ((to.type === 'permanentDocument') !== (target.canBeDeleted === false)) found.push(where + ': says ' + to.type)
    for (const [theirs, ours] of Object.entries(to.where || {})) {
      const kind = kindOf(to.documentType, theirs)
      if (!kind || kind !== kindOf(type, ours)) found.push(`${where}: ${theirs} = ${ours}`)
    }
  }
  for (const [type, { properties, required, immutable = [], indices = [] }] of Object.entries(types)) {
    for (const [name, property] of Object.entries(properties))
      if (property.refersTo) follow(type, name, property.refersTo)
    const indexed = indices.flatMap((index) => index.properties.map((property) => Object.keys(property)[0]))
    for (const name of [...required, ...immutable, ...indexed])
      if (!name.startsWith('$') && !properties[name]) found.push(`${type}: there is no property ${name}`)
    if (Object.values(properties).some((property, i) => property.position !== i)) found.push(type + ': positions')
  }
  return found
}

test('every reference in the contract leads somewhere', () => {
  assert.deepEqual(looseEnds(contract), [])
  for (const [mistake, make] of Object.entries({
    'a type that is not there': (c) => (c.seat.properties.waveId.refersTo.documentType = 'ocean'),
    'a condition on nothing': (c) => (c.move.properties.standId.refersTo.where = { somebody: '$ownerId' }),
    'permanent, and can be deleted': (c) => (c.move.canBeDeleted = true),
    'a property that is not there': (c) => c.address.required.push('ghost'),
  })) {
    const broken = structuredClone(contract)
    make(broken)
    assert.notDeepEqual(looseEnds(broken), [], mistake + ' has to be noticed')
  }
})

test('dist is made from src', async () => {
  for (const [file, text] of Object.entries(await build())) assert.ok(read(file) === text, file + ': npm run build')
})

test('the card can be loaded where there is no browser', async () => {
  await import('../src/card.js')
  await import('../dist/card.js')
})
