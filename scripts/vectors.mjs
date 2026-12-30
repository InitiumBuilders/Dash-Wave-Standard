/* Fills in what a reader has to make of each test file:

     npm run vectors

   To add one, put its `name` and its `file` (or `text`) into vectors.json, or its `name`, `asked` and `web` into
   `reads` or `lists`, and run this. Then look at what it wrote: it is what src/dashwave.js says, and the text of the standard is what counts.
   `npm test` asks the second reader the same. */
import fs from 'node:fs'
import { checkWave, isProven, readList, readWave } from '../src/dashwave.js'
import { getFrom } from '../tests/web.mjs'

const at = new URL('../vectors.json', import.meta.url)
const vectors = JSON.parse(fs.readFileSync(at, 'utf8'))

const names = new Set()
for (const { name } of [...vectors.files, ...vectors.reads, ...vectors.lists]) {
  if (names.has(name)) throw new Error('This name is there twice: ' + name)
  names.add(name)
}
const files = []
for (const { name, file, text } of vectors.files) {
  const { ok, wave } = checkWave(text ?? file)
  const entry = { name, ...(text === undefined ? { file } : { text }), is_wave: ok }
  if (ok) entry.wave = wave
  if (wave?.funding) entry.proven = await Promise.all(wave.funding.map((one) => isProven(wave.home, one)))
  files.push(entry)
}
const reads = []
for (const { name, asked, web } of vectors.reads) {
  const { ok, home, wave } = await readWave(asked, { get: getFrom(web) })
  reads.push({ name, asked, web, wave_at: ok ? home : null, ...(ok ? { wave } : {}) })
}
const lists = []
for (const { name, asked, web } of vectors.lists) {
  const { ok, homes } = await readList(asked, { get: getFrom(web) })
  lists.push({ name, asked, web, homes: ok ? homes : null })
}
fs.writeFileSync(at, JSON.stringify({ ...vectors, files, reads, lists }, null, 2) + '\n')
console.log(`${files.length} files, ${files.filter((f) => f.is_wave).length} of them Waves, ${reads.length} readings, ${lists.length} lists`)
