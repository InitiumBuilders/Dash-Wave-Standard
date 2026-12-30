# The Dash Wave Standard

Version 1, draft. December 30, 2026. By August James.

Three questions turn your idea into a proposal people can back.

A Dash Wave is that proposal, written so that any site can show it. It says who needs what you're building, what you do next, and who can vouch for you. It has one home on the web, and you can take it to every community you want to reach.

A Wave is one small file. Anybody can write one and put it on a site of their own. This page says how the file is written, where it lies, and what a site does that shows it. It grows from the Wave Praxis: https://www.dashsupport.team/waves

In this text a **reader** is any site or app that shows a Wave. Where it says *must*, a Wave or a reader that does otherwise doesn't follow the standard.

## 1. One home

Every Wave has one home: an https address where people read it. Copies and cards can stand anywhere, and all of them lead back to it.

**Where the file lies.** If the home ends with a slash, the file is `wave.json` behind it. Otherwise it is the home with `.json` added.

| Home | File |
| --- | --- |
| `https://example.org/` | `https://example.org/wave.json` |
| `https://example.org/table` | `https://example.org/table.json` |

**How a home is written.**

- It begins with `https://`, then a host name, then a slash and a path. The path may be empty.
- The host name has two or more parts with a dot between them. Each part has 1 to 63 of the characters `a` to `z`, `0` to `9` and `-`, and no `-` at its beginning or end. The last part begins with a letter, so `localhost` and bare IP addresses are no homes. Names in other alphabets are written the way DNS has them (`xn--…`).
- A port may follow the host name, as in `example.org:8443`: a number from 1 to 65535 without a zero in front.
- The path has only the letters `A` to `Z` and `a` to `z`, digits and these characters: `. _ ~ ! $ & ' ( ) * + , ; = : @ % / -`
- No part of the path is empty, `.` or `..`. Only the last part may be empty, when the home ends with a slash.
- No user name, no password, no `?` and no `#`. It doesn't end with `.json`. At most 300 characters.
- `/waves` right behind the host is no home, because `/waves.json` is the list from part 8.

**So that other sites can read it,** the file is sent with `Content-Type: application/json` and `Access-Control-Allow-Origin: *`. It is JSON in UTF-8, without a byte order mark, and at most 65,536 bytes. It is one object. If a field stands in it twice, the last one counts. Objects and lists stand at most 32 deep, the file itself being the first, and a number is at most 32 characters long. A file that breaks any of this is no Wave.

## 2. What stands in the file

```json
{
  "$schema": "https://www.motus.love/waves/v1/schema.json",
  "dashwave": 1,
  "home": "https://example.org/table",
  "name": "Sunday Table",
  "story": "A long table where new builders meet every Sunday.\n\nNobody eats alone, and everybody brings one idea.",
  "next_move": {
    "text": "Rent the hall on Maple Street for March.",
    "by": "2027-02-20",
    "cost": { "amount": "12", "asset": "DASH" },
    "signed": { "by": 2, "of": 3 },
    "since": "2026-12-30T01:12:00Z"
  },
  "trust_base": {
    "people": 3,
    "named": [
      { "name": "Robin of the Bakery", "guide": true, "vouches_for": "I have cooked with them for two years." },
      { "name": "Alex Rivera" }
    ]
  },
  "done": [
    { "text": "Cook for twenty people.", "on": "2026-12-20" }
  ],
  "updated": "2026-12-30T01:12:00Z"
}
```

| Field | Must it be there? | What it is |
| --- | --- | --- |
| `dashwave` | yes | The number 1: the version of this standard. |
| `home` | yes | The home, written as in part 1. |
| `name` | yes | What the Wave is called. One line, at most 80 characters. |
| `story` | yes | Who needs what you're building, and why it matters. At most 1,200 characters, which reads in about a minute. A blank line begins a new paragraph. |
| `next_move` | no | What you do next (part 3). |
| `trust_base` | yes | The people who stand behind it (part 4). |
| `done` | no | A list of moves that are finished, the newest first, at most 60. Each has `text` (one line, at most 300 characters) and `on` (a day). It may have `link` (a link that shows it) and `tx` (the hash of a Dash transaction). |
| `funding` | no | A list of addresses where funding goes, at most 5 (part 5). |
| `proposal` | no | The hash of its Dash DAO proposal, once it is on the ballot. The proposal's own URL has to be this home, letter for letter. |
| `platform` | no | The id of its document on Dash Platform (part 9), as Platform writes it: 32 bytes in base58. |
| `links` | no | At most 10. Each has `title` (one line, at most 60 characters) and `url` (a link). |
| `language` | no | The language it is written in, such as `en` or `pt-BR`. |
| `began`, `ended` | no | Days. A Wave with `ended` is over, and it says so. |
| `updated` | yes | The time this file last changed. |

