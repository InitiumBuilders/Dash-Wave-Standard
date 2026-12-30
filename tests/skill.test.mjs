/* Is the skill for AI agents one they can load, and does its checker say what is true?      npm test */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkWave } from '../src/dashwave.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const folder = path.join(root, 'skills', 'dash-wave')
const skill = fs.readFileSync(path.join(folder, 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n')

test('the skill has the head an agent looks for', () => {
  const [, head] = /^---\n([\s\S]*?)\n---\n/.exec(skill)
  assert.equal(/^name: (.+)$/m.exec(head)[1], path.basename(folder))
  assert.ok(/^description: (.+)$/m.exec(head)[1].length <= 1024)
  assert.ok(skill.split('\n').length < 500)
})

test('the Wave in it is a Wave, and nothing in it breaks a rule', () => {
  const [, given] = /```json\n([\s\S]*?)```/.exec(skill)
  assert.deepEqual(checkWave(given).faults, [])
  assert.ok(checkWave(given).ok)
})

test('its checker says what is right and what is wrong', () => {
  const check = (file) => spawnSync(process.execPath, [path.join(folder, 'scripts', 'check.mjs'), file], { encoding: 'utf8' })
  const good = check(path.join(root, 'examples', 'example.json'))
  assert.equal(good.status, 0, good.stderr)
  assert.match(good.stdout, /It is a Wave: "Sunday Table"/)
  assert.match(good.stdout, /proven by its own key/)
  assert.doesNotMatch(good.stdout, /NO/)
  const bad = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dash-wave-skill-')), 'bad.json')
  fs.writeFileSync(bad, '{"dashwave":1,"home":"https://example.org","name":"Sunday Table","trust_base":{"people":3}}')
  const said = check(bad)
  fs.rmSync(path.dirname(bad), { recursive: true })
  assert.equal(said.status, 1)
  assert.match(said.stdout, /home: This is no address a Wave can live at/)
  assert.match(said.stdout, /story: This part is missing/)
})
