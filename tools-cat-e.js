// Category E tools (65-74) Security, Crypto & Privacy for vorhand.co.uk.
// Vanilla ES module: no external dependencies, no network requests, no eval.
// Pure functions are DOM-free and node-testable; mountCatE builds the UI.
// Secrets are handled only in memory on this device: nothing here writes a
// password, passphrase, key or TOTP secret to localStorage or anywhere else.

export const CAT_E_IDS = [
  'password-generator',
  'hash-and-checksum-generator-file-and-text',
  'client-side-aes-gcm-text-encryptor-decryptor',
  'uuid-ulid-nanoid-bulk-generator',
  'hmac-signature-generator',
  'totp-2fa-authenticator-code-generator',
  'url-tracker-and-utm-parameter-stripper',
  'browser-privacy-and-fingerprint-exposure-check',
  'caesar-rot13-and-vigen-re-cipher-tool',
  'bcrypt-argon2-hash-format-inspector',
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const escapeHtmlE = esc;

/* ---------------- shared byte / encoding helpers ---------------- */

const te = new TextEncoder();
const td = new TextDecoder();
export const textToBytes = (s) => te.encode(String(s ?? ''));
export function toBytes(input) {
  if (input == null) return new Uint8Array(0);
  if (typeof input === 'string') return textToBytes(input);
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (Array.isArray(input)) return Uint8Array.from(input);
  throw new Error('Expected text, a Uint8Array or an ArrayBuffer.');
}
export const bytesToHex = (bytes) => [...toBytes(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
export function hexToBytes(hex) {
  const clean = String(hex ?? '').replace(/[\s:_-]/g, '').replace(/^0x/i, '');
  if (!clean || clean.length % 2 || /[^0-9a-f]/i.test(clean)) throw new Error('Not valid hex (an even number of 0-9 / a-f characters is required).');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function bytesToBase64(bytes, urlSafe = false) {
  const b = toBytes(bytes);
  let out = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63]
      + (i + 1 < b.length ? B64[(n >> 6) & 63] : '=')
      + (i + 2 < b.length ? B64[n & 63] : '=');
  }
  return urlSafe ? out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : out;
}
export function base64ToBytes(str) {
  const clean = String(str ?? '').trim().replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '');
  if (!clean || /[^A-Za-z0-9+/=]/.test(clean)) throw new Error('Not valid base64.');
  const padded = clean.padEnd(Math.ceil(clean.length / 4) * 4, '=');
  const out = [];
  for (let i = 0; i < padded.length; i += 4) {
    const vals = [...padded.slice(i, i + 4)].map((c) => (c === '=' ? 0 : B64.indexOf(c)));
    if (vals.some((v) => v < 0)) throw new Error('Not valid base64.');
    const n = (vals[0] << 18) | (vals[1] << 12) | (vals[2] << 6) | vals[3];
    out.push((n >> 16) & 255);
    if (padded[i + 2] !== '=') out.push((n >> 8) & 255);
    if (padded[i + 3] !== '=') out.push(n & 255);
  }
  return Uint8Array.from(out);
}
function subtle() {
  const c = globalThis.crypto;
  if (!c?.subtle) throw new Error('WebCrypto (crypto.subtle) is not available here — a secure context (https or localhost) is required.');
  return c.subtle;
}
// Unbiased random integer in [0, max). rng, if given, is called as rng(max)
// and must return an integer in range (used for deterministic tests).
export function randomInt(max, rng) {
  if (!Number.isInteger(max) || max <= 0) throw new Error('randomInt needs a positive integer bound.');
  if (typeof rng === 'function') {
    const v = Math.floor(rng(max));
    if (!(v >= 0 && v < max)) throw new Error('Supplied rng returned a value out of range.');
    return v;
  }
  if (!globalThis.crypto?.getRandomValues) throw new Error('crypto.getRandomValues is not available in this environment.');
  // Rejection sampling: discard values in the incomplete final block so every
  // outcome is equally likely (no modulo bias).
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  let v;
  do { globalThis.crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
  return v % max;
}
export function randomBytes(n, rng) {
  if (typeof rng === 'function') return Uint8Array.from({ length: n }, () => randomInt(256, rng));
  const out = new Uint8Array(n);
  // getRandomValues is capped at 65536 bytes per call.
  for (let i = 0; i < n; i += 65536) globalThis.crypto.getRandomValues(out.subarray(i, i + 65536));
  return out;
}
function constantTimeEqual(a, b) {
  const x = toBytes(a); const y = toBytes(b);
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i += 1) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
export { constantTimeEqual };

/* ================= 65. Password / passphrase generator ================= */

// 320 common, easy-to-type words for passphrases (8.32 bits per word).
export const WORDLIST = `apple river stone cloud tiger ocean mountain forest silver golden copper velvet harbor meadow thunder lightning breeze sunset sunrise winter summer autumn spring garden bridge castle dragon eagle falcon guitar hammer island jungle kettle lemon marble needle orange pencil quartz rabbit saddle temple umbrella valley walnut yellow zephyr anchor basket candle dolphin ember feather glacier horizon ivory jacket koala ladder magnet nectar orchard pepper quilt rocket sapphire tulip uranium violet willow xenon yogurt zipper almond beacon cinder daisy eclipse fable garnet hazel indigo jasmine kelp lagoon mosaic nutmeg onyx prairie quiver raven sorrel topaz urchin verbena wren yarrow zinc apricot birch cobalt dahlia elm fig granite heather iris juniper kiwi linden mango nutmeg2 olive poppy rowan sorrel2 thistle ursula vine wisteria yucca zinnia amber bamboo cedar delta ember2 fjord geyser holly inlet jasper krill lotus mistletoe north opal pine quarry reed sable tundra upland vault wheat xylem yarn zenith alder basil clover dune elder fern grove hawthorn inkwell jade kestrel larch maple nutmeg3 oak pebble quince rye spruce tamarack umber vetch walnut2 yew zelkova acorn bayberry cattail dogwood elderberry fennel ginger hickory iris2 jonquil kudzu lavender mulberry nettle oregano parsley quill rosemary sage tarragon uvilla vanilla wintergreen ximenia yarrow2 ziziphus arrow beacon2 compass driftwood evergreen firefly granite2 harbor2 inkblot jackal kayak lantern moonbeam nightfall obsidian pinecone quicksand rainbow starlight tidepool undertow voyage waterfall xenial yardarm zephyr2 atlas blaze canyon dune2 estuary flint gorge headland isthmus jetty knoll lagoon2 mesa narrows oasis plateau quarry2 ravine summit talus upland2 vale watershed yard zenith2 aurora borealis comet dusk eclipse2 frost galaxy halo ion jetstream Kepler lunar meteor nebula orbit pulsar quasar radiant solar twilight umbra vortex wanderer xray yielding zodiac asteroid belt cosmic dust ether flare gravity helix ion2 jovian kuiper lightyear magnetar nova occult perihelion quasar2 radiation supernova transit universe void warp xeno yield zenith3 anchor2 beacon3 cipher delta2 ember3 flint2 garnet2 harbor3 iris3 jasper2 kelp2 lantern2 mosaic2 nectar2 onyx2 pepper2 quartz2 raven2 sapphire2 topaz2 umbrella2 velvet2 willow2 xenon2 yogurt2 zipper2`.split(/\s+/).map((w) => w.replace(/\d+$/, ''));
// De-duplicate while preserving order; the list above is intentionally >256
// unique words even after de-duplication (verified in tests).
for (let i = WORDLIST.length - 1; i >= 0; i -= 1) {
  if (WORDLIST.indexOf(WORDLIST[i]) !== i) WORDLIST.splice(i, 1);
}

export const CHARSETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.<>?/~',
};
const AMBIGUOUS = '0Oo1lI|`\'"';

function passwordPool(opts = {}) {
  const {
    lower = true, upper = true, digits = true, symbols = false,
    excludeAmbiguous = false, customCharset = '',
  } = opts;
  let sets = [];
  if (customCharset) sets = [String(customCharset)];
  else {
    if (lower) sets.push(CHARSETS.lower);
    if (upper) sets.push(CHARSETS.upper);
    if (digits) sets.push(CHARSETS.digits);
    if (symbols) sets.push(CHARSETS.symbols);
  }
  if (excludeAmbiguous) sets = sets.map((s) => [...s].filter((c) => !AMBIGUOUS.includes(c)).join('')).filter(Boolean);
  sets = sets.map((s) => [...new Set(s)].join(''));
  const pool = [...new Set(sets.join(''))].join('');
  if (!pool) throw new Error('Select at least one character set.');
  return { sets, pool };
}

export function generatePassword(opts = {}, rng) {
  const length = clamp(Math.floor(opts.length ?? 16) || 16, 4, 256);
  const { sets, pool } = passwordPool(opts);
  const chars = [];
  // Guarantee one character from each selected set (when it fits), then fill
  // from the whole pool and shuffle, so the guaranteed characters are not in
  // predictable positions.
  if (opts.requireEach !== false && length >= sets.length) {
    for (const set of sets) chars.push(set[randomInt(set.length, rng)]);
  }
  while (chars.length < length) chars.push(pool[randomInt(pool.length, rng)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1, rng);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export function generatePassphrase(opts = {}, rng) {
  const words = clamp(Math.floor(opts.words ?? opts.wordCount ?? 5) || 5, 2, 20);
  const separator = opts.separator ?? '-';
  const picked = Array.from({ length: words }, () => WORDLIST[randomInt(WORDLIST.length, rng)]);
  const styled = picked.map((w) => (opts.capitalise || opts.capitalize
    ? w.charAt(0).toUpperCase() + w.slice(1) : w));
  let out = styled.join(separator);
  if (opts.addNumber) out += `${separator}${randomInt(100, rng)}`;
  if (opts.addSymbol) out += '!@#$%&*?'[randomInt(8, rng)];
  return out;
}

export function strengthLabel(bits) {
  if (bits < 40) return 'Weak';
  if (bits < 60) return 'Fair';
  if (bits < 80) return 'Strong';
  if (bits < 110) return 'Very strong';
  return 'Excellent';
}
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds > 3.15e18) return 'longer than the age of the universe';
  if (seconds < 1) return 'under a second';
  const units = [[31557600, 'year'], [86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']];
  for (const [size, name] of units) {
    if (seconds >= size) {
      const v = seconds / size;
      const shown = v >= 1000 ? v.toExponential(2) : v.toFixed(v >= 100 ? 0 : 1);
      return `${shown} ${name}${v === 1 ? '' : 's'}`;
    }
  }
  return 'under a second';
}
// Accepts either an options object (as for generatePassword / passphrase with
// {mode:'passphrase'}) or an existing password string (pool estimated from
// the character classes present — an estimate, since how it was generated is
// unknown).
export function passwordEntropy(input = {}) {
  let bits; let poolSize; let length;
  if (typeof input === 'string') {
    length = input.length;
    poolSize = 0;
    if (/[a-z]/.test(input)) poolSize += 26;
    if (/[A-Z]/.test(input)) poolSize += 26;
    if (/\d/.test(input)) poolSize += 10;
    if (/[^A-Za-z0-9]/.test(input)) poolSize += 33;
    if (!poolSize) poolSize = 1;
    bits = length * Math.log2(poolSize);
  } else if (input.mode === 'passphrase') {
    const words = clamp(Math.floor(input.words ?? input.wordCount ?? 5) || 5, 2, 20);
    poolSize = WORDLIST.length;
    length = words;
    bits = words * Math.log2(WORDLIST.length)
      + (input.addNumber ? Math.log2(100) : 0)
      + (input.addSymbol ? 3 : 0);
  } else {
    const { pool } = passwordPool(input);
    poolSize = pool.length;
    length = clamp(Math.floor(input.length ?? 16) || 16, 4, 256);
    bits = length * Math.log2(poolSize);
  }
  // Average crack time = half the search space. Rates are stated assumptions,
  // labelled as estimates in the UI — real rates vary enormously by hash type
  // and hardware.
  const rates = [
    ['Online, throttled (100 guesses/sec)', 100],
    ['Offline, slow hash e.g. bcrypt (10k/sec)', 1e4],
    ['Offline, fast hash, one GPU (10 billion/sec)', 1e10],
    ['Offline, large GPU rig (1 trillion/sec)', 1e12],
  ];
  const crackTimes = rates.map(([label, rate]) => {
    const seconds = (2 ** (bits - 1)) / rate;
    return { label, rate, seconds, display: formatDuration(seconds) };
  });
  return {
    bits: Math.round(bits * 10) / 10, poolSize, length,
    strength: strengthLabel(bits), crackTimes,
  };
}

/* ================= 66. Hash & checksum (MD5 + SHA family) ================= */

// Pure-JS MD5 (RFC 1321). WebCrypto has no MD5, and checksums still need it.
const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0);
export function md5Bytes(input) {
  const src = toBytes(input);
  const bitLenLo = (src.length << 3) >>> 0;
  const bitLenHi = Math.floor(src.length / 536870912) >>> 0;
  const paddedLen = (((src.length + 9 + 63) >> 6) << 6);
  const msg = new Uint8Array(paddedLen);
  msg.set(src);
  msg[src.length] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(paddedLen - 8, bitLenLo, true);
  view.setUint32(paddedLen - 4, bitLenHi, true);
  let a0 = 0x67452301; let b0 = 0xefcdab89; let c0 = 0x98badcfe; let d0 = 0x10325476;
  const m = new Uint32Array(16);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i += 1) m[i] = view.getUint32(off + i * 4, true);
    let a = a0; let b = b0; let c = c0; let d = d0;
    for (let i = 0; i < 64; i += 1) {
      let f; let g;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const sum = (a + f + MD5_K[i] + m[g]) >>> 0;
      const s = MD5_S[i];
      const rotated = ((sum << s) | (sum >>> (32 - s))) >>> 0;
      a = d; d = c; c = b; b = (b + rotated) >>> 0;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, a0, true); ov.setUint32(4, b0, true);
  ov.setUint32(8, c0, true); ov.setUint32(12, d0, true);
  return out;
}
export const md5Hex = (input) => bytesToHex(md5Bytes(input));

export function normaliseHashAlgo(algo = 'SHA-256') {
  const a = String(algo).toUpperCase().replace(/[\s_]/g, '');
  const map = {
    MD5: 'MD5', SHA1: 'SHA-1', 'SHA-1': 'SHA-1',
    SHA256: 'SHA-256', 'SHA-256': 'SHA-256',
    SHA384: 'SHA-384', 'SHA-384': 'SHA-384',
    SHA512: 'SHA-512', 'SHA-512': 'SHA-512',
  };
  const found = map[a];
  if (!found) throw new Error(`Unsupported hash algorithm "${algo}". Use MD5, SHA-1, SHA-256, SHA-384 or SHA-512.`);
  return found;
}
export async function hashBytes(input, algo = 'SHA-256') {
  const name = normaliseHashAlgo(algo);
  const bytes = toBytes(input);
  if (name === 'MD5') return md5Hex(bytes);
  const digest = await subtle().digest(name, bytes);
  return bytesToHex(new Uint8Array(digest));
}
export const hashText = (text, algo = 'SHA-256') => hashBytes(textToBytes(text ?? ''), algo);
export async function hashAll(input) {
  const bytes = toBytes(input);
  const algos = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
  const entries = await Promise.all(algos.map(async (a) => [a, await hashBytes(bytes, a)]));
  return Object.fromEntries(entries);
}
export const normaliseHashString = (s) => String(s ?? '').trim().toLowerCase().replace(/[\s:_-]/g, '');
export function hashesMatch(a, b) {
  const x = normaliseHashString(a); const y = normaliseHashString(b);
  return Boolean(x) && x === y;
}

/* ================= 67. AES-GCM text encryptor / decryptor ================= */

// Payload format (documented in the UI):
//   LAZER1.<iterations>.<base64url salt 16B>.<base64url IV 12B>.<base64url ciphertext+tag>
// Key: PBKDF2-HMAC-SHA256(passphrase, salt, iterations) -> AES-256-GCM.
// A fresh random salt and IV are generated for every encryption, so encrypting
// the same text twice gives different payloads. The passphrase is never stored.
export const AES_DEFAULT_ITERATIONS = 310000;
async function deriveAesKey(passphrase, salt, iterations) {
  const material = await subtle().importKey('raw', textToBytes(passphrase), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function aesEncrypt(text, passphrase, { iterations = AES_DEFAULT_ITERATIONS } = {}) {
  if (!passphrase) throw new Error('Enter a passphrase first.');
  const iters = clamp(Math.floor(iterations) || AES_DEFAULT_ITERATIONS, 10000, 5000000);
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveAesKey(String(passphrase), salt, iters);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, key, textToBytes(text ?? ''));
  return ['LAZER1', iters, bytesToBase64(salt, true), bytesToBase64(iv, true),
    bytesToBase64(new Uint8Array(ct), true)].join('.');
}
export function parseAesPayload(payload) {
  const raw = String(payload ?? '').trim();
  if (raw.startsWith('{')) {
    let obj;
    try { obj = JSON.parse(raw); } catch { throw new Error('That looks like JSON but does not parse — paste the full LAZER1.… payload.'); }
    if (!obj.salt || !obj.iv || !(obj.ciphertext || obj.ct)) {
      throw new Error('JSON payload needs salt, iv and ciphertext fields (base64).');
    }
    return {
      iterations: Number(obj.iterations) || AES_DEFAULT_ITERATIONS,
      salt: base64ToBytes(obj.salt), iv: base64ToBytes(obj.iv),
      ciphertext: base64ToBytes(obj.ciphertext || obj.ct),
    };
  }
  const parts = raw.split('.');
  if (parts.length !== 5 || parts[0] !== 'LAZER1') {
    throw new Error('Unrecognised payload. Expected: LAZER1.<iterations>.<salt>.<iv>.<ciphertext> (base64url parts).');
  }
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 10000000) {
    throw new Error('Payload has an invalid PBKDF2 iteration count.');
  }
  let salt; let iv; let ciphertext;
  try {
    salt = base64ToBytes(parts[2]); iv = base64ToBytes(parts[3]); ciphertext = base64ToBytes(parts[4]);
  } catch { throw new Error('Payload parts are not valid base64url — check nothing was truncated when copying.'); }
  if (salt.length < 8 || iv.length !== 12 || ciphertext.length < 16) {
    throw new Error('Payload is truncated or corrupted (salt/IV/ciphertext lengths are wrong).');
  }
  return { iterations, salt, iv, ciphertext };
}
export async function aesDecrypt(payload, passphrase) {
  if (!passphrase) throw new Error('Enter the passphrase used to encrypt this payload.');
  const { iterations, salt, iv, ciphertext } = parseAesPayload(payload);
  const key = await deriveAesKey(String(passphrase), salt, iterations);
  try {
    const pt = await subtle().decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return td.decode(pt);
  } catch {
    throw new Error('Decryption failed — wrong passphrase, or the payload has been corrupted or tampered with. AES-GCM cannot tell you which.');
  }
}
export function passphraseHint(passphrase) {
  const p = String(passphrase ?? '');
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(p)).length;
  const bits = p ? passwordEntropy(p).bits : 0;
  let advice = 'Use a long passphrase you can remember — several random words beat a short complex string.';
  if (p.length >= 16 && classes >= 2) advice = 'Length is doing the heavy lifting here. Keep it unique to this payload.';
  else if (p.length && p.length < 10) advice = 'Very short — anyone with the payload can brute-force this offline. Add length.';
  return { length: p.length, classes, bits, strength: strengthLabel(bits), advice };
}

