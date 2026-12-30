# Changing the standard

Other people build from `STANDARD.md` alone. So the text comes first, and the code follows it.

**A question or a sentence that isn't clear.** Open an issue, quote the sentence, and say how else it could be read. That is worth as much as code.

**A change of a rule.** Open an issue before you write code. Say who needs the change, and what happens to the Waves that are out there already. If it changes what a file means, it belongs in the next version. A pull request then has, in this order:

1. the sentence in `STANDARD.md`,
2. both readers, `src/dashwave.js` and `tests/reader.py`,
3. a test file in `vectors.json` that fails without the change.

**A mistake in the code.** A pull request with a test file that shows it.

A test file goes into `vectors.json` with a `name` and a `file`. `npm run vectors` then writes down what the reader makes of it. Look at that before you send it: the text decides what is right, and the reader can be wrong.

Before you send it:

```sh
npm install
npm run build
npm test
npm run fuzz
npm run sabotage
```

`npm run sign -- https://example.org/your-page` makes a proof for a test file with a key that everybody has.

Never put an address in a test file that somebody could send money to. Use the test network, or the address of twenty zero bytes that is in there already.

What you send in is under the licenses of this repository: MIT for code and data, CC BY 4.0 for the text.
