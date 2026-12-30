/* Does the key of a Dash address say so itself? (STANDARD.md, part 5)

   This is how Dash Core signs a message ("Sign Message", `signmessage`): the words behind an opening of their own,
   hashed twice, and a signature from which the public key comes back. If that key makes the address, whoever signed
   holds it. Nothing here ever sees a private key. */
import { secp256k1 } from '@noble/curves/secp256k1'
import { sha256 } from '@noble/hashes/sha2'
import { ripemd160 } from '@noble/hashes/legacy'

const OPENING = 'DarkCoin Signed Message:\n'
const lengthBytes = (n) => (n < 253 ? [n] : [253, n & 255, n >> 8])

export function messageHash(text) {
  const encoder = new TextEncoder()
  const opening = encoder.encode(OPENING)
  const words = encoder.encode(text)
  const all = [...lengthBytes(opening.length), ...opening, ...lengthBytes(words.length), ...words]
  return sha256(sha256(Uint8Array.from(all)))
}

const fromBase64 = (s) => {
  try {
    return Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
  } catch {
    return new Uint8Array()
  }
}

/* `address` is what dashAddress() gives back: its 20 bytes are in `hash`. */
export function signedBy(address, text, signature) {
  try {
    if (!address || address.kind !== 'key') return false
    const s = fromBase64(String(signature || '').trim())
    if (s.length !== 65 || s[0] < 27 || s[0] > 34) return false
    const compressed = s[0] >= 31
    const key = secp256k1.Signature.fromCompact(s.subarray(1))
      .addRecoveryBit((s[0] - 27) & 3)
      .recoverPublicKey(messageHash(text))
      .toRawBytes(compressed)
    const hash = ripemd160(sha256(key))
    return hash.length === address.hash.length && hash.every((x, i) => x === address.hash[i])
  } catch {
    return false
  }
}
