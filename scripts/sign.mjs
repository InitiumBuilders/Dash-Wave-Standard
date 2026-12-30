/* A proof for a test file (STANDARD.md, part 5), made with a key that everybody has:

     npm run sign -- https://example.org/garden

   The key is the SHA-256 of `key_words` in vectors.json. Its address is on the test network, where money is not real.
   Never use it for anything else. */
import fs from 'node:fs'
import { secp256k1 } from '@noble/curves/secp256k1'
import { sha256 } from '@noble/hashes/sha2'
import { isHome, sentence } from '../src/dashwave.js'
import { messageHash } from '../src/proof.js'

const { key_words, signing } = JSON.parse(fs.readFileSync(new URL('../vectors.json', import.meta.url), 'utf8'))

/* What a Dash wallet gives back for "Sign Message": one byte for the key that comes back, then r and s. */
export function sign(line, key = sha256(new TextEncoder().encode(key_words))) {
  const signature = secp256k1.sign(messageHash(line), key, { lowS: true })
  return Buffer.from([31 + signature.recovery, ...signature.toCompactRawBytes()]).toString('base64')
}

const home = process.argv[2]
if (home && process.argv[1].endsWith('sign.mjs')) {
  if (!isHome(home)) throw new Error('This is no address a Wave can live at: ' + home)
  const line = sentence(home, signing.address)
  console.log(line)
  const signed = { by: 1, of: 1 }
  console.log(JSON.stringify({ asset: 'DASH', network: 'test', address: signing.address, signed, proof: sign(line) }, null, 2))
}
