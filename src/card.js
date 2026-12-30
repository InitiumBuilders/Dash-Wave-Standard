/*! The Dash Wave Standard, version 1 (draft): a Wave on any page, <dash-wave home="https://…"></dash-wave>
    https://github.com/InitiumBuilders/Dash-Wave-Standard
    MIT License, Copyright (c) 2026 August James
    With noble-curves and noble-hashes, MIT License, Copyright (c) 2022 Paul Miller (noble-license.txt) */

/* The card reads the Wave from its home each time somebody comes by, and once a day while the page is open. So a name
   that is taken back there is gone here, too. It is a reader and keeps part 7 of STANDARD.md: the whole home stands
   beside the name, what the card has checked itself stands in a box of its own, and no text of the Wave ever gets in
   there. It shows no address to pay to. Whoever wants to give goes to the home.

   What stands between the tags is there until the Wave is read, and stays if it can't be:

     <dash-wave home="https://example.org/table"><a href="https://example.org/table">Sunday Table</a></dash-wave>

   Its letters and its picture lie in the folder this file comes from (`fonts/unbounded.woff2`, `fonts/outfit.woff2`,
   `art/Origin.webp`). Without them the card wears the letters of the site it stands on, and has no picture. */
import { readWave, isHome } from './dashwave.js'

const HERE = import.meta.url
const V1 = HERE.indexOf('/waves/v1/') // at motus.love they lie one folder up
const FOLDER = V1 > 0 ? HERE.slice(0, V1 + '/waves/'.length) : new URL('./', HERE).href

const LETTERS = '"Waves Outfit", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'
const CSS = `
:host { all: initial; display: block; max-width: 440px; color-scheme: dark }
:host([hidden]) { display: none }
.card {
  container-type: inline-size; position: relative; overflow: hidden; border-radius: 30px;
  corner-shape: superellipse(2.15); background: #020710; box-shadow: inset 0 0 0 1px rgba(80, 198, 255, .3);
  color: #e1ebf2; font: 400 17px/1.42 ${LETTERS}; text-align: left
}
.in { padding: 0 clamp(20px, 6.2cqw, 30px) clamp(22px, 6.4cqw, 30px) }
.in:first-child { padding-top: 26px }
.bare { padding: 18px 22px }
img {
  display: block; width: 100%; height: 46cqw; object-fit: cover; margin-bottom: -6cqw;
  -webkit-mask-image: linear-gradient(180deg, #000 58%, transparent 97%);
  mask-image: linear-gradient(180deg, #000 58%, transparent 97%)
}
h2, h3, p, ul { margin: 0; overflow-wrap: anywhere }
h2, p { overflow: hidden; overflow: clip; overflow-clip-margin: .2em }
h2 {
  position: relative; margin-top: 4px; letter-spacing: -.045em; color: #f6faff;
  font: 575 clamp(25px, 8.6cqw, 36px)/1.16 "Waves Unbounded", ${LETTERS}
}
h3 { margin-top: 20px; font: 605 18px/1.24 ${LETTERS}; color: #8de9ff }
h3 + p { margin-top: 3px }
.kind { position: relative; font-size: 14px; letter-spacing: .01em; color: #8de9ff }
.home { margin-top: 6px; font-size: 15px; color: #b9cedb }
.short { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 5; overflow: hidden }
.set { color: #8de9ff; font-weight: 560 }
.quiet { margin-top: 4px; font-size: 15px; color: #b9cedb }
.checked {
  margin-top: 24px; padding: 14px 16px 15px; border-radius: 17px; corner-shape: superellipse(2.15);
  background: #071524; box-shadow: inset 0 0 0 1px rgba(141, 233, 255, .34)
}
.checked h3 { margin: 0 0 6px; font-size: 15px }
.checked + .quiet { margin-top: 12px }
.checked ul { padding: 0; list-style: none }
.checked li { position: relative; padding-left: 24px; font-size: 15px; line-height: 1.38 }
.checked li + li { margin-top: 5px }
.checked li::before { content: "–"; position: absolute; left: 4px; color: #b9cedb }
.checked .yes::before {
  content: ""; left: 3px; top: .22em; width: 5px; height: 10px; border: solid #8de9ff; border-width: 0 2px 2px 0;
  transform: rotate(42deg)
}
a { color: inherit }
a:focus-visible { outline: 2px solid #8de9ff; outline-offset: 3px }
.go {
  display: flex; align-items: center; justify-content: center; min-height: 52px; margin-top: 24px; padding: 0 20px;
  border-radius: 17px; corner-shape: superellipse(2.15); color: #02111e; font-weight: 645; text-decoration: none;
  background: linear-gradient(143deg, #f1fcff, #cbeeff 38%, #81dbff)
}
.go:hover { filter: brightness(1.06) }
`

