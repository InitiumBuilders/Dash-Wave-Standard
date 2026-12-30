# The Dash Wave Standard

**Three questions turn your idea into a proposal people can back.**

Who needs what you're building? What do you do next? Who can vouch for you? A Dash Wave answers these in one small file on a site of your own. Any other site can read it, check it and show it.

[Read the standard](STANDARD.md) · [Write a Wave or check one](https://www.motus.love/waves/standard) · Version 1 is a draft

## A Wave

The Wave of the page `https://example.org/table` lies at `https://example.org/table.json`:

```json
{
  "dashwave": 1,
  "home": "https://example.org/table",
  "name": "Sunday Table",
  "story": "A long table where new builders meet every Sunday.",
  "next_move": {
    "text": "Rent the hall on Maple Street for March.",
    "by": "2027-02-20",
    "cost": { "amount": "12", "asset": "DASH" },
    "signed": { "by": 2, "of": 3 }
  },
  "trust_base": { "people": 3, "named": [{ "name": "Alex Rivera" }] },
  "updated": "2026-12-30T01:12:00Z"
}
```

- **One home.** A Wave lives at one address. Copies lead back to it, and a reader never has to believe one.
- **A move is signed.** It counts once more than half of the people behind the Wave have signed it.
- **A name needs a yes.** Only people who agreed are named. When somebody takes their yes back, the name goes.
- **An address is proven.** The key of a Dash address can say itself that it belongs to this Wave.

No Wave promises funding or returns.

There is a living example at `https://www.motus.love/waves/example`. Nobody in it is real, and its address is on the test network.

## Read one

Take [`dist/dashwave.js`](dist/dashwave.js) to your site. It is one file and needs nothing else.

```js
import { readWave } from './dashwave.js'

const { ok, wave, home, proven, faults } = await readWave('https://www.motus.love/waves/example')
```

`wave` has nothing in it that breaks a rule. `faults` says what was left out, and why. `proven` says for each funding address whether its own key has confirmed it. Before you show a Wave, read [part 7](STANDARD.md#7-what-a-reader-shows).

On a server, an address somebody typed can lead to the machines beside it. Use the `get` that opens only public ones:

```js
import { readWave } from './src/dashwave.js'
import { getPublic } from './src/get-public.js'

const result = await readWave('https://www.motus.love/waves/example', { get: getPublic })
```

## Show one

```html
<script type="module" src="card.js"></script>
<dash-wave home="https://www.motus.love/waves/example"></dash-wave>
```

[`dist/card.js`](dist/card.js) reads the Wave from its home every time somebody comes by. It says what is proven and leads back to the home. To see it work, run `python3 -m http.server` in this folder and open `http://localhost:8000/examples/page.html`.

## Write a reader of your own

[`STANDARD.md`](STANDARD.md) is enough to build from. [`vectors.json`](vectors.json) holds more than a hundred files and a few small webs, with what a reader has to make of each. [`tests/reader.py`](tests/reader.py) is a second reader: an AI agent wrote it in Python and had seen nothing but the text.

## What is here

| | |
| --- | --- |
| [`STANDARD.md`](STANDARD.md) | The standard. Everything else follows from it. |
| [`src/`](src) | The reader, the check of a proof, the `get` for servers and the card. |
| [`dist/`](dist) | The reader and the card, each in one file. |
| [`vectors.json`](vectors.json) | Test files for every reader, in any language. |
| [`schema.json`](schema.json) | The fields as a JSON Schema, so that an editor can help. |
| [`contract.json`](contract.json) | The same standard as a data contract for Dash Platform. |

```sh
npm install
npm test
```

You need Node 22 or later. The second reader is tested too if there is a Python 3.

## On Dash Platform

In a file, the home says how many people signed. On Dash Platform everybody signs with an identity of their own, so anybody can count. [Part 9](STANDARD.md#9-on-dash-evolution) says how. The contract is a draft and isn't registered on the network yet.

## Ask, or change something

If two people can read a sentence of the standard in two ways, the sentence is wrong. Please [open an issue](https://github.com/InitiumBuilders/Dash-Wave-Standard/issues). [`CONTRIBUTING.md`](CONTRIBUTING.md) says how a rule changes. If you found a way to cheat, [`SECURITY.md`](SECURITY.md) comes first.

## Where it comes from

The standard grows from the Wave Praxis and from [Dash Waves](https://github.com/InitiumBuilders/DashWaves). Its first home is [Motus.Love](https://www.motus.love), where a crew writes and signs its Wave together.

## Licenses

The code and the data files are under the [MIT License](LICENSE). `STANDARD.md` is under [CC BY 4.0](LICENSE-CC-BY-4.0.txt): pass it on, translate it, build on it, and name "The Dash Wave Standard" by August James with a link to it.
