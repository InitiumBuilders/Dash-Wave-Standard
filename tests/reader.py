"""A second reader for the Dash Wave Standard, so that the first one can't agree with itself.

An AI agent wrote it from the first draft of STANDARD.md alone and had seen no other reader. Since then it changes with the text:
whoever changes a rule changes the text first, and then both readers.

    python3 tests/reader.py given.json answers.json

Given {"files": [{"n", "file" or "text"}], "reads": [{"n", "asked", "web"}], "lists": the same}, it writes what it makes of each. The tests
(standard.test.mjs) run it. It needs nothing but Python's standard library.
"""
import base64, datetime, hashlib, json, re, sys, unicodedata

# --- RIPEMD-160 ---------------------------------------------------------------

def _orders():
    rho = [7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8]
    left, right = [list(range(16))], [[(9 * i + 5) % 16 for i in range(16)]]
    for _ in range(4):
        left.append([rho[i] for i in left[-1]])
        right.append([rho[i] for i in right[-1]])
    return sum(left, []), sum(right, [])

R1, R2 = _orders()
SHIFTS = [[11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8],
          [12, 13, 11, 15, 6, 9, 9, 7, 12, 15, 11, 13, 7, 8, 7, 7],
          [13, 15, 14, 11, 7, 7, 6, 8, 13, 14, 13, 12, 5, 5, 6, 9],
          [14, 11, 12, 14, 8, 6, 5, 5, 15, 12, 15, 14, 9, 9, 8, 6],
          [15, 12, 13, 13, 9, 5, 8, 6, 14, 11, 12, 11, 8, 6, 5, 5]]
K1 = [0, 0x5A827999, 0x6ED9EBA1, 0x8F1BBCDC, 0xA953FD4E]
K2 = [0x50A28BE6, 0x5C4DD124, 0x6D703EF3, 0x7A6D76E9, 0]
F = [lambda x, y, z: x ^ y ^ z,
     lambda x, y, z: (x & y) | (~x & z),
     lambda x, y, z: (x | ~y) ^ z,
     lambda x, y, z: (x & z) | (y & ~z),
     lambda x, y, z: x ^ (y | ~z)]
M32 = 0xFFFFFFFF

def rol(v, n):
    v &= M32
    return (v << n | v >> (32 - n)) & M32

def ripemd160(data):
    h = [0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0]
    msg = data + b"\x80" + bytes((55 - len(data)) % 64) + (8 * len(data)).to_bytes(8, "little")
    for at in range(0, len(msg), 64):
        x = [int.from_bytes(msg[at + i:at + i + 4], "little") for i in range(0, 64, 4)]
        lines = []
        for order, ks, fs in ((R1, K1, F), (R2, K2, F[::-1])):
            a, b, c, d, e = h
            for j in range(80):
                n, w = j // 16, order[j]
                t = rol(a + fs[n](b, c, d) + x[w] + ks[n], SHIFTS[n][w]) + e
                a, e, d, c, b = e, d, rol(c, 10), b, t & M32
            lines.append((a, b, c, d, e))
        p, q = lines
        h = [(h[(i + 1) % 5] + p[(i + 2) % 5] + q[(i + 3) % 5]) & M32 for i in range(5)]
    return b"".join(v.to_bytes(4, "little") for v in h)

# --- secp256k1, base58 and the proof ------------------------------------------

P = 2**256 - 2**32 - 977
N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
G = (0x79BE667EF9DCBBAC55A06295CE870B07029BFCDB2DCE28D959F2815B16F81798,
     0x483ADA7726A3C4655DA4FBFC0E1108A8FD17B448A68554199C47D08FFB10D4B8)

def add(a, b):
    if a is None or b is None:
        return a or b
    if a[0] == b[0]:
        if (a[1] + b[1]) % P == 0:
            return None
        m = 3 * a[0] * a[0] * pow(2 * a[1], -1, P)
    else:
        m = (b[1] - a[1]) * pow(b[0] - a[0], -1, P)
    x = (m * m - a[0] - b[0]) % P
    return x, (m * (a[0] - x) - a[1]) % P

def mul(k, point):
    out = None
    while k:
        if k & 1:
            out = add(out, point)
        point = add(point, point)
        k >>= 1
    return out

def sha(data):
    return hashlib.sha256(data).digest()