// --- pieces -------------------------------------------------------------------------------------------

const element = (tag, name, ...inside) => {
  const e = document.createElement(tag)
  if (name) e.className = name
  e.append(...inside)
  return e
}

/* A text of the Wave: never read as code, and it can't turn around what stands beside it. */
const own = (words) => {
  const b = document.createElement('bdi')
  b.textContent = words
  return b
}

const linkTo = (home, name, inside) => {
  const a = element('a', name, inside)
  a.href = home
  a.rel = 'noopener'
  return a
}

const NUMBERS = ['', ...'one two three four five six seven eight nine ten eleven twelve'.split(' ')]
const inWords = (n) => NUMBERS[n] || n.toLocaleString('en-US')
const capital = (s) => s[0].toUpperCase() + s.slice(1)
const DATE = { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }
const inDays = (day) => new Intl.DateTimeFormat('en-US', DATE).format(new Date(day + 'T00:00:00Z'))
/* The amount stays the text it is: "1200.50" becomes "1,200.50", and no digit is lost. */
const inMoney = ({ amount, asset }) =>
  amount.replace(/^\d+/, (n) => n.replace(/\B(?=(\d{3})+$)/g, ',')) + ' ' + asset
const withoutHttps = (home) => home.replace(/^https:\/\//, '')

/* "Its Dash address is proven by its own key." or "2 of its 3 Dash addresses are proven by their own keys." */
function sayAddresses(all) {
  const good = all.filter((address) => address.proven).length
  if (all.length === 1) {
    if (all[0].test) return ['', 'Its Dash address is on the test network. It has no real money.']
    if (good) return ['yes', 'Its Dash address is proven by its own key.']
    return ['', 'It has a Dash address. Its key hasn’t proven it yet.']
  }
  const test = all.filter((address) => address.test).length
  const some = good === all.length ? `Its ${inWords(good)}` : `${capital(inWords(good) || 'none')} of its ${inWords(all.length)}`
  const lines = `${some} Dash addresses ${good === 1 ? 'is' : 'are'} proven.`
  return [good === all.length ? 'yes' : '', lines + (test ? ` ${capital(inWords(test))} of them ${test === 1 ? 'is' : 'are'} on the test network.` : '')]
}

// --- the card -----------------------------------------------------------------------------------------

function draw({ wave, home, proven }) {
  const { people, named = [] } = wave.trust_base
  const box = element('div', 'in')
  const add = (tag, name, ...inside) => box.append(element(tag, name, ...inside))

  add('p', 'kind', 'Dash Wave')
  add('h2', '', own(wave.name))
  add('p', 'home', own(withoutHttps(home)))
  if (wave.ended) add('p', 'set', `It ended on ${inDays(wave.ended)}.`)

  add('h3', '', 'Our story')
  add('p', 'short', own(wave.story.split(/\n{2,}/).join(' ')))

  const move = wave.next_move
  if (move) {
    add('h3', '', 'Our next move')
    add('p', '', own(move.text))
    const terms = [move.by && 'By ' + inDays(move.by), move.cost && inMoney(move.cost)].filter(Boolean)
    if (terms.length) add('p', 'set', terms.join(' · '))
    if (move.by && !wave.ended && move.by < new Date().toISOString().slice(0, 10)) add('p', 'quiet', 'That day is past.')
    const { by, of } = move.signed
    if (of > 1 || people > 1) add('p', 'quiet', `Signed by ${inWords(by)} of ${inWords(of)}.`)
  }

  const shown = named.slice(0, 6)
  const more = people - shown.length
  add('h3', '', 'Our trust base')
  if (shown.length) add('p', '', ...shown.flatMap((person, i) => [i ? ' · ' : '', own(person.name)]))
  if (more > 0 && shown.length) add('p', 'quiet', `and ${inWords(more)} more`)
  if (more > 0 && !shown.length)
    add('p', '', `${capital(inWords(more))} ${more === 1 ? 'person stands' : 'people stand'} behind it.`)

  if (wave.updated) add('p', 'quiet', `Last changed on ${inDays(wave.updated.slice(0, 10))}.`)

  const checked = element('ul', '', element('li', 'yes', 'This Wave lives at its home.'))
  const all = (wave.funding || []).map((entry, i) => ({ ...entry, proven: proven[i], test: entry.network === 'test' }))
  const dash = all.filter((entry) => entry.asset === 'DASH')
  if (dash.length && !wave.ended) checked.append(element('li', ...sayAddresses(dash)))
  box.append(element('div', 'checked', element('h3', '', 'Checked by this card'), checked))
  if (all.length && !wave.ended) add('p', 'quiet', 'What you send is a gift: no Wave can promise a return.')

  box.append(linkTo(home, 'go', 'See the whole Wave'))
  return box
}

let lettersAsked = false
function askForLetters() {
  if (lettersAsked || typeof FontFace === 'undefined') return
  lettersAsked = true
  for (const [family, file, weight] of [
    ['Waves Unbounded', 'unbounded', '200 900'],
    ['Waves Outfit', 'outfit', '100 900'],
  ]) {
    const source = `url("${FOLDER}fonts/${file}.woff2")`
    try {
      document.fonts.add(new FontFace(family, source, { weight, display: 'swap' }))
    } catch {
      // the letters of the site it stands on
    }
  }
}

function picture() {
  const img = document.createElement('img')
  img.alt = ''
  img.decoding = 'async'
  img.onerror = () => img.remove()
  img.src = FOLDER + 'art/Origin.webp'
  return img
}

// So that this file can be loaded where there is no browser, for a build or a test.
const Base = typeof HTMLElement === 'undefined' ? class {} : HTMLElement

const DAY = 24 * 60 * 60 * 1000

class DashWave extends Base {
  static observedAttributes = ['home']

  connectedCallback() {
    if (!this.shadowRoot) {
      const root = this.attachShadow({ mode: 'open' })
      try {
        // A sheet of its own: a site that allows no inline styles shows it all the same.
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(CSS)
        root.adoptedStyleSheets = [sheet]
      } catch {
        root.append(element('style', '', CSS))
      }
      root.append(element('article', 'card'))
    }
    this.wait()
    if (typeof IntersectionObserver === 'undefined') {
      this.read()
      return
    }
    this.eye = new IntersectionObserver(
      (seen) => {
        if (!seen.some((x) => x.isIntersecting)) return
        this.eye.disconnect()
        this.read()
      },
      { rootMargin: '500px' },
    )
    this.eye.observe(this)
  }

  disconnectedCallback() {
    if (this.eye) this.eye.disconnect()
    this.stop()
  }

  attributeChangedCallback(_, before, now) {
    if (!this.shadowRoot || before === now) return
    this.wait()
    this.read()
  }

  show(...inside) {
    this.shadowRoot.querySelector('.card').replaceChildren(...inside)
  }

  wait() {
    const home = this.getAttribute('home') || ''
    const slot = document.createElement('slot') // what stands between the tags, and otherwise a link to the home
    if (isHome(home)) slot.append(element('p', 'kind', 'Dash Wave'), linkTo(home, '', own(withoutHttps(home))))
    this.show(element('div', 'in bare', slot))
  }

  async read() {
    const home = this.getAttribute('home') || ''
    this.stop()
    if (!isHome(home)) return
    const turn = (this.turn = (this.turn || 0) + 1)
    const result = await readWave(home).catch(() => null)
    if (turn !== this.turn || !this.isConnected) return // an older answer never covers a newer one
    this.askAgain()
    if (result?.ok) {
      askForLetters()
      this.show(picture(), draw(result))
    } else if (result && (result.at === 'broken' || result.at === 'copy' || [404, 410].includes(result.status))) this.wait()
  }

  /* Once a day, also when the page was asleep in between. */
  askAgain() {
    const asked = Date.now()
    this.again = () => {
      if (!document.hidden && Date.now() - asked > DAY) this.read()
    }
    this.clock = setInterval(this.again, DAY / 24)
    document.addEventListener('visibilitychange', this.again)
  }

  stop() {
    clearInterval(this.clock)
    if (this.again) document.removeEventListener('visibilitychange', this.again)
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('dash-wave'))
  customElements.define('dash-wave', DashWave)
