/* Checks a Wave, a file here or one on the web, and says in plain words what it found:

     node check.mjs table.json
     node check.mjs https://example.org/table */
import fs from 'node:fs'
import { checkWave, dashAddress, fileOf, isHome, isProven, readWave, tidy } from './dashwave.js'

const asked = process.argv[2]
if (!asked) {
  console.log('Which one? For example: node check.mjs table.json')
  process.exit(2)
}

const lines = []
const say = (good, line) => lines.push((good ? '  ok   ' : good === null ? '  note ' : '  NO   ') + line)
const tell = (faults) => faults.forEach(({ at, say: words }) => say(false, (at ? at + ': ' : '') + words))
const past = (day) => day < new Date().toISOString().slice(0, 10)

const isFile = fs.existsSync(asked)
let wave
let proven = []
if (isFile) {
  const { ok, wave: its, faults } = checkWave(fs.readFileSync(asked, 'utf8').replace(/^\ufeff/, () => (say(false, 'The file begins with a byte order mark. Save it without one.'), '')))
  if (ok) say(true, `It is a Wave: "${its.name}". Its file belongs at ${fileOf(its.home)}`)
  tell(faults)
  wave = its
  if (ok) proven = await Promise.all((its.funding || []).map((entry) => isProven(its.home, entry)))
} else {
  const home = tidy(asked)
  const found = await readWave(home)
  const { at, status } = found
  if (at === 'home') say(true, `"${found.wave.name}" lives at ${home}`)
  else if (at === 'elsewhere') say(null, `That is a copy. "${found.wave.name}" lives at ${found.home}`)
  else if (at === 'copy') say(false, `It names ${found.home} as its home, and no such Wave is there.`)
  else if (at === 'broken') say(false, `Something is at ${fileOf(home)}, and it isn't a Wave.`)
  else if (!isHome(home)) say(false, 'This is no address a Wave can live at.')
  else if (found.moved) say(false, `${fileOf(home)} leads on to another address. A Wave has to be there itself.`)
  else if (status === 415) say(false, `${fileOf(home)} isn't sent as application/json.`)
  else say(false, status ? `${fileOf(home)} answered with status ${status}.` : `Nothing could be read at ${fileOf(home)}.`)
  tell(found.faults)
  wave = found.wave
  proven = found.proven
  if (found.ok) {
    const answer = await fetch(fileOf(found.home), { redirect: 'manual' })
    if (answer.headers.get('access-control-allow-origin') !== '*') say(false, 'Its site doesn\'t send "Access-Control-Allow-Origin: *", so no other site can show it.')
  }
}

if (wave) {
  const { next_move: move, funding = [], ended } = wave
  if (ended) say(null, `It ended on ${ended}. Sites that show it show no address for funding.`)
  if (!move) say(null, 'It shows no next move. One counts once more than half of the people have signed it.')
  else if (move.by && past(move.by)) say(null, `The day of its next move, ${move.by}, is past.`)
  funding.forEach(({ asset, address, network }, i) => {
    if (asset !== 'DASH') return say(null, `${asset} address: nobody can check it for wrong letters.${network ? '' : ' Say in "network" where it is.'}`)
    if (network === 'test') say(null, 'Its Dash address is on the test network. It has no real money.')
    if (proven[i]) say(true, 'Its Dash address is proven by its own key.')
    else if (dashAddress(address).kind === 'keys') say(null, 'Its Dash address has several keys. Such an address can\'t be proven yet.')
    else say(null, 'Its Dash address has no wrong letter. Its key hasn\'t proven it yet.')
  })
  say(null, 'The people, the signatures and what is done are the word of its page. Nobody can check them from here.')
}
console.log(lines.join('\n'))
process.exit(wave ? 0 : 1)