def recover(digest, proof):
    """The public key that made this signature, as bytes, or None."""
    head, r, s = proof[0] - 27, int.from_bytes(proof[1:33], "big"), int.from_bytes(proof[33:], "big")
    if not (0 <= head <= 7 and 0 < r < N and 0 < s < N):
        return None
    x = r + (N if head & 2 else 0)
    square = (x**3 + 7) % P
    y = pow(square, (P + 1) // 4, P)
    if x >= P or y * y % P != square:
        return None
    if y & 1 != head & 1:
        y = P - y
    inverse = pow(r, -1, N)
    key = add(mul(s * inverse % N, (x, y)), mul(-int.from_bytes(digest, "big") * inverse % N, G))
    if key is None:
        return None
    kx, ky = (v.to_bytes(32, "big") for v in key)
    return bytes([2 + (key[1] & 1)]) + kx if head & 4 else b"\x04" + kx + ky

B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

def base58(text):
    if not isinstance(text, str) or not 0 < len(text) <= 64 or any(c not in B58 for c in text):
        return None
    number = 0
    for c in text:
        number = number * 58 + B58.index(c)
    zeros = len(text) - len(text.lstrip("1"))
    return bytes(zeros) + number.to_bytes((number.bit_length() + 7) // 8, "big")

def is_proven(entry, home):
    if entry["asset"] != "DASH" or "proof" not in entry:
        return False
    raw = base58(entry["address"])
    if raw[0] not in (76, 140):
        return False
    line = f"This address belongs to the Dash Wave at {home}: {entry['address']}".encode()
    size = bytes([len(line)]) if len(line) < 253 else b"\xfd" + len(line).to_bytes(2, "little")
    digest = sha(sha(b"\x19DarkCoin Signed Message:\n" + size + line))
    key = recover(digest, base64.b64decode(entry["proof"]))
    return key is not None and ripemd160(sha(key)) == raw[1:21]

# --- Values: each rule gives back the value, or None when it is broken ---------

HOST = r"(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?"
PORT = r"(?::([1-9][0-9]{0,4}))?"
HOME = re.compile(rf"https://{HOST}{PORT}(/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*)")
LINK = re.compile(rf"https://(?i:{HOST}){PORT}(?:[/?#][!#-;=?-\[\]_a-z~]*)?", re.ASCII)
PERCENT = re.compile(r"%(?![0-9A-Fa-f]{2})|%(?:2[EeFf]|5[Cc])")
FORBIDDEN = re.compile("[\0-\x1f\x7f-\x9f\ud800-\udfff\u200b\u2028-\u202e\u2066-\u2069\ufeff]")
BLANK = "\u115f\u1160\u2800\u3164\uffa0"
CUT = re.compile("[\U000e0000-\U000e01ef]")

def matching(pattern, longest=10**6):
    rule = re.compile(pattern)
    return lambda v: v if isinstance(v, str) and len(v) <= longest and rule.fullmatch(v) else None

def address_of(pattern, v):
    m = pattern.fullmatch(v) if isinstance(v, str) and len(v) <= 300 else None
    return m if m and int(m[1] or 1) <= 65535 and m[1] != "443" else None

def link(v):
    return v if address_of(LINK, v) else None

def home(v):
    m = address_of(HOME, v)
    if not m or v.endswith(".json") or m[2] == "/waves" or PERCENT.search(m[2]):
        return None
    *parts, last = m[2][1:].split("/")
    return None if last in (".", "..", "wave") or any(p in ("", ".", "..") for p in parts) else v

def text(longest, lines=False):
    def rule(v):
        if isinstance(v, str) and lines:
            v = v.replace("\r\n", "\n")
        if not isinstance(v, str) or FORBIDDEN.search(v.replace("\n", "") if lines else v):
            return None
        v = CUT.sub("", v)
        first, last = 0, len(v)
        space = lambda c: c == "\n" or unicodedata.category(c) == "Zs"
        while first < last and space(v[first]):
            first += 1
        while first < last and space(v[last - 1]):
            last -= 1
        v = v[first:last]
        seen = any((unicodedata.category(c)[0] in "LNPS" or unicodedata.category(c) == "Cn") and c not in BLANK for c in v)
        return v if seen and len(v) <= longest else None
    return rule

def whole(v):
    good = isinstance(v, (int, float)) and not isinstance(v, bool) and 1 <= v <= 1000000
    return int(v) if good and v == int(v) else None

def day(v):
    if not isinstance(v, str) or not re.fullmatch(r"[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}", v):
        return None
    try:
        datetime.date(*map(int, v.split("-")))
        return v
    except ValueError:
        return None

TIME = matching(r".{10}T(?:[01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](?:\.[0-9]{1,3})?Z")

def time(v):
    return v if TIME(v) and day(v[:10]) else None

def asset(v):
    ok = isinstance(v, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9.]{1,11}", v)
    return v if ok and (v == "DASH" or "dash" not in v.replace(".", "").lower()) else None

def proof(v):
    if not isinstance(v, str) or not re.fullmatch(r"[A-Za-z0-9+/]{87}=", v):
        return None
    return v if base64.b64encode(base64.b64decode(v)).decode() == v else None

HASH = matching(r"[0-9a-f]{64}")
AMOUNT = matching(r"(?:0|[1-9][0-9]{0,14})(?:\.[0-9]{1,18})?")
LANGUAGE = matching(r"[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*", 35)
OTHER_ADDRESS = matching(r"[A-Za-z0-9][A-Za-z0-9:._-]{3,119}")

# --- Objects and lists --------------------------------------------------------

def obj(must, may={}, after=lambda v: v):
    """An object: None if a field it must have is not right, without any other that is wrong."""
    def rule(v):
        if not isinstance(v, dict):
            return None
        out = {k: r for k, f in {**must, **may}.items() if (r := f(v.get(k))) is not None}
        return after(out) if all(k in out for k in must) else None
    return rule

def items(entry, most):
    def rule(v):
        if not isinstance(v, list):
            return None
        return [r for e in v[:most] if (r := entry(e)) is not None] or None
    return rule

def anything(v):
    return v

SIGNED = obj({"by": whole, "of": whole}, after=lambda v: v if v["of"] < 2 * v["by"] <= 2 * v["of"] else None)

def funded(v):
    if v["asset"] != "DASH":
        network = text(40)(v.pop("network", None))
        v.pop("proof", None)
        return {**v, "network": network} if network and OTHER_ADDRESS(v["address"]) else v if OTHER_ADDRESS(v["address"]) else None
    if v.get("network") != "test":
        v.pop("network", None)
    if "proof" in v and proof(v["proof"]) is None:
        del v["proof"]
    raw = base58(v["address"])
    versions = (140, 19) if "network" in v else (76, 16)
    good = raw and len(raw) == 25 and raw[0] in versions and sha(sha(raw[:21]))[:4] == raw[21:]
    return v if good else None

def trust(v):
    if "named" in v:
        v["named"] = v["named"][:v["people"]]
        if sum("guide" in e for e in v["named"]) > 1:
            for e in v["named"]:
                e.pop("guide", None)
    return v

PERSON = obj({"name": text(60)},
             {"guide": lambda v: True if v is True else None, "vouches_for": text(180), "link": link})
WAVE = obj(
    {"dashwave": lambda v: 1 if whole(v) == 1 else None, "home": home, "name": text(80),
     "story": text(1200, True),
     "trust_base": obj({"people": whole}, {"named": items(PERSON, 60)}, trust)},
    {"next_move": obj({"text": text(300), "signed": SIGNED},
                      {"by": day, "cost": obj({"amount": AMOUNT, "asset": asset}), "since": time}),
     "done": items(obj({"text": text(300), "on": day}, {"link": link, "tx": HASH, "signed": SIGNED}), 60),
     "funding": items(obj({"asset": asset, "address": anything, "signed": SIGNED},
                          {"network": anything, "proof": anything}, funded), 5),
     "proposal": HASH, "language": LANGUAGE, "began": day, "ended": day, "updated": time,
     "platform": lambda v: v if len(base58(v) or b"") == 32 else None,
     "links": items(obj({"title": text(60), "url": link}), 10)})

# --- Files --------------------------------------------------------------------

TOKEN = re.compile(r'"(?:[^"\\]|\\.)*"|[\[\]{}]|-?[0-9][0-9.eE+-]*', re.S)

def no_constant(v):
    raise ValueError(v)

def read_json(body, most):
    """What stands in the text of a file, or None."""
    if len(body.encode("utf-8", "surrogatepass")) > most:
        return None
    depth = 0
    for token in TOKEN.findall(body):
        if token in "[{":
            depth += 1
            if depth > 32:
                return None
        elif token in "]}":
            depth -= 1
        elif token[0] != '"' and len(token) > 32:
            return None
    try:
        return json.loads(body, parse_constant=no_constant)
    except ValueError:
        return None

def read_file(body):
    return WAVE(read_json(body, 65536))

def read_home(asked, web):
    """The Wave that lives where the asked address leads to, or None."""
    def fetch(at):
        answer = web.get(at + ("wave.json" if at.endswith("/") else ".json"), {})
        return read_file(answer.get("body", "")) if answer.get("status") == 200 else None
    wave = fetch(asked) if home(asked) else None
    if wave and wave["home"] != asked:
        at = wave["home"]
        wave = fetch(at)
        if wave and wave["home"] != at:
            return None
    return wave

def read_list(asked, web):
    """The homes in the list of a site, or None if it has no such list."""
    site = re.match(r"https://[^/?#]+", asked)
    answer = web.get(site[0] + "/waves.json", {}) if site and home(site[0] + "/") else {}
    given = read_json(answer.get("body", ""), 524288) if answer.get("status") == 200 else None
    if not isinstance(given, dict) or whole(given.get("dashwave")) != 1 or not isinstance(given.get("waves"), list):
        return None
    homes = [h for h in given["waves"][:1000] if home(h) and h.startswith(site[0] + "/")]
    return list(dict.fromkeys(homes))

def main(source, target):
    with open(source, encoding="utf-8") as f:
        given = json.load(f)
    files, reads, lists = [], [], []
    for one in given["files"]:
        body = one["text"] if "text" in one else json.dumps(one["file"], ensure_ascii=False)
        wave = read_file(body)
        proven = [is_proven(e, wave["home"]) for e in wave.get("funding", [])] if wave else []
        files.append({"n": one["n"], "is_wave": wave is not None, "wave": wave, "proven": proven})
    for one in given["reads"]:
        wave = read_home(one["asked"], one["web"])
        reads.append({"n": one["n"], "wave_at": wave and wave["home"], "wave": wave})
    for one in given.get("lists", []):
        lists.append({"n": one["n"], "homes": read_list(one["asked"], one["web"])})
    with open(target, "w", encoding="utf-8") as f:
        json.dump({"files": files, "reads": reads, "lists": lists}, f, indent=1)

if __name__ == "__main__":
    main(*sys.argv[1:3])