/* ================= 68. UUID / ULID / NanoID generator ================= */

function formatUuid(bytes) {
  const h = bytesToHex(bytes);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export function uuidV4(rng) {
  if (typeof rng !== 'function' && globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const b = randomBytes(16, rng);
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // variant 10xx
  return formatUuid(b);
}
// UUIDv7 (RFC 9562): 48-bit Unix millisecond timestamp, then version/variant
// and random bits — lexicographically sortable by creation time.
export function uuidV7(now = Date.now(), rng) {
  const ms = now instanceof Date ? now.getTime() : Number(now);
  if (!Number.isFinite(ms) || ms < 0) throw new Error('uuidV7 needs a valid timestamp.');
  const b = randomBytes(16, rng);
  let t = BigInt(Math.floor(ms));
  for (let i = 5; i >= 0; i -= 1) { b[i] = Number(t & 0xffn); t >>= 8n; }
  b[6] = (b[6] & 0x0f) | 0x70; // version 7
  b[8] = (b[8] & 0x3f) | 0x80; // variant 10xx
  return formatUuid(b);
}
export function uuidTimestamp(uuid) {
  const clean = String(uuid ?? '').replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/i.test(clean)) throw new Error('Not a UUID.');
  const version = parseInt(clean[12], 16);
  if (version !== 7) return { version, timestampMs: null };
  return { version, timestampMs: Number(BigInt(`0x${clean.slice(0, 12)}`)) };
}

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
let lastUlid = { time: -1, random: null };
function encodeUlid(time, random) {
  let t = BigInt(time);
  let timePart = '';
  for (let i = 0; i < 10; i += 1) { timePart = CROCKFORD[Number(t & 31n)] + timePart; t >>= 5n; }
  // 80 random bits as 16 Crockford characters (5 bits each).
  let bits = 0n;
  for (const byte of random) bits = (bits << 8n) | BigInt(byte);
  let randPart = '';
  for (let i = 0; i < 16; i += 1) { randPart = CROCKFORD[Number(bits & 31n)] + randPart; bits >>= 5n; }
  return timePart + randPart;
}
export function ulid(now = Date.now(), { monotonic = false, rng } = {}) {
  const ms = now instanceof Date ? now.getTime() : Math.floor(Number(now));
  if (!Number.isFinite(ms) || ms < 0 || ms > 0xffffffffffff) throw new Error('ULID timestamp out of range.');
  let random;
  if (monotonic && ms === lastUlid.time && lastUlid.random) {
    random = Uint8Array.from(lastUlid.random);
    let i = random.length - 1;
    while (i >= 0 && random[i] === 255) { random[i] = 0; i -= 1; }
    if (i < 0) throw new Error('ULID random overflow within the same millisecond.');
    random[i] += 1;
  } else {
    random = randomBytes(10, rng);
  }
  if (monotonic) lastUlid = { time: ms, random: Uint8Array.from(random) };
  return encodeUlid(ms, random);
}
export function ulidTimestamp(id) {
  const s = String(id ?? '').trim().toUpperCase();
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(s)) throw new Error('Not a ULID (26 Crockford base32 characters).');
  let t = 0n;
  for (const c of s.slice(0, 10)) t = (t << 5n) | BigInt(CROCKFORD.indexOf(c));
  return Number(t);
}