`$schema` may lead to the JSON Schema of these fields, so that an editor can help. Readers ignore it.

**Values.**

- A *text* is a JSON string with plain text in it, never HTML or Markdown. It has no control characters, no lone surrogates, and none of these: U+200B, U+2028, U+2029, U+202A to U+202E, U+2066 to U+2069, U+FEFF. (Control characters are U+0000 to U+001F and U+007F to U+009F. The story alone may have U+000A, the line break.) This is looked at first. Then the white space at both ends is cut off: spaces of every kind Unicode has, and line breaks. What is left has at least one letter, number, punctuation mark or symbol (the Unicode categories L, N, P and S). U+115F, U+1160, U+2800, U+3164 and U+FFA0 don't count as one, because they are drawn as nothing. Only then is its length looked at, in Unicode code points.
- Every other string is taken exactly as it stands. No white space is cut off.
- A *day* is written `2027-03-01`. It is a day that exists, in the year 1000 or later. A *time* is written `2027-03-01T18:00:00Z`, always in UTC, with hours from 00 to 23 and minutes and seconds from 00 to 59. A fraction of a second of one to three digits may stand before the `Z`.
- A *link* begins with `https://` in small letters. Then comes a host name as in part 1, in which capital letters are allowed too. After it there may be a port as in part 1, and then there may be a `/`, a `?` or a `#`, followed by any printable ASCII characters without spaces. At most 300 characters.
- A *hash* is 64 characters, `0` to `9` and `a` to `f`.
- A *whole number* is a JSON number from 1 to 1,000,000 that has no fraction once it is read as a 64-bit floating point number, the way JavaScript reads it: `3.0` is 3. `true` is no number.
- A *language* is two or three small letters, and then any number of parts of 2 to 8 letters or digits, each behind a hyphen. At most 35 characters.

**What breaks a rule is left out, and the rest still stands.**

- A field that breaks its rule is treated as if it weren't there. So is a field that is `null`.
- An entry of a list, `next_move` and `cost` are left out whole when something they must have is missing or breaks its rule.
- A list that is too long is cut after the last one allowed, and then each entry is looked at. A reader keeps the entries in the order it finds them. A list with nothing left in it counts as no list.
- If `dashwave`, `home`, `name`, `story`, `trust_base` with its `people`, or `updated` is missing or breaks its rule, the file is no Wave.
- A field this page doesn't name is ignored. Your own begin with `x_`, so that a later version never takes their name.

## 3. The next move is signed

A Wave has one next move at a time: what you will deliver, by when, and what it will cost.

| Field | Must it be there? | What it is |
| --- | --- | --- |
| `text` | yes | One line, at most 300 characters. |
| `signed` | yes | `by` and `of`, two whole numbers: how many people signed it, and how many the trust base had when they did. |
| `by` | no | The day it will be done. |
| `cost` | no | `amount` and `asset`, both of them. |
| `since` | no | The time it was signed. |

- `amount` is a string with a number in it, such as `"12.5"`. It has 1 to 15 digits, and then it may have a point and 1 to 18 digits. It begins with a zero only if that is the one digit before the point: `"0.5"` is right, `"012"` and `".5"` are not.
- `asset` is a short name, such as `"DASH"` or `"USD"`: 2 to 12 letters (`A` to `Z`, `a` to `z`), digits or points, and it doesn't begin with a point. If the letters D, A, S, H stand in it in a row, in capital or small letters and with points left out, it is `DASH` itself or it breaks the rule. So nothing else carries the name of Dash.

The trust base signs a move together. **It counts once more than half of them have signed:** `by` is larger than half of `of`, and never larger than `of`. Until then no `next_move` stands in the file. A move whose words change has no signatures any more.

## 4. A name needs a yes

`trust_base` has `people`, a whole number: how many people stand behind the Wave. It may have `named`, a list of those who are named, at most 60.

| Field of an entry | Must it be there? | What it is |
| --- | --- | --- |
| `name` | yes | One line, at most 60 characters. |
| `guide` | no | `true` for the Wave Guide. |
| `vouches_for` | no | What this person can vouch for. One line, at most 180 characters. |
| `link` | no | A link to a page of theirs. |

- **A name stands in the file only with a yes from its person,** given for this Wave. Everybody else is counted in `people`, and nothing says who they are.
- **Whoever said yes can take it back,** at any time and without a reason. Then the file changes at once.
- **A Wave has one Wave Guide.** If the guide isn't named, a reader says nothing about it.

`named` is read in this order. The list is cut after 60. Entries without a right `name` are left out. If there are still more than `people`, the ones beyond that number are left out. If then more than one entry says `"guide": true`, `guide` is left out of all of them.

## 5. The address is proven

Each entry of `funding` has `asset`, `address` and `signed`. The trust base signs an address as it signs a move, and the same rule holds. An entry without enough signatures is left out.

