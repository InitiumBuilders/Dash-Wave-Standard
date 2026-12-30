/* Makes dist/: the reader and the card, each in one file, for pages that install nothing. The reader also goes into the
   skill for AI agents.

     npm run build                     makes them
     node scripts/build.mjs --check    says whether they are current */
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

const at = (file) => fileURLToPath(new URL('../' + file, import.meta.url))
const read = (file) => fs.readFileSync(at(file), 'utf8').replace(/\r\n/g, '\n')

/* The first comment of a source says what it is and whose work is in it. It stands at the very top of the build. */
async function bundle(source) {
  const [banner] = /^\/\*![\s\S]*?\*\//.exec(read(source))
  const result = await esbuild.build({
    entryPoints: [at(source)],
    bundle: true,
    format: 'esm',
    target: 'es2020',
    minify: true,
    legalComments: 'none',
    banner: { js: banner },
    write: false,
  })
  return result.outputFiles[0].text
}

export async function build() {
  const reader = await bundle('src/dashwave.js')
  const license = read('node_modules/@noble/curves/LICENSE')
  return {
    'dist/dashwave.js': reader,
    'dist/card.js': await bundle('src/card.js'),
    'dist/noble-license.txt': license,
    // The skill is copied as a folder, so it has everything it needs in it.
    'skills/dash-wave/scripts/dashwave.js': reader,
    'skills/dash-wave/scripts/noble-license.txt': license,
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  let old = 0
  for (const [file, text] of Object.entries(await build())) {
    if (fs.existsSync(at(file)) && read(file) === text) continue
    old++
    console.log(check ? 'not current:' : 'made', file)
    if (!check) fs.writeFileSync(at(file), text)
  }
  if (!old) console.log('everything is current')
  if (check && old) process.exit(1)
}