export const NANOID_ALPHABET = '_-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function nanoId(length = 21, alphabet = NANOID_ALPHABET, rng) {
  const len = clamp(Math.floor(length) || 21, 1, 512);
  const chars = [...new Set(String(alphabet || ''))];
  if (chars.length < 2) throw new Error('NanoID alphabet needs at least 2 distinct characters.');
  return Array.from({ length: len }, () => chars[randomInt(chars.length, rng)]).join('');
}
export function generateIds(type = 'uuid-v4', count = 10, opts = {}) {
  const n = clamp(Math.floor(count) || 1, 1, 1000);
  const kind = String(type).toLowerCase().replace(/_/g, '-');
  const out = [];
  for (let i = 0; i < n; i += 1) {
    let id;
    if (kind === 'uuid-v4' || kind === 'v4' || kind === 'uuid') id = uuidV4(opts.rng);
    else if (kind === 'uuid-v7' || kind === 'v7') id = uuidV7(opts.now ?? Date.now(), opts.rng);
    else if (kind === 'ulid') id = ulid(opts.now ?? Date.now(), { monotonic: Boolean(opts.monotonic), rng: opts.rng });
    else if (kind === 'nanoid' || kind === 'nano-id') id = nanoId(opts.length ?? 21, opts.alphabet || NANOID_ALPHABET, opts.rng);
    else throw new Error(`Unknown ID type "${type}". Use uuid-v4, uuid-v7, ulid or nanoid.`);
    out.push(opts.uppercase ? id.toUpperCase() : id);
  }
  return out;
}

/* ================= 69. HMAC signature generator ================= */

function hmacKeyBytes(secret, keyFormat) {
  if (keyFormat === 'hex') return hexToBytes(secret);
  if (keyFormat === 'base64') return base64ToBytes(secret);
  return textToBytes(secret ?? '');
}
export async function hmacBytes(message, secret, { algorithm = 'SHA-256', keyFormat = 'text' } = {}) {
  const name = normaliseHashAlgo(algorithm);
  if (name === 'MD5') throw new Error('HMAC-MD5 is not supported by WebCrypto — use SHA-1, SHA-256, SHA-384 or SHA-512.');
  const key = await subtle().importKey('raw', hmacKeyBytes(secret, keyFormat),
    { name: 'HMAC', hash: name }, false, ['sign']);
  const sig = await subtle().sign('HMAC', key, toBytes(message ?? ''));
  return new Uint8Array(sig);
}
export async function hmacSign(message, secret, opts = {}) {
  const bytes = await hmacBytes(message, secret, opts);
  const output = opts.output || 'hex';
  if (output === 'base64') return bytesToBase64(bytes);
  if (output === 'both') return { hex: bytesToHex(bytes), base64: bytesToBase64(bytes) };
  return bytesToHex(bytes);
}
export async function hmacVerify(message, secret, expected, opts = {}) {
  const exp = String(expected ?? '').trim();
  if (!exp) throw new Error('Paste the expected signature to verify against.');
  const bytes = await hmacBytes(message, secret, opts);
  let expectedBytes;
  const format = opts.expectedFormat || (/^[0-9a-f\s]+$/i.test(exp) && exp.replace(/\s/g, '').length % 2 === 0 ? 'hex' : 'base64');
  try {
    expectedBytes = format === 'hex' ? hexToBytes(exp) : base64ToBytes(exp);
  } catch {
    return { valid: false, reason: `Expected signature is not valid ${format}.` };
  }
  const valid = constantTimeEqual(bytes, expectedBytes);
  return {
    valid,
    reason: valid ? 'Signature matches (constant-time comparison).'
      : 'Signature does not match — check the message, secret, algorithm and key format.',
    computedHex: bytesToHex(bytes),
  };
}