**Dash.** `asset` is `DASH`. The address is written in base58 and has its checksum. The 25 bytes it stands for are one version byte, 20 bytes, and the first 4 bytes of SHA-256 applied twice to the 21 before them.

| Network | One key | Several keys |
| --- | --- | --- |
| the main network, when there is no `network` field | version byte 76, begins with `X` | 16, begins with `7` |
| `"network": "test"` | 140, begins with `y` | 19, begins with `8` or `9` |

Any other value in `network` counts as if the field weren't there. An address with a wrong checksum, or one of the other network, is left out with its entry. The test network has no real money. It is there for trying things out.

**The proof.** The key of an address can say itself that it belongs to this Wave. Its owner opens the address in a Dash wallet, chooses *Sign Message*, and signs this line:

```
This address belongs to the Dash Wave at https://example.org/table: XagqqFetxiDb9wbartKDrXgnqLah6SqX2S
```

(Nobody has a key for the address in this example. What is sent there is lost.) The home and the address stand in the line exactly as in the file. What the wallet gives back, 88 characters of base64, goes into `proof`. To check it:

1. Take the line above, with the home and the address of the file. Never take the line from somewhere else.
2. Put together: the byte 25, the 25 bytes `DarkCoin Signed Message:` with a line break at the end, the length of the line, the line. The length is one byte below 253. From 253 on it is the byte 253 and then two bytes, the smaller one first.
3. Apply SHA-256 twice.
4. Decode `proof`. It has 65 bytes. The first one, less 27, is a number from 0 to 7. Its two lowest bits say which public key to recover, and if it is 4 or more the key is a compressed one. The other 64 bytes are r and s. Both forms of s count.
5. Recover the public key on the curve secp256k1. Apply SHA-256 and then RIPEMD-160 to it. The result has to be the 20 bytes of the address.

`proof` is 87 characters of base64 and one `=`, and the two bits that are left over in the 87th are zero. Anything else is left out, and the address itself stays.

**What a proof says.** Whoever holds this address says it belongs to this Wave. So nobody can show off with the address of somebody else. It doesn't say who that person is, it doesn't say that the trust base chose this address, and it doesn't say when it was signed. Whoever gets into the site of a home can put an address of their own there and prove it.

An address with several keys can't be proven this way. A `proof` may stand there, and the address is not proven.

**Other coins.** `asset` is their short name, as in part 3. `address` is 4 to 120 letters, digits and the characters `: . _ -`, and it begins with a letter or a digit. Version 1 doesn't say how such an address is checked, so it is never proven. `network` and `proof` belong to Dash alone; on another coin they are fields this page doesn't name.

## 6. How a Wave is read

A reader is given the address of a page, or finds one in a file. **The file is what comes back from that very address with status 200, sent as `application/json`.** A redirect isn't followed: with one, a stranger could have a Wave live on a site that isn't theirs. A reader may tell somebody that there is one.

1. An address that isn't written like a home (part 1) leads to no Wave. For any other, a reader must fetch the file from where part 1 says it lies, and never believe a copy.
2. If the file isn't a Wave, there is none.
3. If the file's `home` is the address the reader asked for, the Wave lives there. It is done.
4. Otherwise it held a copy. It fetches the file of the `home` it found, once. If that file is a Wave and names itself as its home, this is the Wave. If not, there is none.

A file that is longer than 65,536 bytes, counted after unpacking, is thrown away whole.

**A server that does this for others** opens only public addresses, and checks that for the address the name leads to, not only for the name. It waits ten seconds at most.

## 7. What a reader shows

- The whole home, without `https://`, stands beside the name of the Wave, always, as it is written in `home`. Many people can have pages on one host, so the host alone isn't enough. Where there is no room for all of it, the host stays whole and it can be seen that something is missing. Beside an address for funding the whole home always stands.
- It says what it has checked itself: that the Wave lives at its home, that a Dash address has no wrong letter, and that an address is proven. This stands apart from the texts of the Wave, so that no name can pass for a check.
- It says what it takes from the home: the names, what people vouch for, how many there are, how many signed, and what is done. A `tx` shows that a transaction exists, never that it belongs to the Wave.
- It shows text as text, and changes none of it. Where it shows less, it leads to the whole Wave. Every text of a Wave stands in a piece of the page of its own (`<bdi>` in HTML), so that it can't turn around what stands beside it.
- Beside an address it says that what somebody sends is a gift, and that **no Wave promises funding or returns.**
- It says that an address isn't proven, that nobody checked the address of another coin for wrong letters, and that an address belongs to the test network. It offers no way to pay to the test network, and it never makes a link of the address of another coin.
- It shows a `proposal` as one of the Dash DAO only after it has looked it up on the network and found this home as its URL.
- **It asks the home again at least once a day.** What is gone there, a name above all, is then gone from the reader too, and from everything it kept.
- Where the file is gone (404 or 410) or is no Wave any more, it takes the Wave down at once. Where it couldn't be read for seven days, for whatever reason, it takes it down too, with everything it kept.
- A reader that keeps Waves remembers the address it showed last. When it changes, the reader says so, and since when, for 30 days.
- A file with a higher number in `dashwave` follows a later version. A reader of version 1 shows nothing of it and leads to its home.

## 8. Many Waves on one site

A site with several Waves lists their homes at `/waves.json`, with the same two headers:

```json
{ "dashwave": 1, "waves": ["https://example.org/table", "https://example.org/garden"] }
```

The list has at most 524,288 bytes. It is cut after 1,000 homes, and the newest stand first. A reader takes only homes on the same host and port as the list. Every one of them is then read as in part 6.

## 9. On Dash Evolution

The file says how many people signed, and a reader has to take the home's word for it. On Dash Platform everybody signs with an identity of their own, so anybody can count.

`contract.json`, beside this page, is the same standard as a data contract. It has eight types of documents:

| Document | Who writes it | What it says |
| --- | --- | --- |
| `wave` | its builder | The Wave. Its home never changes. |
| `stand` | anybody | I stand behind this Wave. |
| `seat` | the builder | Whoever wrote this `stand` has a seat in the trust base, and may be the one Wave Guide. |
| `unseat` | the builder | This seat is taken away. |
| `move` | somebody with a seat | What we could do next. |
| `address` | the builder | Where funding goes. |
| `yes` | somebody with a seat | I sign this move, or this address. Once. |
| `done` | the builder | This move is finished. |

The network itself makes sure of the middle column. A `seat`, an `unseat`, a `move` and an `address` can't be changed or deleted. A `stand`, a `yes` and a `done` can be deleted by whoever wrote them: that is leaving, taking a signature back, and saying that it wasn't finished after all.

A reader counts like this:

- **A `wave` belongs to a home only if the file at that home names it in `platform`.** Otherwise a reader shows nothing of it, because anybody can write any home into a document.
- The trust base of a moment is every `seat` that was there and had no `unseat`.
- A move or an address counts when more than half of the trust base of the moment it was written has said `yes` to it. So nobody can make it count by taking seats away afterwards. A `yes` counts as long as it is there.
- The next move is the newest one that counts and has no `done`. A `done` for a move that doesn't count means nothing.
- Of the addresses that count, the newest one for each `asset` is the one. A new one that is signed ends the old one.
- A reader shows only moves and addresses that count, and nobody who has taken back their `stand`.

The contract has no field for a name. An identity can have a public name, though, and what is on a public network can still be found after it is deleted. So people write their `stand` first, and nobody else can write it for them.

It is a draft too, and it isn't registered on the network yet. Dash's own library accepts its form under the rules of protocol version 15. How its types point at each other is something the network looks at when a contract is registered.

## 10. What is here to build with

The standard has its home at https://github.com/InitiumBuilders/Dash-Wave-Standard. There is this text, the source of everything below, the tests, and the place to ask or to propose a change. Ready to use, the files also lie at `https://www.motus.love/waves/v1/`, and every site may load them from there.

The code and the data files are under the MIT License. This text is under CC BY 4.0: pass it on, translate it, build on it, and name "The Dash Wave Standard" by August James with a link to it.

| File | What it is |
| --- | --- |
| `standard.md` | This text. |
| `dashwave.js` | A reader in one file. Take a copy and use that: `import { readWave } from "./dashwave.js"`. In a browser it works as it is. On a server, give it a `get` that opens only public addresses (part 6): `src/get-public.js` in the repository is one for Node. |
| `card.js` | A card for your own site, in two lines of HTML. |
| `builds.json` | Only at motus.love: both of them again at addresses that never change, each with its SHA-384. A page that loads one of these with `integrity` runs exactly what you looked at, whatever happens here. |
| `schema.json` | The fields as a JSON Schema. It doesn't know checksums, signatures or homes. |
| `vectors.json` | Files that are Waves and files that aren't, and what a reader has to make of each. |
| `contract.json` | The data contract for Dash Platform. |
| `noble-license.txt` | The license of the two libraries by Paul Miller that are part of `dashwave.js` and `card.js`: noble-curves and noble-hashes. |

## 11. Versions

Within version 1 fields can be added that nobody needs to know. Everything that changes what a file means gets the next number. While this says *draft*, details may still change, and each change stands here.

- December 30, 2026: first draft. An AI agent that had seen nothing but this text wrote a reader from it, in another language, and it came to the same result for every test file. Another one tried to cheat with it, and found 24 ways in or around. Each of them is closed above, or named. The same day the standard got a home of its own and its licenses.