/* ================= 70. TOTP / HOTP authenticator codes ================= */

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32Decode(input) {
  const clean = String(input ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  if (!clean) throw new Error('Enter a Base32 secret first.');
  if (/[^A-Z2-7]/.test(clean)) throw new Error('Secret contains characters outside the Base32 alphabet (A-Z, 2-7).');
  let bits = 0; let value = 0;
  const out = [];
  for (const c of clean) {
    value = (value << 5) | B32.indexOf(c);
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Uint8Array.from(out);
}
export function base32Encode(bytes) {
  const b = toBytes(bytes);
  let bits = 0; let value = 0; let out = '';
  for (const byte of b) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
export async function hotp(secretBytes, counter, { digits = 6, algorithm = 'SHA-1' } = {}) {
  const name = normaliseHashAlgo(algorithm);
  if (!['SHA-1', 'SHA-256', 'SHA-512'].includes(name)) {
    throw new Error('HOTP/TOTP algorithm must be SHA-1, SHA-256 or SHA-512.');
  }
  const d = clamp(Math.floor(digits) || 6, 4, 10);
  let c = typeof counter === 'bigint' ? counter : BigInt(Math.floor(Number(counter)));
  if (c < 0n) throw new Error('Counter cannot be negative.');
  const msg = new Uint8Array(8);
  for (let i = 7; i >= 0; i -= 1) { msg[i] = Number(c & 0xffn); c >>= 8n; }
  const key = await subtle().importKey('raw', toBytes(secretBytes),
    { name: 'HMAC', hash: name }, false, ['sign']);
  const sig = new Uint8Array(await subtle().sign('HMAC', key, msg));
  const offset = sig[sig.length - 1] & 0x0f;
  const binary = ((sig[offset] & 0x7f) << 24) | (sig[offset + 1] << 16)
    | (sig[offset + 2] << 8) | sig[offset + 3];
  return String(binary % (10 ** d)).padStart(d, '0');
}
// opts.timestamp is in SECONDS (RFC 6238 test vectors use seconds);
// opts.timestampMs is accepted as an alternative.
export async function totp(secretBase32, opts = {}) {
  const period = clamp(Math.floor(opts.period) || 30, 5, 600);
  const seconds = opts.timestampMs != null ? opts.timestampMs / 1000
    : (opts.timestamp != null ? Number(opts.timestamp) : Date.now() / 1000);
  const counter = Math.floor(seconds / period);
  const secret = typeof secretBase32 === 'string' ? base32Decode(secretBase32) : toBytes(secretBase32);
  const code = await hotp(secret, counter, opts);
  if (opts.withMeta) {
    const elapsed = seconds - counter * period;
    return {
      code, counter, period,
      secondsRemaining: Math.ceil(period - elapsed),
      nextCounter: counter + 1,
    };
  }
  return code;
}
export function parseOtpauth(uri) {
  const raw = String(uri ?? '').trim();
  let url;
  try { url = new URL(raw); } catch { throw new Error('Not a valid otpauth:// URI.'); }
  if (url.protocol !== 'otpauth:') throw new Error('URI must start with otpauth://');
  const type = url.hostname.toLowerCase();
  if (!['totp', 'hotp'].includes(type)) throw new Error(`Unsupported otpauth type "${type}" (expected totp or hotp).`);
  const label = decodeURIComponent(url.pathname.replace(/^\//, ''));
  const params = url.searchParams;
  const secret = (params.get('secret') || '').replace(/\s/g, '').toUpperCase();
  if (!secret) throw new Error('otpauth URI has no secret parameter.');
  base32Decode(secret); // validate eagerly with a clear error
  let issuer = params.get('issuer') || '';
  let account = label;
  if (label.includes(':')) {
    const [labelIssuer, ...rest] = label.split(':');
    if (!issuer) issuer = labelIssuer;
    account = rest.join(':');
  }
  const algoRaw = (params.get('algorithm') || 'SHA1').toUpperCase().replace('-', '');
  const algorithm = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' }[algoRaw];
  if (!algorithm) throw new Error(`Unsupported otpauth algorithm "${params.get('algorithm')}".`);
  return {
    type, label, account, issuer, secret, algorithm,
    digits: clamp(Math.floor(Number(params.get('digits'))) || 6, 4, 10),
    period: clamp(Math.floor(Number(params.get('period'))) || 30, 5, 600),
    counter: params.get('counter') != null ? Number(params.get('counter')) : null,
  };
}

/* ================= 71. URL tracker / UTM parameter stripper ================= */

// Exact parameter names removed (plus any utm_* / mtm_* / pk_* / hsa_* prefix).
// "ref" and "si"/"feature" are share-attribution parameters; use the keep-list
// if a site genuinely needs one of them.
export const TRACKER_PARAMS = [
  'fbclid', 'gclid', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'twclid', 'ttclid',
  'li_fat_id', 'yclid', 'rb_clickid', 's_cid', 'vero_id', 'wickedid',
  'mc_cid', 'mc_eid', '_hsenc', '_hsmi', 'hsctatracking', 'mkt_tok', 'ml_subscriber',
  'ml_subscriber_hash', 'igshid', 'igsh', 'ref', 'ref_src', 'ref_url', 'referrer',
  'si', 'feature', 'spm', 'scm', 'yclid', 'openstat', 'rb_clickid', 's_kwcid',
  'ef_id', 's_kwcid', 'gclsrc', 'gad_source', 'gad_medium', 'gad_campaign',
  'pk_campaign', 'pk_kwd', 'piwik_campaign', 'piwik_kwd', 'matomo_campaign',
  'matomo_kwd', '_ga', '_gl', '_gac', 'ga_source', 'ga_medium', 'ga_campaign',
  'trk', 'trkCampaign', 'trkInfo', 'sc_campaign', 'sc_channel', 'sc_content',
  'sc_medium', 'sc_outcome', 'sc_geo', 'sc_country', 'hsa_acc', 'hsa_cam',
  'hsa_grp', 'hsa_ad', 'hsa_src', 'hsa_tgt', 'hsa_kw', 'hsa_mt', 'hsa_net',
  'hsa_ver', 'vero_conv', 'oly_anon_id', 'oly_enc_id', '__s', 'cmpid', 'icid',
  'ncid', 'sr_share', 'mbid', 'soc_src', 'soc_trk', 'at_medium', 'at_campaign',
  'at_custom1', 'at_custom2', 'at_custom3', 'at_custom4', 'at_recipient_id',
];
const TRACKER_SET = new Set(TRACKER_PARAMS.map((p) => p.toLowerCase()));
const TRACKER_PREFIXES = ['utm_', 'mtm_', 'pk_', 'hsa_', 'at_', 'sc_', 'gad_', 'ga_'];
export function isTrackerParam(name) {
  const n = String(name).toLowerCase();
  return TRACKER_SET.has(n) || TRACKER_PREFIXES.some((p) => n.startsWith(p));
}
export function stripTrackers(input, opts = {}) {
  const original = String(input ?? '').trim();
  const keep = new Set((opts.keep || []).map((k) => String(k).trim().toLowerCase()).filter(Boolean));
  if (!original) return { original, cleaned: '', url: '', removed: [], removedCount: 0, valid: false, error: 'Empty line.' };
  let url;
  let wasRelative = false;
  try { url = new URL(original); } catch {
    try { url = new URL(original, 'https://relative.invalid/'); wasRelative = true; }
    catch { return { original, cleaned: original, url: original, removed: [], removedCount: 0, valid: false, error: 'Not a parseable URL — left unchanged.' }; }
    // A bare word with no path/query structure is not really a URL.
    if (!/[/?#.]/.test(original)) {
      return { original, cleaned: original, url: original, removed: [], removedCount: 0, valid: false, error: 'Not a parseable URL — left unchanged.' };
    }
  }
  const removed = [];
  const names = [...new Set([...url.searchParams.keys()])];
  for (const name of names) {
    const lower = name.toLowerCase();
    const drop = !keep.has(lower) && (opts.stripAll || isTrackerParam(name));
    if (drop) { removed.push(name); url.searchParams.delete(name); }
  }
  if (opts.preserveHash === false && url.hash) url.hash = '';
  let cleaned = url.toString();
  if (wasRelative) cleaned = cleaned.replace(/^https:\/\/relative\.invalid/, '');
  return { original, cleaned, url: cleaned, removed, removedCount: removed.length, valid: true, error: null };
}
export function stripTrackersBulk(text, opts = {}) {
  const lines = String(text ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const results = lines.map((l) => stripTrackers(l, opts));
  return {
    results,
    cleanedText: results.map((r) => r.cleaned).join('\n'),
    totalRemoved: results.reduce((a, r) => a + r.removedCount, 0),
    invalid: results.filter((r) => !r.valid).length,
  };
}

/* ================= 72. Browser privacy / fingerprint exposure ================= */

// cyrb53-style hash of a string, as 13-14 hex chars. Used to fingerprint the
// canvas rendering without showing the (long) data URL itself.
export function canvasHashString(str) {
  const s = String(str ?? '');
  let h1 = 0xdeadbeef; let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}
function canvasFingerprint(doc) {
  try {
    if (!doc?.createElement) return null;
    const canvas = doc.createElement('canvas');
    canvas.width = 280; canvas.height = 60;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.textBaseline = 'top';
    ctx.font = '16px Arial';
    ctx.fillStyle = '#f60'; ctx.fillRect(10, 10, 120, 30);
    ctx.fillStyle = '#069'; ctx.fillText('vorhand fingerprint ☃ 123', 12, 14);
    ctx.fillStyle = 'rgba(102,204,0,0.7)'; ctx.fillText('vorhand fingerprint ☃ 123', 14, 16);
    ctx.beginPath(); ctx.arc(240, 30, 18, 0, Math.PI * 2); ctx.stroke();
    return canvasHashString(canvas.toDataURL());
  } catch { return null; }
}
function webglInfo(win) {
  try {
    const doc = win?.document;
    if (!doc?.createElement) return null;
    const canvas = doc.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return 'WebGL unavailable';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return `${vendor} — ${renderer}`;
  } catch { return null; }
}
// Collects only what any website could read locally in your browser. No
// network request, no IP lookup, and WebRTC is checked for presence only —
// no ICE candidates (which could reveal local IPs) are gathered.
// env is injectable for tests: {navigator, window, screen, document}.
export async function collectPrivacyInfo(env = {}) {
  const nav = env.navigator ?? globalThis.navigator ?? {};
  const win = env.window ?? globalThis.window ?? globalThis;
  const scr = env.screen ?? win.screen ?? {};
  const doc = env.document ?? win.document ?? globalThis.document;
  const rows = [];
  const add = (key, label, value, exposure) => rows.push({
    key, label,
    value: value == null || value === '' ? 'Not exposed / unavailable' : String(value),
    exposure,
  });
  add('userAgent', 'User agent', nav.userAgent, 'Browser, version and OS family — the single most identifying string sites get for free.');
  add('platform', 'Platform', nav.userAgentData?.platform || nav.platform, 'Operating system / device class.');
  add('languages', 'Languages', (nav.languages || [nav.language]).filter(Boolean).join(', '), 'Your preferred languages, in order — narrows down region and identity.');
  let timezone = null;
  try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* ignore */ }
  add('timezone', 'Timezone', env.timezone ?? timezone, 'Rough geographic region, even behind a VPN.');
  add('timezoneOffset', 'Timezone offset', `UTC${new Date().getTimezoneOffset() <= 0 ? '+' : '-'}${Math.abs(new Date().getTimezoneOffset() / 60)}h`, 'Confirms the timezone above.');
  add('screen', 'Screen size', scr.width ? `${scr.width}×${scr.height}` : null, 'Exact display resolution — quite distinctive combined with other rows.');
  add('availScreen', 'Available screen', scr.availWidth ? `${scr.availWidth}×${scr.availHeight}` : null, 'Screen minus OS bars/docks; hints at OS and setup.');
  add('viewport', 'Viewport (window) size', win.innerWidth ? `${win.innerWidth}×${win.innerHeight}` : null, 'Window size right now; changes as you resize, so weaker alone.');
  add('dpr', 'Device pixel ratio', win.devicePixelRatio, 'Display scaling / retina class.');
  add('colourDepth', 'Colour depth', scr.colorDepth ? `${scr.colorDepth}-bit` : null, 'Display colour capability.');
  let gamut = null;
  try {
    if (win.matchMedia) {
      gamut = ['rec2020', 'p3', 'srgb'].find((g) => win.matchMedia(`(color-gamut: ${g})`).matches) || null;
    }
  } catch { /* ignore */ }
  add('gamut', 'Colour gamut', gamut, 'Whether your display is wide-gamut (P3/Rec2020) — a hardware hint.');
  add('touch', 'Touch points', nav.maxTouchPoints ?? 0, 'Touchscreen presence and how many simultaneous touches.');
  add('cores', 'CPU threads (hardwareConcurrency)', nav.hardwareConcurrency, 'Logical CPU core count — a hardware fingerprint ingredient.');
  add('memory', 'Device memory (approx.)', nav.deviceMemory ? `~${nav.deviceMemory} GB (bucketed by the browser)` : null, 'Rough RAM bucket, where the browser exposes it (Chromium only).');
  add('webgl', 'WebGL vendor / renderer', env.webgl ?? webglInfo(win), 'Your GPU model — one of the most identifying signals here.');
  const canvasHash = env.canvasHash ?? (env.canvasDataUrl ? canvasHashString(env.canvasDataUrl) : canvasFingerprint(doc));
  add('canvas', 'Canvas fingerprint hash', canvasHash, 'A hash of how your device renders text/shapes. Same device+browser usually gives the same hash, so sites can recognise you without cookies.');
  add('cookies', 'Cookies enabled', nav.cookieEnabled == null ? null : (nav.cookieEnabled ? 'Yes' : 'No'), 'Whether sites can store cookies at all.');
  add('dnt', 'Do Not Track', nav.doNotTrack == null ? 'Not sent' : String(nav.doNotTrack), 'Your DNT preference — sites may legally ignore it, and the value itself is a signal.');
  add('plugins', 'Plugins visible', nav.plugins ? nav.plugins.length : null, 'Plugin/PDF-viewer list length (modern browsers report a small fixed set).');
  add('online', 'Online', nav.onLine == null ? null : (nav.onLine ? 'Yes' : 'No'), 'Current connectivity state.');
  add('webrtc', 'WebRTC present', typeof (win.RTCPeerConnection || globalThis.RTCPeerConnection) === 'function' ? 'Yes (presence only — no ICE/IP gathering done here)' : 'No', 'WebRTC can, on some setups, reveal local network addresses to sites that ask it to. This check does not do that.');
  let storage = null;
  try {
    if (nav.storage?.estimate) {
      const est = await nav.storage.estimate();
      const persisted = nav.storage.persisted ? await nav.storage.persisted() : null;
      storage = `quota ~${Math.round((est.quota || 0) / 1048576)} MB, used ~${Math.round((est.usage || 0) / 1024)} KB`
        + (persisted == null ? '' : `, persisted: ${persisted ? 'yes' : 'no'}`);
    }
  } catch { /* ignore */ }
  add('storage', 'Storage estimate', storage, 'Storage quota size hints at device class and free space.');
  let battery = null;
  try {
    if (nav.getBattery) {
      const b = await nav.getBattery();
      battery = `${Math.round(b.level * 100)}%${b.charging ? ', charging' : ''}`;
    }
  } catch { /* ignore */ }
  add('battery', 'Battery (if exposed)', battery, 'Charge level where exposed — historically abused for tracking; most browsers now restrict it.');
  return { rows, collectedAt: new Date().toISOString(), report: summarisePrivacy(rows) };
}
export function summarisePrivacy(rowsOrInfo) {
  const rows = Array.isArray(rowsOrInfo) ? rowsOrInfo : (rowsOrInfo?.rows || []);
  const lines = ['Browser privacy / fingerprint exposure — collected locally, nothing sent anywhere.', ''];
  for (const r of rows) lines.push(`${r.label}: ${r.value}`, `  What sites learn: ${r.exposure}`);
  lines.push('', 'Individually these look harmless; combined they can form a fingerprint that '
    + 'recognises this browser across sites even with cookies cleared. A mainstream browser '
    + 'with default settings, or a privacy-focused browser that randomises/blocks these '
    + 'signals, blends in far better than a heavily customised setup.');
  return lines.join('\n');
}

/* ================= 73. Caesar / ROT13 / Vigenère ================= */

function shiftChar(ch, shift) {
  const code = ch.charCodeAt(0);
  if (code >= 65 && code <= 90) return String.fromCharCode(((code - 65 + shift) % 26 + 26) % 26 + 65);
  if (code >= 97 && code <= 122) return String.fromCharCode(((code - 97 + shift) % 26 + 26) % 26 + 97);
  return ch;
}
export function caesar(text, shift = 3, decode = false) {
  const s = ((Math.floor(Number(shift)) || 0) % 26 + 26) % 26;
  const applied = decode ? -s : s;
  return [...String(text ?? '')].map((ch) => shiftChar(ch, applied)).join('');
}
export const rot13 = (text) => caesar(text, 13);
export function vigenere(text, key, decode = false) {
  const k = String(key ?? '').toUpperCase().replace(/[^A-Z]/g, '');
  if (!k) throw new Error('Enter a Vigenère key (letters only).');
  let ki = 0;
  return [...String(text ?? '')].map((ch) => {
    if (!/[A-Za-z]/.test(ch)) return ch;
    const shift = k.charCodeAt(ki % k.length) - 65;
    ki += 1;
    return shiftChar(ch, decode ? -shift : shift);
  }).join('');
}
// English letter frequencies (percent), a-z.
const EN_FREQ = [8.17, 1.49, 2.78, 4.25, 12.7, 2.23, 2.02, 6.09, 6.97, 0.15, 0.77, 4.03, 2.41,
  6.75, 7.51, 1.93, 0.1, 5.99, 6.33, 9.06, 2.76, 0.98, 2.36, 0.15, 1.97, 0.07];
export function chiSquaredEnglish(text) {
  const counts = new Array(26).fill(0);
  let total = 0;
  for (const ch of String(text ?? '').toUpperCase()) {
    const i = ch.charCodeAt(0) - 65;
    if (i >= 0 && i < 26) { counts[i] += 1; total += 1; }
  }
  if (!total) return Infinity;
  let score = 0;
  for (let i = 0; i < 26; i += 1) {
    const expected = (EN_FREQ[i] / 100) * total;
    score += ((counts[i] - expected) ** 2) / expected;
  }
  return score;
}
// Tries every encryption shift 1-25 (plus 0), decodes, and ranks by how
// English-like the result is. Best candidate first.
export function bruteCaesar(text) {
  const src = String(text ?? '');
  if (!/[A-Za-z]/.test(src)) throw new Error('Paste some Caesar-encrypted text (letters) to brute-force.');
  return Array.from({ length: 26 }, (_, shift) => {
    const plaintext = caesar(src, shift, true);
    return { shift, score: Math.round(chiSquaredEnglish(plaintext) * 100) / 100, plaintext, text: plaintext };
  }).sort((a, b) => a.score - b.score);
}

/* ================= 74. bcrypt / Argon2 hash-format inspector ================= */

const BCRYPT_B64 = './ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function b64DecodedLength(s) {
  try { return base64ToBytes(s).length; } catch { return null; }
}
// Identifies and explains a password-hash string. It never attempts to crack
// anything — it only parses the format and its cost parameters.
export function inspectHash(input) {
  const str = String(input ?? '').trim();
  if (!str) throw new Error('Paste a hash string to inspect.');
  const base = { input: str, valid: true, type: 'Unknown', params: {}, details: [], warnings: [] };

  let m = str.match(/^\$(2[aby])\$(\d{2})\$([./A-Za-z0-9]{22})([./A-Za-z0-9]{31})$/);
  if (m) {
    const [, variant, costStr, salt, hash] = m;
    const cost = Number(costStr);
    const result = {
      ...base, type: 'bcrypt', variant: `$${variant}$`,
      params: { variant, cost, rounds: 2 ** cost, salt, hash, saltChars: 22, hashChars: 31 },
      details: [
        `Variant $${variant}$ (${variant === '2y' ? 'PHP/crypt_blowfish fixed variant' : variant === '2b' ? 'current OpenBSD variant' : 'original variant'}).`,
        `Cost factor ${cost} = 2^${cost} = ${(2 ** cost).toLocaleString('en-GB')} key-expansion rounds. Each +1 doubles the work.`,
        'Salt: 22 chars of bcrypt base64 (alphabet ./A-Za-z0-9) = 16 bytes. Hash: 31 chars = 23 bytes.',
        'bcrypt truncates passwords at 72 bytes — anything beyond that is ignored.',
      ],
    };
    if (cost < 10) result.warnings.push(`Cost ${cost} is low by modern standards (10-12+ is typical in 2026); consider rehashing at next login.`);
    if (variant === '2a') result.warnings.push('$2a$ is the older variant; $2b$/$2y$ are preferred for new hashes.');
    return result;
  }
  if (/^\$2[aby]\$/.test(str)) {
    return { ...base, type: 'bcrypt (malformed)', valid: false,
      details: ['Starts like bcrypt but does not match $2a/$2b/$2y$<2-digit cost>$<22-char salt><31-char hash>. Check for truncation or line-wrap damage.'] };
  }

  m = str.match(/^\$argon2(id|i|d)\$(?:v=(\d+)\$)?m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+={0,2})\$([A-Za-z0-9+/]+={0,2})$/);
  if (m) {
    const [, flavour, version, mem, time, par, salt, hash] = m;
    const memKiB = Number(mem);
    const result = {
      ...base, type: `Argon2${flavour}`,
      params: {
        flavour, version: version ? Number(version) : null,
        memoryKiB: memKiB, memoryMiB: Math.round((memKiB / 1024) * 100) / 100,
        iterations: Number(time), parallelism: Number(par),
        salt, hash, saltBytes: b64DecodedLength(salt), hashBytes: b64DecodedLength(hash),
      },
      details: [
        `Argon2${flavour}${flavour === 'id' ? ' — the recommended hybrid (side-channel + GPU resistant)' : flavour === 'i' ? ' — side-channel resistant, weaker vs GPUs' : ' — GPU resistant, weaker vs side channels'}.`,
        version ? `Version v=${version} (0x${Number(version).toString(16)}).` : 'No version field (pre-1.3 style encoding).',
        `Memory m=${memKiB} KiB (~${(memKiB / 1024).toFixed(1)} MiB), iterations t=${time}, parallelism p=${par} lane(s).`,
        `Salt decodes to ${b64DecodedLength(salt)} bytes; hash output decodes to ${b64DecodedLength(hash)} bytes (base64 without padding is standard here).`,
      ],
    };
    if (flavour !== 'id') result.warnings.push('Argon2id is the recommended variant for password storage.');
    if (memKiB < 19456) result.warnings.push('Memory below ~19 MiB is under current OWASP minimum guidance for Argon2id (m=19456 KiB, t=2, p=1).');
    return result;
  }
  if (/^\$argon2/.test(str)) {
    return { ...base, type: 'Argon2 (malformed)', valid: false,
      details: ['Starts like Argon2 but does not match $argon2id$v=19$m=<KiB>,t=<n>,p=<n>$<salt b64>$<hash b64>.'] };
  }

  m = str.match(/^\$pbkdf2(?:-(sha1|sha256|sha512))?\$(\d+)\$([^$]+)\$([^$]+)$/i)
    || str.match(/^pbkdf2_(sha1|sha256|sha512)\$(\d+)\$([^$]+)\$([^$]+)$/i);
  if (m) {
    const iterations = Number(m[2]);
    const result = {
      ...base, type: 'PBKDF2',
      params: { hash: (m[1] || 'sha1').toUpperCase().replace('SHA', 'SHA-'), iterations, salt: m[3], hashValue: m[4] },
      details: [
        `PBKDF2-HMAC-${(m[1] || 'sha1').toUpperCase()} with ${iterations.toLocaleString('en-GB')} iterations.`,
        'PBKDF2 is not memory-hard; Argon2id or bcrypt are preferred for new password storage.',
      ],
    };
    if (iterations < 600000) result.warnings.push('Under OWASP guidance (600k iterations for PBKDF2-HMAC-SHA256).');
    return result;
  }

  m = str.match(/^\$scrypt\$(?:ln=(\d+),r=(\d+),p=(\d+)|(\d+)\$(\d+)\$(\d+))\$([^$]+)\$([^$]+)$/);
  if (m) {
    const ln = Number(m[1] || m[4]); const r = Number(m[2] || m[5]); const p = Number(m[3] || m[6]);
    return {
      ...base, type: 'scrypt',
      params: { ln, N: 2 ** ln, r, p, salt: m[7], hash: m[8] },
      details: [
        `scrypt with N=2^${ln}=${(2 ** ln).toLocaleString('en-GB')}, block size r=${r}, parallelisation p=${p}.`,
        `Rough memory use ≈ 128 × N × r ≈ ${Math.round((128 * (2 ** ln) * r) / 1048576)} MiB.`,
      ],
    };
  }

  m = str.match(/^\$([156])\$([^$]+)\$([./A-Za-z0-9]+)$/);
  if (m) {
    const names = { 1: 'MD5-crypt ($1$)', 5: 'SHA-256-crypt ($5$)', 6: 'SHA-512-crypt ($6$)' };
    return {
      ...base, type: names[m[1]],
      params: { salt: m[2], hash: m[3] },
      details: [`Unix crypt format: ${names[m[1]]}, salt "${m[2]}".`,
        m[1] === '1' ? 'MD5-crypt is fast and obsolete for passwords.' : 'Still seen in /etc/shadow; Argon2id/bcrypt preferred for applications.'],
      warnings: m[1] === '1' ? ['Obsolete — migrate at next login.'] : [],
    };
  }

  if (/^[0-9a-f]+$/i.test(str) && str.length % 2 === 0) {
    const byLen = {
      32: ['MD5 (or MD4/NTLM)', '128-bit. Far too fast for passwords; fine only as a checksum.'],
      40: ['SHA-1', '160-bit. Broken for signatures; too fast for passwords.'],
      56: ['SHA-224', '224-bit SHA-2 variant.'],
      64: ['SHA-256', '256-bit SHA-2. A checksum/digest, not a password hash on its own.'],
      96: ['SHA-384', '384-bit SHA-2 variant.'],
      128: ['SHA-512', '512-bit SHA-2. Still far too fast alone for password storage.'],
    };
    const found = byLen[str.length];
    if (found) {
      return {
        ...base, type: `${found[0]} hex digest`,
        params: { hexLength: str.length, bits: str.length * 4 },
        details: [found[1], 'A bare hex digest has no salt and no cost factor — if this is a stored password, it is unsafe.'],
        warnings: ['Unsalted fast digest: unsuitable for password storage.'],
      };
    }
    return { ...base, type: 'Hex string', valid: false,
      details: [`${str.length} hex characters (${str.length * 4} bits) — does not match a common digest length (32/40/56/64/96/128).`] };
  }

  return {
    ...base, valid: false,
    details: ['Not recognised as bcrypt, Argon2, PBKDF2, scrypt, Unix crypt, or a bare MD5/SHA hex digest. '
      + 'Check for surrounding quotes, whitespace, or a truncated copy.'],
  };
}

/* ---------------- UI helpers (same patterns as Categories B/C/D) ---------------- */

let mountSeq = 0;
const q = (root, s) => root.querySelector(s);
const qa = (root, s) => [...root.querySelectorAll(s)];
const fieldVal = (root, k) => q(root, `[data-field="${k}"]`)?.value ?? '';
const fieldNum = (root, k, fb = 0) => { const n = Number(fieldVal(root, k)); return Number.isFinite(n) ? n : fb; };
const fieldChecked = (root, k) => Boolean(q(root, `[data-field="${k}"]`)?.checked);
const intro = (text) => `<p class="muted small" style="margin:0 0 .75rem">${esc(text)}</p>`;
function field(uid, key, label, inner) {
  return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>${inner}</div>`;
}
const textIn = (uid, key, label, value = '', extra = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${esc(value)}" ${extra}>`);
// Secret fields: never autocomplete, never autocapitalise, never spellcheck.
const secretIn = (uid, key, label, value = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="password" value="${esc(value)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">`);
const numIn = (uid, key, label, value, extra = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`);
function selectIn(uid, key, label, options, value) {
  const opts = options.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return field(uid, key, label, `<select id="${uid}-${key}" class="select" data-field="${key}">${opts}</select>`);
}
const checkIn = (key, label, checked = false) =>
  `<label class="check"><input type="checkbox" data-field="${key}"${checked ? ' checked' : ''}> ${esc(label)}</label>`;
const areaIn = (uid, key, label, value = '', rows = 8) => field(uid, key, label,
  `<textarea id="${uid}-${key}" class="textarea" data-field="${key}" rows="${rows}" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(value)}</textarea>`);
const outputBox = (uid, label = 'Output', rows = 10, filename = '') => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output${filename ? ` data-filename="${esc(filename)}"` : ''} rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const statsBox = () => '<div class="stats" data-stats style="margin:.75rem 0"></div>';
const previewBox = (label = 'Preview') => `<div class="field"><label>${esc(label)}</label>`
  + '<div data-preview style="border:1px solid var(--border,#2a3a32);border-radius:14px;padding:1rem;overflow:auto"></div></div>';
function setStats(root, items) {
  const box = q(root, '[data-stats]'); if (!box) return;
  box.innerHTML = items.map(([l, v]) => `<div class="stat"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join('');
}
function setOutput(root, text) {
  const out = q(root, '[data-output]'); if (out) out.value = String(text ?? '');
}
function setPreview(root, html) {
  const box = q(root, '[data-preview]'); if (box) box.innerHTML = html;
}
const btnRow = (buttons) => `<div class="row" style="display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0">${buttons}</div>`;
const btn = (action, label, primary = false) =>
  `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" data-action="${action}">${esc(label)}</button>`;
const tableHtml = (heads, rows) => '<div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:.9rem">'
  + `<thead><tr>${heads.map((h) => `<th style="text-align:left;padding:.4rem;border-bottom:1px solid var(--border,#2a3a32)">${esc(h)}</th>`).join('')}</tr></thead>`
  + `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td style="padding:.4rem;border-bottom:1px solid var(--border,#2a3a32);word-break:break-all">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const grid2 = (left, right) => `<div class="tool-grid" style="align-items:start"><section>${left}</section><section>${right}</section></div>`;

// Generic live tool: build HTML, compute(root) -> {output, stats, preview, status} or string.
// Returns a cleanup function; cleanup.update re-runs compute (for buttons).
function liveTool(root, helpers, html, compute, { emptyStatus = 'Type or paste input to see the result.' } = {}) {
  root.innerHTML = html;
  const update = () => {
    try {
      const result = compute(root);
      if (result && typeof result.then === 'function') {
        result.then((r) => { if (r) apply(r); }).catch((e) => fail(e));
        return;
      }
      if (typeof result === 'string') {
        setOutput(root, result);
        if (result) helpers.setStatus('Done — result updates as you type.', 'ok');
      } else if (result) apply(result);
    } catch (e) { fail(e); }
  };
  const apply = (result) => {
    setOutput(root, result.output ?? '');
    if (result.stats) setStats(root, result.stats);
    if (result.preview != null) setPreview(root, result.preview);
    helpers.setStatus(result.status || 'Done — result updates as you type.', 'ok');
  };
  const fail = (e) => {
    setOutput(root, '');
    setPreview(root, '');
    helpers.setStatus(e.message, 'error');
  };
  const bound = [];
  qa(root, 'input, select, textarea').forEach((el) => {
    if (el.hasAttribute('data-output') || el.type === 'file') return;
    el.addEventListener('input', update);
    el.addEventListener('change', update);
    bound.push(el);
  });
  update();
  if (!q(root, '[data-output]')?.value) helpers.setStatus(emptyStatus);
  const cleanup = () => bound.forEach((el) => {
    el.removeEventListener('input', update);
    el.removeEventListener('change', update);
  });
  cleanup.update = update;
  return cleanup;
}
function wireButtons(root, handlers) {
  qa(root, '[data-action]').forEach((el) => {
    const fn = handlers[el.dataset.action];
    if (fn) el.addEventListener('click', () => fn(el));
  });
}
const clearFields = (root) => qa(root, '[data-field]').forEach((el) => {
  if (el.type === 'checkbox') return;
  el.value = '';
});

/* --- mounters --- */

function mountPassword(root, helpers, uid) {
  const history = []; // session-only, in memory, never stored
  const cleanup = liveTool(root, helpers,
    intro('Cryptographically random passwords and passphrases, generated on this device with crypto.getRandomValues and unbiased sampling. Nothing is stored or sent anywhere; the history below lives only in this page session.')
    + selectIn(uid, 'mode', 'Mode', [['password', 'Password (characters)'], ['passphrase', 'Passphrase (words)']], 'password')
    + grid2(
      numIn(uid, 'length', 'Password length', 20, 'min="4" max="256"')
      + numIn(uid, 'count', 'How many', 5, 'min="1" max="50"')
      + `<div>${checkIn('lower', 'a-z', true)} ${checkIn('upper', 'A-Z', true)} `
      + `${checkIn('digits', '0-9', true)} ${checkIn('symbols', 'Symbols', true)} `
      + `${checkIn('excludeAmbiguous', 'Exclude ambiguous (0 O o 1 l I)')}</div>`,
      numIn(uid, 'words', 'Passphrase words', 5, 'min="2" max="20"')
      + textIn(uid, 'separator', 'Word separator', '-')
      + `<div>${checkIn('capitalise', 'Capitalise words')} ${checkIn('addNumber', 'Add a number', true)} `
      + `${checkIn('addSymbol', 'Add a symbol')}</div>`)
    + btnRow(btn('regen', 'Regenerate', true) + btn('copyFirst', 'Copy first') + btn('clearHistory', 'Clear history'))
    + outputBox(uid, 'Generated', 8, 'passwords.txt') + statsBox() + previewBox('Strength, crack-time estimates & session history'),
    () => {
      const mode = fieldVal(root, 'mode');
      const count = clamp(fieldNum(root, 'count', 5), 1, 50);
      const opts = mode === 'passphrase'
        ? { mode, words: fieldNum(root, 'words', 5), separator: fieldVal(root, 'separator'),
            capitalise: fieldChecked(root, 'capitalise'), addNumber: fieldChecked(root, 'addNumber'),
            addSymbol: fieldChecked(root, 'addSymbol') }
        : { length: fieldNum(root, 'length', 20), lower: fieldChecked(root, 'lower'),
            upper: fieldChecked(root, 'upper'), digits: fieldChecked(root, 'digits'),
            symbols: fieldChecked(root, 'symbols'), excludeAmbiguous: fieldChecked(root, 'excludeAmbiguous') };
      const items = Array.from({ length: count }, () =>
        (mode === 'passphrase' ? generatePassphrase(opts) : generatePassword(opts)));
      root._catEItems = items;
      const e = passwordEntropy(opts);
      const historyHtml = history.length
        ? `<h4 style="margin:.8rem 0 .4rem">Session history (memory only — gone when you leave)</h4>`
          + history.map((h, i) => `<div style="display:flex;gap:.5rem;align-items:center;margin:.25rem 0">`
            + `<code style="flex:1;word-break:break-all">${esc(h)}</code>`
            + `<button type="button" class="btn btn-ghost" data-history-copy="${i}">Copy</button></div>`).join('')
        : '<p class="muted small">Copied items appear here for this session only.</p>';
      return {
        output: items.join('\n'),
        stats: [['Entropy', `${e.bits} bits`], ['Strength', e.strength],
          [mode === 'passphrase' ? 'Wordlist size' : 'Pool size', String(e.poolSize)],
          ['Generated', String(count)]],
        preview: `<p style="margin:0 0 .5rem"><strong>${esc(e.strength)}</strong> — about ${e.bits} bits of entropy. `
          + 'Average crack times below are <em>estimates</em> at the stated guess rates; real rates depend heavily on how the password is hashed and the attacker hardware.</p>'
          + tableHtml(['Scenario (assumed rate)', 'Average time to crack'],
            e.crackTimes.map((c) => [c.label, c.display]))
          + historyHtml,
        status: 'Generated locally with crypto.getRandomValues.',
      };
    });
  const wireHistory = () => qa(root, '[data-history-copy]').forEach((el) => {
    el.addEventListener('click', () => helpers.copy(history[Number(el.dataset.historyCopy)]));
  });
  const origUpdate = cleanup.update;
  cleanup.update = () => { origUpdate(); wireHistory(); };
  wireHistory();
  wireButtons(root, {
    regen: () => cleanup.update(),
    copyFirst: () => {
      const first = (root._catEItems || [])[0];
      if (!first) { helpers.setStatus('Nothing to copy yet.', 'error'); return; }
      helpers.copy(first);
      if (!history.includes(first)) history.unshift(first);
      if (history.length > 20) history.pop();
      cleanup.update();
    },
    clearHistory: () => { history.length = 0; cleanup.update(); helpers.setStatus('Session history cleared.', 'ok'); },
  });
  return cleanup;
}

function mountHash(root, helpers, uid) {
  let fileBytes = null;
  let fileName = '';
  const cleanup = liveTool(root, helpers,
    intro('MD5 (pure JS), SHA-1, SHA-256, SHA-384 and SHA-512 checksums for text or a file — computed locally. MD5/SHA-1 are fine as checksums, not for passwords or signatures.')
    + grid2(
      areaIn(uid, 'input', 'Text to hash', 'abc', 5)
      + field(uid, 'file', '…or hash a file (read in chunks, up to 256 MB)',
        `<input id="${uid}-file" class="input" data-field="file" type="file" accept="*/*">`)
      + btnRow(btn('clearFile', 'Forget file')),
      outputBox(uid, 'Digests (hex)', 10, 'hashes.txt') + statsBox())
    + grid2(
      textIn(uid, 'compareA', 'Compare: hash A', '', 'autocomplete="off" spellcheck="false"'),
      textIn(uid, 'compareB', 'Compare: hash B', '', 'autocomplete="off" spellcheck="false"'))
    + previewBox('Comparison'),
    async () => {
      const bytes = fileBytes ?? textToBytes(fieldVal(root, 'input'));
      const all = await hashAll(bytes);
      const a = fieldVal(root, 'compareA'); const b = fieldVal(root, 'compareB');
      let preview = '<p class="muted small">Paste two hashes above to compare them (case and spacing are ignored). '
        + 'Tip: paste a digest from here into A and the expected checksum into B.</p>';
      if (a && b) {
        const match = hashesMatch(a, b);
        preview = `<p style="margin:0"><strong>${match ? '✓ Match' : '✗ No match'}</strong> — `
          + `${match ? 'the two hashes are identical after normalising case/spacing.' : 'the hashes differ; the file/text is not identical, or the wrong algorithm was used.'}</p>`;
      }
      return {
        output: Object.entries(all).map(([k, v]) => `${k.padEnd(8)} ${v}`).join('\n'),
        stats: [['Source', fileBytes ? fileName : 'text'], ['Bytes hashed', String(bytes.length)],
          ['SHA-256 bits', '256']],
        preview,
        status: fileBytes ? `Hashed ${fileName} locally.` : 'Hashed locally.',
      };
    });
  const fileInput = q(root, '[data-field="file"]');
  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > 256 * 1024 * 1024) {
      helpers.setStatus(`"${file.name}" is ${(file.size / 1048576).toFixed(0)} MB — over the 256 MB local limit. Split it or use a desktop tool (e.g. sha256sum).`, 'error');
      return;
    }
    const startedAt = Date.now();
    const job = helpers.progress?.(`Hashing ${file.name}`);
    try {
      // Read in chunks with progress, concatenating into one buffer for the
      // digest functions (WebCrypto digest is one-shot, MD5 here likewise).
      const chunks = [];
      let read = 0;
      if (file.stream) {
        const reader = file.stream().getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value); read += value.length;
          job?.update(read / file.size, file.name);
          helpers.setStatus(`Reading ${file.name}: ${Math.round((read / file.size) * 100)}%…`);
        }
      } else {
        chunks.push(new Uint8Array(await file.arrayBuffer()));
      }
      const total = chunks.reduce((n, c) => n + c.length, 0);
      fileBytes = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) { fileBytes.set(c, off); off += c.length; }
      fileName = file.name;
      job?.setIndeterminate('computing digests…');
      cleanup.update();
      job?.done('Hashes ready.');
      helpers.notifyJobDone?.('🔐 Hashes ready', `${file.name} hashed on this device.`, startedAt);
    } catch (e) { job?.fail(e.message); helpers.setStatus(`Could not read file: ${e.message}`, 'error'); }
  });
  wireButtons(root, {
    clearFile: () => { fileBytes = null; fileName = ''; if (fileInput) fileInput.value = ''; cleanup.update(); },
  });
  return cleanup;
}

function mountAes(root, helpers, uid) {
  root.innerHTML = intro('Encrypt text with a passphrase using AES-256-GCM; the key is derived with PBKDF2-HMAC-SHA256 (310,000 iterations, random 16-byte salt, random 12-byte IV — fresh every time). '
    + 'Payload format: LAZER1.<iterations>.<salt>.<iv>.<ciphertext> with base64url parts, so everything needed except the passphrase travels with the message. '
    + 'The passphrase is never stored or sent anywhere. If you lose it, the text is unrecoverable — there is no back door.')
    + grid2(
      areaIn(uid, 'input', 'Text to encrypt — or a LAZER1.… payload to decrypt', '', 8)
      + secretIn(uid, 'passphrase', 'Passphrase')
      + `<div>${checkIn('showPass', 'Show passphrase')}</div>`
      + btnRow(btn('encrypt', 'Encrypt', true) + btn('decrypt', 'Decrypt')
        + btn('copyOut', 'Copy output') + btn('clear', 'Clear everything')),
      outputBox(uid, 'Output', 10, 'encrypted.txt') + statsBox() + previewBox('Passphrase strength'));
  const updateHint = () => {
    const hint = passphraseHint(fieldVal(root, 'passphrase'));
    setStats(root, [['Passphrase length', String(hint.length)], ['Character classes', String(hint.classes)],
      ['Rough entropy', `${hint.bits} bits`], ['Strength', hint.strength]]);
    setPreview(root, `<p style="margin:0">${esc(hint.advice)}</p>`);
  };
  q(root, '[data-field="passphrase"]').addEventListener('input', updateHint);
  q(root, '[data-field="showPass"]').addEventListener('change', (e) => {
    q(root, '[data-field="passphrase"]').type = e.target.checked ? 'text' : 'password';
  });
  const run = async (mode) => {
    try {
      const input = fieldVal(root, 'input');
      const pass = fieldVal(root, 'passphrase');
      if (!input) throw new Error(mode === 'encrypt' ? 'Enter some text to encrypt.' : 'Paste a LAZER1.… payload to decrypt.');
      helpers.setStatus(mode === 'encrypt' ? 'Encrypting (key derivation takes a moment)…' : 'Decrypting…');
      const out = mode === 'encrypt' ? await aesEncrypt(input, pass) : await aesDecrypt(input, pass);
      setOutput(root, out);
      helpers.setStatus(mode === 'encrypt'
        ? 'Encrypted locally. Share the payload freely; share the passphrase only over a separate trusted channel.'
        : 'Decrypted locally.', 'ok');
    } catch (e) { setOutput(root, ''); helpers.setStatus(e.message, 'error'); }
  };
  wireButtons(root, {
    encrypt: () => run('encrypt'),
    decrypt: () => run('decrypt'),
    copyOut: () => helpers.copy(q(root, '[data-output]')?.value || ''),
    clear: () => { clearFields(root); setOutput(root, ''); updateHint(); helpers.setStatus('Cleared — passphrase and text wiped from the form.', 'ok'); },
  });
  updateHint();
  helpers.setStatus('Ready — runs entirely on this device. Nothing is uploaded.', 'ok');
  return () => { clearFields(root); setOutput(root, ''); };
}

function mountIds(root, helpers, uid) {
  const cleanup = liveTool(root, helpers,
    intro('Bulk UUID v4 (random), UUID v7 (time-ordered, sortable), ULID (Crockford base32, time-ordered) and NanoID generation with crypto randomness.')
    + grid2(
      selectIn(uid, 'type', 'ID type', [
        ['uuid-v4', 'UUID v4 — random'], ['uuid-v7', 'UUID v7 — time-ordered'],
        ['ulid', 'ULID — time-ordered base32'], ['nanoid', 'NanoID — compact URL-safe'],
      ], 'uuid-v7')
      + numIn(uid, 'count', 'How many (1-1000)', 10, 'min="1" max="1000"')
      + `<div>${checkIn('uppercase', 'Uppercase')} ${checkIn('monotonic', 'Monotonic ULIDs (same-ms sort order)')}</div>`,
      numIn(uid, 'nanoLength', 'NanoID length', 21, 'min="1" max="512"')
      + textIn(uid, 'alphabet', 'NanoID alphabet', NANOID_ALPHABET, 'autocomplete="off" spellcheck="false"')
      + btnRow(btn('regen', 'Regenerate', true) + btn('copyAll', 'Copy all')
        + btn('downloadAll', 'Download .txt')))
    + outputBox(uid, 'IDs', 14, 'ids.txt') + statsBox() + previewBox('About this ID type'),
    () => {
      const type = fieldVal(root, 'type');
      const ids = generateIds(type, fieldNum(root, 'count', 10), {
        uppercase: fieldChecked(root, 'uppercase'),
        monotonic: fieldChecked(root, 'monotonic'),
        length: fieldNum(root, 'nanoLength', 21),
        alphabet: fieldVal(root, 'alphabet') || NANOID_ALPHABET,
      });
      root._catEIds = ids;
      const notes = {
        'uuid-v4': '122 random bits. No time or ordering information; the classic choice.',
        'uuid-v7': '48-bit millisecond timestamp first, so IDs sort by creation time — much friendlier to database indexes than v4. The timestamp is readable from the ID.',
        ulid: '48-bit time + 80 random bits in 26 Crockford base32 characters (no I/L/O/U). Lexicographically sortable; monotonic mode guarantees order within the same millisecond.',
        nanoid: 'Compact random string from your alphabet. With the default 64-char alphabet, 21 characters ≈ 126 bits — comparable to a UUID.',
      };
      const first = ids[0] || '';
      let decoded = '';
      try {
        if (type === 'uuid-v7') decoded = `First ID timestamp: ${new Date(uuidTimestamp(first.toLowerCase()).timestampMs).toISOString()}`;
        if (type === 'ulid') decoded = `First ID timestamp: ${new Date(ulidTimestamp(first)).toISOString()}`;
      } catch { /* ignore */ }
      return {
        output: ids.join('\n'),
        stats: [['Generated', String(ids.length)], ['Length each', String(first.length)],
          ['Unique', String(new Set(ids).size)]],
        preview: `<p style="margin:0">${esc(notes[type] || '')}${decoded ? `<br>${esc(decoded)}` : ''}</p>`,
      };
    });
  wireButtons(root, {
    regen: () => cleanup.update(),
    copyAll: () => helpers.copy((root._catEIds || []).join('\n')),
    downloadAll: () => helpers.download('ids.txt', (root._catEIds || []).join('\n')),
  });
  return cleanup;
}

function mountHmac(root, helpers, uid) {
  const cleanup = liveTool(root, helpers,
    intro('HMAC signatures (SHA-1/256/384/512) for webhook and API signing — computed locally; the secret never leaves this device and is not stored.')
    + grid2(
      areaIn(uid, 'message', 'Message', '{"event":"ping"}', 5)
      + secretIn(uid, 'secret', 'Secret key')
      + selectIn(uid, 'keyFormat', 'Secret format', [['text', 'Plain text'], ['hex', 'Hex'], ['base64', 'Base64']], 'text')
      + selectIn(uid, 'algorithm', 'Algorithm', [['SHA-256', 'HMAC-SHA-256'], ['SHA-1', 'HMAC-SHA-1'], ['SHA-384', 'HMAC-SHA-384'], ['SHA-512', 'HMAC-SHA-512']], 'SHA-256')
      + `<div>${checkIn('showSecret', 'Show secret')}</div>`,
      outputBox(uid, 'Signature', 6, 'hmac.txt')
      + textIn(uid, 'expected', 'Verify against (paste a signature)', '', 'autocomplete="off" spellcheck="false"')
      + previewBox('Verification'))
    + btnRow(btn('copyHex', 'Copy hex') + btn('clear', 'Clear secret & message')),
    async () => {
      const message = fieldVal(root, 'message');
      const secret = fieldVal(root, 'secret');
      if (!secret) throw new Error('Enter the secret key.');
      const opts = { algorithm: fieldVal(root, 'algorithm'), keyFormat: fieldVal(root, 'keyFormat') };
      const both = await hmacSign(message, secret, { ...opts, output: 'both' });
      root._catEHmacHex = both.hex;
      const expected = fieldVal(root, 'expected');
      let preview = '<p class="muted small">Paste a received signature above to verify it (constant-time comparison, hex or base64 auto-detected).</p>';
      if (expected) {
        const v = await hmacVerify(message, secret, expected, opts);
        preview = `<p style="margin:0"><strong>${v.valid ? '✓ Valid' : '✗ Invalid'}</strong> — ${esc(v.reason)}</p>`;
      }
      return {
        output: `Hex:    ${both.hex}\nBase64: ${both.base64}`,
        preview,
        status: 'Signed locally.',
      };
    });
  q(root, '[data-field="showSecret"]')?.addEventListener('change', (e) => {
    q(root, '[data-field="secret"]').type = e.target.checked ? 'text' : 'password';
  });
  wireButtons(root, {
    copyHex: () => helpers.copy(root._catEHmacHex || ''),
    clear: () => { clearFields(root); setOutput(root, ''); setPreview(root, ''); helpers.setStatus('Cleared.', 'ok'); },
  });
  return cleanup;
}

function mountTotp(root, helpers, uid) {
  root.innerHTML = intro('Generate TOTP/HOTP one-time codes (RFC 6238/4226) from a Base32 secret or an otpauth:// URI. '
    + 'The secret stays on this device and is never stored — but treat this page like an authenticator app: anyone who sees the secret can clone your 2FA. '
    + 'Prefer a dedicated authenticator app for real accounts; this is for testing and emergencies.')
    + grid2(
      secretIn(uid, 'secret', 'Base32 secret')
      + areaIn(uid, 'otpauth', '…or paste an otpauth:// URI', '', 3)
      + btnRow(btn('parseUri', 'Load from URI') + btn('example', 'Use RFC test secret')
        + btn('showSecret', 'Show/hide secret') + btn('clear', 'Clear secret')),
      selectIn(uid, 'algorithm', 'Algorithm', [['SHA-1', 'SHA-1 (standard)'], ['SHA-256', 'SHA-256'], ['SHA-512', 'SHA-512']], 'SHA-1')
      + numIn(uid, 'digits', 'Digits', 6, 'min="4" max="10"')
      + numIn(uid, 'period', 'Period (seconds)', 30, 'min="5" max="600"')
      + outputBox(uid, 'Current code', 3) + statsBox())
    + previewBox('Live code');
  let timer = null;
  let stopped = false;
  const tick = async () => {
    if (stopped) return;
    const secret = fieldVal(root, 'secret').trim();
    if (!secret) {
      setOutput(root, '');
      setPreview(root, '<p class="muted small">Enter a Base32 secret, load an otpauth:// URI, or try the RFC test secret.</p>');
      setStats(root, []);
      return;
    }
    try {
      const opts = {
        algorithm: fieldVal(root, 'algorithm'),
        digits: fieldNum(root, 'digits', 6),
        period: fieldNum(root, 'period', 30),
      };
      const nowSec = Date.now() / 1000;
      const meta = await totp(secret, { ...opts, timestamp: nowSec, withMeta: true });
      const next = await totp(secret, { ...opts, timestamp: nowSec + meta.period });
      if (stopped) return;
      const grouped = meta.code.length === 6 ? `${meta.code.slice(0, 3)} ${meta.code.slice(3)}` : meta.code;
      setOutput(root, meta.code);
      const pct = Math.round((meta.secondsRemaining / meta.period) * 100);
      setPreview(root, `<div style="text-align:center;padding:.5rem 0">`
        + `<div style="font-size:2.4rem;letter-spacing:.25em;font-weight:700">${esc(grouped)}</div>`
        + `<div style="height:8px;border-radius:4px;background:var(--border,#2a3a32);overflow:hidden;margin:.6rem 0">`
        + `<div style="height:100%;width:${pct}%;background:var(--accent,#34d399);transition:width 1s linear"></div></div>`
        + `<p class="muted small" style="margin:0">New code in ${meta.secondsRemaining}s · next code: ${esc(next)} `
        + `(shown so you are not caught mid-change; most services accept the previous/next code too)</p></div>`);
      setStats(root, [['Period', `${meta.period}s`], ['Seconds left', String(meta.secondsRemaining)],
        ['Counter', String(meta.counter)]]);
      helpers.setStatus('Code generated locally — secret not stored.', 'ok');
    } catch (e) {
      setOutput(root, '');
      setPreview(root, `<p class="error">${esc(e.message)}</p>`);
      helpers.setStatus(e.message, 'error');
    }
  };
  const restart = () => { tick(); };
  qa(root, 'input, select, textarea').forEach((el) => {
    if (el.hasAttribute('data-output')) return;
    el.addEventListener('input', restart);
    el.addEventListener('change', restart);
  });
  wireButtons(root, {
    parseUri: () => {
      try {
        const parsed = parseOtpauth(fieldVal(root, 'otpauth'));
        q(root, '[data-field="secret"]').value = parsed.secret;
        q(root, '[data-field="algorithm"]').value = parsed.algorithm;
        q(root, '[data-field="digits"]').value = parsed.digits;
        q(root, '[data-field="period"]').value = parsed.period;
        helpers.setStatus(`Loaded ${parsed.type.toUpperCase()} for ${parsed.issuer || 'unknown issuer'}${parsed.account ? ` (${parsed.account})` : ''}.`, 'ok');
        tick();
      } catch (e) { helpers.setStatus(e.message, 'error'); }
    },
    example: () => {
      // RFC 6238 test secret: ASCII "12345678901234567890".
      q(root, '[data-field="secret"]').value = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
      q(root, '[data-field="algorithm"]').value = 'SHA-1';
      q(root, '[data-field="digits"]').value = 8;
      q(root, '[data-field="period"]').value = 30;
      helpers.setStatus('RFC 6238 test secret loaded (not a real account). At T=59s the 8-digit code is 94287082.', 'ok');
      tick();
    },
    showSecret: () => {
      const el = q(root, '[data-field="secret"]');
      el.type = el.type === 'password' ? 'text' : 'password';
    },
    clear: () => { clearFields(root); tick(); helpers.setStatus('Secret cleared from the form.', 'ok'); },
  });
  tick();
  timer = setInterval(tick, 1000);
  return () => {
    stopped = true;
    if (timer) clearInterval(timer);
    clearFields(root);
    setOutput(root, '');
  };
}

function mountUtm(root, helpers, uid) {
  const cleanup = liveTool(root, helpers,
    intro('Strip tracking parameters (utm_*, fbclid, gclid, msclkid, mc_cid, igshid, ref, si and more — full list in the preview) from one URL per line. Runs locally; links are never fetched.')
    + grid2(
      areaIn(uid, 'input', 'URLs (one per line)',
        'https://example.com/article?utm_source=newsletter&utm_medium=email&id=42#comments\nhttps://shop.example/item?gclid=AbC123&colour=red', 8)
      + textIn(uid, 'keep', 'Keep-list (comma-separated, overrides stripping)', 'id', 'autocomplete="off" spellcheck="false"')
      + `<div>${checkIn('stripAll', 'Strip ALL query parameters')} ${checkIn('preserveHash', 'Preserve #fragment', true)}</div>`
      + btnRow(btn('copyClean', 'Copy cleaned URLs') + btn('downloadClean', 'Download .txt')),
      outputBox(uid, 'Cleaned URLs', 8, 'clean-urls.txt') + statsBox())
    + previewBox('Before / after'),
    () => {
      const opts = {
        keep: fieldVal(root, 'keep').split(',').map((s) => s.trim()).filter(Boolean),
        stripAll: fieldChecked(root, 'stripAll'),
        preserveHash: fieldChecked(root, 'preserveHash'),
      };
      const bulk = stripTrackersBulk(fieldVal(root, 'input'), opts);
      root._catECleaned = bulk.cleanedText;
      if (!bulk.results.length) throw new Error('Paste at least one URL.');
      const rows = bulk.results.map((r) => [
        r.original,
        r.valid ? r.cleaned : `${r.cleaned} (${r.error})`,
        r.removed.length ? r.removed.join(', ') : '—',
      ]);
      return {
        output: bulk.cleanedText,
        stats: [['URLs', String(bulk.results.length)], ['Parameters removed', String(bulk.totalRemoved)],
          ['Invalid lines', String(bulk.invalid)]],
        preview: tableHtml(['Before', 'After', 'Removed'], rows)
          + `<p class="muted small" style="margin:.6rem 0 0">Removed names: any utm_*, mtm_*, pk_*, hsa_*, at_*, sc_*, gad_*, ga_* prefix, plus ${esc(TRACKER_PARAMS.join(', '))}. `
          + 'Note: "ref" and "si" are sometimes functional — add them to the keep-list if a link breaks.</p>',
        status: `Removed ${bulk.totalRemoved} tracking parameter(s).`,
      };
    });
  wireButtons(root, {
    copyClean: () => helpers.copy(root._catECleaned || ''),
    downloadClean: () => helpers.download('clean-urls.txt', root._catECleaned || ''),
  });
  return cleanup;
}

function mountPrivacy(root, helpers, uid) {
  root.innerHTML = intro('What any website can learn about this browser without asking — collected locally only. No network request, no IP lookup, and WebRTC is checked for presence only (no ICE candidates or local IPs are gathered).')
    + btnRow(btn('collect', 'Re-check', true) + btn('copyReport', 'Copy report'))
    + outputBox(uid, 'Report (copyable)', 14, 'privacy-report.txt')
    + previewBox('Exposure table');
  let report = '';
  const collect = async () => {
    try {
      helpers.setStatus('Collecting locally…');
      const info = await collectPrivacyInfo();
      report = info.report;
      setOutput(root, report);
      setPreview(root, tableHtml(['Signal', 'Value', 'What sites learn'],
        info.rows.map((r) => [r.label, r.value, r.exposure])));
      helpers.setStatus('Collected locally — nothing was sent anywhere.', 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  };
  wireButtons(root, {
    collect,
    copyReport: () => helpers.copy(report),
  });
  collect();
  return () => {};
}

function mountCipher(root, helpers, uid) {
  const cleanup = liveTool(root, helpers,
    intro('Classic ciphers for puzzles and CTFs — Caesar, ROT13 and Vigenère. These are obfuscation, not security: never protect real data with them. Brute-force ranks all 25 Caesar shifts by English letter frequency (chi-squared).')
    + grid2(
      selectIn(uid, 'cipher', 'Cipher', [['caesar', 'Caesar'], ['rot13', 'ROT13'], ['vigenere', 'Vigenère'], ['brute', 'Brute-force Caesar']], 'caesar')
      + selectIn(uid, 'mode', 'Mode', [['encode', 'Encode'], ['decode', 'Decode']], 'encode')
      + numIn(uid, 'shift', 'Caesar shift', 3, 'min="-25" max="25"')
      + textIn(uid, 'key', 'Vigenère key', 'LEMON', 'autocomplete="off" autocapitalize="characters" spellcheck="false"')
      + areaIn(uid, 'input', 'Text', 'Attack at dawn!', 6),
      outputBox(uid, 'Result', 8, 'cipher.txt') + statsBox())
    + previewBox('Brute-force ranking'),
    () => {
      const cipher = fieldVal(root, 'cipher');
      const decode = fieldVal(root, 'mode') === 'decode';
      const input = fieldVal(root, 'input');
      if (!input) throw new Error('Enter some text.');
      if (cipher === 'brute') {
        const ranked = bruteCaesar(input);
        return {
          output: ranked.map((r, i) => `${String(i + 1).padStart(2)}. shift ${String(r.shift).padStart(2)} (χ² ${r.score})  ${r.plaintext}`).join('\n'),
          stats: [['Best shift', String(ranked[0].shift)], ['Best χ²', String(ranked[0].score)]],
          preview: tableHtml(['Rank', 'Shift', 'χ² (lower = more English)', 'Plaintext'],
            ranked.map((r, i) => [String(i + 1), String(r.shift), String(r.score), r.plaintext])),
          status: `Most likely shift: ${ranked[0].shift}. Longer text gives more reliable ranking.`,
        };
      }
      let out;
      if (cipher === 'caesar') out = caesar(input, fieldNum(root, 'shift', 3), decode);
      else if (cipher === 'rot13') out = rot13(input);
      else out = vigenere(input, fieldVal(root, 'key'), decode);
      const ranked = cipher === 'caesar' && decode ? bruteCaesar(input).slice(0, 5) : null;
      return {
        output: out,
        stats: [['Characters', String(input.length)], ['Mode', decode ? 'Decode' : 'Encode']],
        preview: ranked
          ? '<p style="margin:0 0 .5rem">Top brute-force candidates for this ciphertext:</p>'
            + tableHtml(['Shift', 'χ²', 'Plaintext'], ranked.map((r) => [String(r.shift), String(r.score), r.plaintext]))
          : '<p class="muted small" style="margin:0">Case and non-letters are preserved. ROT13 is its own inverse. Vigenère key advances only on letters.</p>',
      };
    });
  return cleanup;
}

function mountInspector(root, helpers, uid) {
  const cleanup = liveTool(root, helpers,
    intro('Identify a password-hash format (bcrypt, Argon2, PBKDF2, scrypt, Unix crypt, bare MD5/SHA digests) and explain its cost parameters. Parsing only — this tool does not crack, guess or verify passwords.')
    + grid2(
      areaIn(uid, 'input', 'Hash string',
        '$2b$12$LJ3m4y9cLYpQapfLpQapfOeJkQapfLpQapfLpQapfLpQapfLpQapf', 4)
      + btnRow(
        btn('exBcrypt', 'Example: bcrypt') + btn('exArgon', 'Example: Argon2id')
        + btn('exSha', 'Example: SHA-256 hex') + btn('clear', 'Clear')),
      outputBox(uid, 'Inspection', 14, 'hash-inspection.txt') + statsBox())
    + previewBox('Parameters'),
    () => {
      const input = fieldVal(root, 'input').trim();
      if (!input) throw new Error('Paste a hash string to inspect.');
      const r = inspectHash(input);
      const lines = [
        `Type: ${r.type}`,
        `Well-formed: ${r.valid ? 'yes' : 'no / unrecognised'}`,
        '',
        ...r.details.map((d) => `• ${d}`),
      ];
      if (r.warnings.length) lines.push('', 'Warnings:', ...r.warnings.map((w) => `⚠ ${w}`));
      lines.push('', 'This is format inspection only — no cracking was attempted.');
      const paramRows = Object.entries(r.params).map(([k, v]) => [k, String(v)]);
      return {
        output: lines.join('\n'),
        stats: [['Type', r.type], ['Well-formed', r.valid ? 'Yes' : 'No'],
          ['Warnings', String(r.warnings.length)]],
        preview: paramRows.length ? tableHtml(['Parameter', 'Value'], paramRows)
          : '<p class="muted small" style="margin:0">No parameters could be parsed.</p>',
        status: `Identified as ${r.type}.`,
      };
    });
  const setExample = (value) => {
    q(root, '[data-field="input"]').value = value;
    cleanup.update();
  };
  wireButtons(root, {
    // Structurally valid examples (correct lengths/alphabets), not real credentials.
    exBcrypt: () => setExample('$2b$12$LJ3m4y9cLYpQapfLpQapfOeJkQapfLpQapfLpQapfLpQapfLpQapfL'.slice(0, 60)),
    exArgon: () => setExample('$argon2id$v=19$m=65536,t=3,p=4$c29tZXNhbHQ$RdescudvJCsgt3ub+b+dWRWJTmaaJObG'),
    exSha: () => setExample('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'),
    clear: () => setExample(''),
  });
  return cleanup;
}

const MOUNTERS = {
  'password-generator': mountPassword,
  'hash-and-checksum-generator-file-and-text': mountHash,
  'client-side-aes-gcm-text-encryptor-decryptor': mountAes,
  'uuid-ulid-nanoid-bulk-generator': mountIds,
  'hmac-signature-generator': mountHmac,
  'totp-2fa-authenticator-code-generator': mountTotp,
  'url-tracker-and-utm-parameter-stripper': mountUtm,
  'browser-privacy-and-fingerprint-exposure-check': mountPrivacy,
  'caesar-rot13-and-vigen-re-cipher-tool': mountCipher,
  'bcrypt-argon2-hash-format-inspector': mountInspector,
};

export function mountCatE(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-e-${mountSeq}`;
  root.dataset.toolId = id;
  const cleanup = mounter(root, h, uid);
  h.setStatus('Ready — runs entirely on this device. Nothing is uploaded.', 'ok');
  return typeof cleanup === 'function' ? cleanup : () => {};
}
