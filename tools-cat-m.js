// Category M tools (186-198) Everyday & Extra Utilities for vorhand.co.uk.
// Vanilla ES module, no dependencies, everything computed locally in the
// browser: nothing is uploaded, fetched or stored except the explicitly
// local short-link aliases (tool 198, localStorage on this device only).
//
// Licence note: all code here is clean-room. The one embedded dataset is
// the BIP39 English wordlist (tool 191): the BIP39 specification and its
// wordlists are published under the MIT licence (bitcoin/bips,
// bip-0039/english.txt) — attribution in THIRD-PARTY-NOTICES.md.
import { encodeQr, qrToSvg } from './tools-qr.js?v=1.73.0';

export const CAT_M_IDS = [
  'yes-no-maybe-decision-button',
  'basic-timer-and-stopwatch',
  'smart-paste-detector',
  'docker-run-to-compose-converter',
  'iban-validator-and-parser',
  'bip39-mnemonic-generator-checker',
  'rsa-key-pair-generator',
  'outlook-safelinks-redirect-decoder',
  'x509-certificate-parser',
  'cbor-bson-messagepack-decoder',
  'geohash-converter',
  'layered-encoding-detector-magic-lite',
  'link-cleaner-and-local-shortener',
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const escapeHtmlM = esc;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const pad2 = (n) => String(n).padStart(2, '0');

/* ================= byte / hash helpers ================= */

export function bytesToHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export function hexToBytes(hex) {
  const clean = String(hex || '').replace(/0x/gi, '').replace(/[\s:_-]/g, '');
  if (!clean || clean.length % 2 || /[^0-9a-f]/i.test(clean)) {
    throw new Error('Not valid hex (needs an even number of 0-9/a-f characters).');
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}
export function base64ToBytes(b64) {
  const clean = String(b64 || '').replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!clean || /[^A-Za-z0-9+/=]/.test(clean)) throw new Error('Not valid base64.');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  let bin;
  try { bin = atob(padded); } catch { throw new Error('Not valid base64.'); }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}
export const utf8Bytes = (s) => new TextEncoder().encode(String(s));
export const utf8Decode = (bytes) => new TextDecoder('utf-8', { fatal: false }).decode(bytes);

// SHA-256 (FIPS 180-4), written from the spec so BIP39 checksums and
// certificate fingerprints work synchronously and offline.
const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
export function sha256Bytes(input) {
  const bytes = input instanceof Uint8Array ? input : utf8Bytes(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const msg = new Uint8Array(paddedLen);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 2 ** 32));
  let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let block = 0; block < paddedLen; block += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(block + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h = h.map((v, i) => (v + [a, b, c, d, e, f, g, hh][i]) >>> 0);
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  h.forEach((v, i) => ov.setUint32(i * 4, v));
  return out;
}
export const sha256Hex = (input) => bytesToHex(sha256Bytes(input));

// Cryptographic random integer in [0, maxExclusive), rejection-sampled so
// there is no modulo bias. randBytes is injectable for tests.
export function cryptoRandomInt(maxExclusive, randBytes) {
  const max = Math.floor(maxExclusive);
  if (!Number.isFinite(max) || max <= 0) throw new Error('maxExclusive must be a positive number.');
  if (max === 1) return 0;
  const fill = randBytes || ((arr) => globalThis.crypto.getRandomValues(arr));
  const bits = Math.ceil(Math.log2(max));
  const byteCount = Math.max(1, Math.ceil(bits / 8));
  const mask = byteCount >= 4 ? 0xffffffff : (1 << (byteCount * 8)) - 1;
  const limit = Math.floor((mask + 1) / max) * max;
  const buf = new Uint8Array(byteCount);
  for (;;) {
    fill(buf);
    let value = 0;
    for (const b of buf) value = value * 256 + b;
    if (value < limit) return value % max;
  }
}
export function randomBytes(count, randBytes) {
  const out = new Uint8Array(count);
  if (randBytes) { randBytes(out); return out; }
  globalThis.crypto.getRandomValues(out);
  return out;
}

/* ================= 186. Yes / No / Maybe decision button ================= */

export const MAGIC8_PHRASES = [
  'It is certain.', 'Without a doubt.', 'Yes — definitely.', 'You may rely on it.',
  'Most likely.', 'Outlook good.', 'Signs point to yes.', 'Yes.',
  'Reply hazy, try again.', 'Ask again later.', 'Better not tell you now.',
  'Cannot predict now.', 'Concentrate and ask again.',
  "Don't count on it.", 'My reply is no.', 'Outlook not so good.',
  'Very doubtful.', 'No.', 'Maybe.', 'Ask your gut — it already knows.',
];

// Options: [{label, weight}]. Weights are relative chances.
export function parseDecisionOptions(text) {
  return String(text || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const m = line.match(/^(.*?)(?:\s*[|:]\s*(\d+(?:\.\d+)?))?$/);
    const label = (m[1] || '').trim();
    const weight = m[2] ? Number(m[2]) : 1;
    return { label, weight: Number.isFinite(weight) && weight > 0 ? weight : 1 };
  }).filter((o) => o.label);
}
export function pickWeightedOption(options, randInt = cryptoRandomInt) {
  const opts = (options || []).filter((o) => o && o.label && o.weight > 0);
  if (!opts.length) throw new Error('Add at least one answer option.');
  // Scale to integers so the crypto RNG stays exact.
  const scale = 1000;
  const weights = opts.map((o) => Math.max(1, Math.round(o.weight * scale)));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = randInt(total);
  for (let i = 0; i < opts.length; i++) {
    if (roll < weights[i]) return { ...opts[i], index: i, chance: weights[i] / total };
    roll -= weights[i];
  }
  return { ...opts[opts.length - 1], index: opts.length - 1, chance: weights[weights.length - 1] / total };
}
export function decideAnswer({ mode = 'yesnomaybe', customText = '', magic8 = false } = {}, randInt = cryptoRandomInt) {
  let options;
  if (mode === 'yesno') options = [{ label: 'YES', weight: 1 }, { label: 'NO', weight: 1 }];
  else if (mode === 'custom') options = parseDecisionOptions(customText);
  else options = [{ label: 'YES', weight: 2 }, { label: 'NO', weight: 2 }, { label: 'MAYBE', weight: 1 }];
  const pick = pickWeightedOption(options, randInt);
  const phrase = magic8 ? MAGIC8_PHRASES[randInt(MAGIC8_PHRASES.length)] : '';
  return { answer: pick.label, chance: pick.chance, phrase, options };
}

/* ================= 187. Basic timer & stopwatch ================= */

export const TIMER_PRESETS = [
  { label: '1 min', seconds: 60 }, { label: '3 min', seconds: 180 },
  { label: '5 min', seconds: 300 }, { label: '10 min', seconds: 600 },
  { label: '15 min', seconds: 900 }, { label: '30 min', seconds: 1800 },
];
// Accepts "90", "1:30", "1h 5m 10s", "5m", "45s".
export function parseTimerInput(text) {
  const s = String(text || '').trim().toLowerCase();
  if (!s) throw new Error('Enter a time like 5, 1:30 or 1h 5m.');
  if (/^\d+(?:\.\d+)?$/.test(s)) return Math.round(Number(s) * 60); // bare number = minutes
  const colon = s.match(/^(?:(\d+):)?([0-5]?\d):([0-5]?\d)$/) || s.match(/^(\d+):([0-5]?\d)$/);
  if (colon) {
    const parts = colon.slice(1).filter((x) => x !== undefined).map(Number);
    return parts.reduce((acc, v) => acc * 60 + v, 0);
  }
  let total = 0; let matched = false;
  for (const m of s.matchAll(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes|s|sec|secs|second|seconds)\b/g)) {
    matched = true;
    const v = Number(m[1]);
    total += m[2].startsWith('h') ? v * 3600 : m[2].startsWith('m') ? v * 60 : v;
  }
  if (!matched || total <= 0) throw new Error('Enter a time like 5, 1:30 or 1h 5m 10s.');
  return Math.round(total);
}
export function formatClock(totalSeconds, { tenths = false } = {}) {
  const neg = totalSeconds < 0;
  const abs = Math.abs(totalSeconds);
  const whole = Math.floor(abs);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const sec = whole % 60;
  const base = h > 0 ? `${h}:${pad2(m)}:${pad2(sec)}` : `${m}:${pad2(sec)}`;
  const frac = tenths ? `.${Math.floor((abs - whole) * 10)}` : '';
  return (neg ? '-' : '') + base + frac;
}

/* ================= 190. IBAN validator & parser ================= */

// Total IBAN length by country (ISO 13616 registry, major countries).
export const IBAN_LENGTHS = {
  AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BR: 29,
  BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DK: 18, DO: 28, EE: 20, EG: 29,
  ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18, GR: 27, GT: 28,
  HR: 21, HU: 28, IE: 22, IL: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28,
  LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, LY: 25, MC: 27, MD: 24, ME: 22, MK: 19,
  MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28, PS: 29, PT: 25, QA: 29,
  RO: 24, RS: 22, SA: 24, SC: 31, SE: 24, SI: 19, SK: 24, SM: 27, ST: 25, SV: 28,
  TL: 23, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20,
};
export const IBAN_COUNTRIES = {
  GB: 'United Kingdom', IE: 'Ireland', DE: 'Germany', FR: 'France', ES: 'Spain',
  IT: 'Italy', NL: 'Netherlands', BE: 'Belgium', CH: 'Switzerland', AT: 'Austria',
  PL: 'Poland', PT: 'Portugal', SE: 'Sweden', NO: 'Norway', DK: 'Denmark',
  FI: 'Finland', CZ: 'Czechia', HU: 'Hungary', GR: 'Greece', IL: 'Israel',
  AE: 'United Arab Emirates', SA: 'Saudi Arabia', QA: 'Qatar', TR: 'Türkiye',
  UA: 'Ukraine', LU: 'Luxembourg', MT: 'Malta', CY: 'Cyprus', IS: 'Iceland',
};
// Where the bank/branch code sits inside the BBAN (after country+check
// digits), for countries where that layout is standard and well known.
// Labelled as positional parsing only — it does not look the bank up.
export const IBAN_BANK_PARTS = {
  GB: [['Bank identifier', 0, 4], ['Sort code', 4, 10], ['Account number', 10, 18]],
  IE: [['Bank identifier', 0, 4], ['Sort code', 4, 10], ['Account number', 10, 18]],
  DE: [['Bank code (BLZ)', 0, 8], ['Account number', 8, 18]],
  FR: [['Bank code', 0, 5], ['Branch code', 5, 10], ['Account number', 10, 21], ['National check (RIB key)', 21, 23]],
  ES: [['Bank code', 0, 4], ['Branch code', 4, 8], ['Check digits', 8, 10], ['Account number', 10, 20]],
  IT: [['CIN check letter', 0, 1], ['Bank code (ABI)', 1, 6], ['Branch code (CAB)', 6, 11], ['Account number', 11, 23]],
  NL: [['Bank code', 0, 4], ['Account number', 4, 14]],
  BE: [['Bank code', 0, 3], ['Account number', 3, 10], ['National check digits', 10, 12]],
  CH: [['Bank clearing number', 0, 5], ['Account number', 5, 17]],
  AT: [['Bank code', 0, 5], ['Account number', 5, 16]],
  PL: [['Bank/branch + check', 0, 8], ['Account number', 8, 24]],
  IL: [['Bank code', 0, 3], ['Branch code', 3, 6], ['Account number', 6, 19]],
};
export function ibanMod97(iban) {
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const digits = ch >= 'A' && ch <= 'Z' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of digits) remainder = (remainder * 10 + (d.charCodeAt(0) - 48)) % 97;
  }
  return remainder;
}
export function formatIban(iban) {
  return String(iban || '').replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim();
}
export function validateIban(input) {
  const raw = String(input || '').trim();
  const iban = raw.replace(/[\s-]/g, '').toUpperCase();
  const problems = [];
  if (!iban) return { valid: false, iban: '', problems: ['Paste an IBAN first.'] };
  if (/[^A-Z0-9]/.test(iban)) problems.push('Contains characters other than letters and digits.');
  const country = iban.slice(0, 2);
  const checkDigits = iban.slice(2, 4);
  if (!/^[A-Z]{2}$/.test(country)) problems.push('Does not start with a two-letter country code.');
  if (!/^\d{2}$/.test(checkDigits)) problems.push('Characters 3-4 should be the two check digits.');
  const expectedLength = IBAN_LENGTHS[country] || null;
  if (expectedLength && iban.length !== expectedLength) {
    problems.push(`${country} IBANs are ${expectedLength} characters; this one is ${iban.length}.`);
  }
  if (!expectedLength && /^[A-Z]{2}$/.test(country)) {
    problems.push(`Country code ${country} is not in the known IBAN length table (may still be checked by mod-97).`);
  }
  let mod97 = null;
  if (/^[A-Z0-9]+$/.test(iban) && iban.length >= 5) {
    mod97 = ibanMod97(iban);
    if (mod97 !== 1) problems.push(`Checksum fails: mod-97 remainder is ${mod97}, it must be 1. A digit is probably mistyped.`);
  }
  const bban = iban.slice(4);
  const parts = (IBAN_BANK_PARTS[country] || []).map(([label, from, to]) => ({
    label, value: bban.slice(from, to),
  })).filter((p) => p.value);
  return {
    valid: problems.length === 0,
    iban,
    formatted: formatIban(iban),
    country,
    countryName: IBAN_COUNTRIES[country] || '',
    checkDigits,
    bban,
    expectedLength,
    length: iban.length,
    mod97,
    parts,
    problems,
  };
}

/* ================= 196. Geohash converter ================= */

const GEOHASH_ALPHABET = '0123456789bcdefghjkmnpqrstuvwxyz';
export function geohashEncode(lat, lon, precision = 9) {
  lat = Number(lat); lon = Number(lon);
  precision = clamp(Math.round(precision) || 9, 1, 12);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new Error('Latitude must be between -90 and 90.');
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) throw new Error('Longitude must be between -180 and 180.');
  let latRange = [-90, 90]; let lonRange = [-180, 180];
  let hash = ''; let bits = 0; let current = 0; let even = true;
  while (hash.length < precision) {
    if (even) {
      const mid = (lonRange[0] + lonRange[1]) / 2;
      if (lon >= mid) { current = current * 2 + 1; lonRange = [mid, lonRange[1]]; }
      else { current *= 2; lonRange = [lonRange[0], mid]; }
    } else {
      const mid = (latRange[0] + latRange[1]) / 2;
      if (lat >= mid) { current = current * 2 + 1; latRange = [mid, latRange[1]]; }
      else { current *= 2; latRange = [latRange[0], mid]; }
    }
    even = !even;
    if (++bits === 5) { hash += GEOHASH_ALPHABET[current]; bits = 0; current = 0; }
  }
  return hash;
}
export function geohashDecode(hash) {
  const clean = String(hash || '').trim().toLowerCase();
  if (!clean || [...clean].some((c) => !GEOHASH_ALPHABET.includes(c))) {
    throw new Error('Not a valid geohash (letters a, i, l, o are never used).');
  }
  let latRange = [-90, 90]; let lonRange = [-180, 180]; let even = true;
  for (const ch of clean) {
    const value = GEOHASH_ALPHABET.indexOf(ch);
    for (let mask = 16; mask >= 1; mask >>= 1) {
      if (even) {
        const mid = (lonRange[0] + lonRange[1]) / 2;
        lonRange = value & mask ? [mid, lonRange[1]] : [lonRange[0], mid];
      } else {
        const mid = (latRange[0] + latRange[1]) / 2;
        latRange = value & mask ? [mid, latRange[1]] : [latRange[0], mid];
      }
      even = !even;
    }
  }
  return {
    hash: clean,
    lat: (latRange[0] + latRange[1]) / 2,
    lon: (lonRange[0] + lonRange[1]) / 2,
    latError: (latRange[1] - latRange[0]) / 2,
    lonError: (lonRange[1] - lonRange[0]) / 2,
    bounds: { south: latRange[0], north: latRange[1], west: lonRange[0], east: lonRange[1] },
  };
}
export function geohashNeighbours(hash) {
  const { lat, lon, latError, lonError } = geohashDecode(hash);
  const precision = String(hash).trim().length;
  const at = (dLat, dLon) => {
    let nLat = lat + dLat * latError * 2;
    let nLon = lon + dLon * lonError * 2;
    if (nLat > 90 || nLat < -90) return null; // beyond the poles
    if (nLon > 180) nLon -= 360;
    if (nLon < -180) nLon += 360;
    return geohashEncode(nLat, nLon, precision);
  };
  return {
    nw: at(1, -1), n: at(1, 0), ne: at(1, 1),
    w: at(0, -1), centre: String(hash).trim().toLowerCase(), e: at(0, 1),
    sw: at(-1, -1), s: at(-1, 0), se: at(-1, 1),
  };
}
export function geohashPrecisionInfo(precision) {
  // Approximate cell size at the equator for each precision.
  const table = {
    1: '±2,500 km', 2: '±630 km', 3: '±78 km', 4: '±20 km', 5: '±2.4 km',
    6: '±610 m', 7: '±76 m', 8: '±19 m', 9: '±2.4 m', 10: '±60 cm',
    11: '±7 cm', 12: '±2 cm',
  };
  return table[clamp(Math.round(precision) || 9, 1, 12)];
}

/* ================= 193. SafeLinks & redirect decoder (+ shared unwrap) ================= */

export const SHORTENER_HOSTS = new Set([
  't.co', 'bit.ly', 'tinyurl.com', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly',
  'rebrand.ly', 'cutt.ly', 'rb.gy', 'shorturl.at', 'tiny.cc', 's.id',
]);
const REDIRECT_PARAMS = ['url', 'u', 'q', 'target', 'redirect', 'redirect_uri', 'redirect_url',
  'destination', 'dest', 'to', 'next', 'return', 'returnurl', 'continue', 'link', 'href'];
function looksLikeUrlParam(value) {
  return /^https?:\/\//i.test(value) || /^www\./i.test(value);
}
// One unwrap step. Returns {url, via} or null when this URL is not a wrapper.
export function unwrapRedirectStep(urlString) {
  let url;
  try { url = new URL(urlString); } catch { return null; }
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  const param = (name) => url.searchParams.get(name);
  const named = (names, via) => {
    for (const name of names) {
      const v = param(name);
      if (v && looksLikeUrlParam(v.trim())) return { url: v.trim(), via };
    }
    return null;
  };
  if (host.endsWith('safelinks.protection.outlook.com')) return named(['url'], 'Outlook SafeLinks');
  if ((host === 'l.facebook.com' || host === 'lm.facebook.com' || host === 'l.messenger.com') && path.startsWith('/l.php')) {
    return named(['u'], 'Facebook link shim');
  }
  if (host === 'l.instagram.com') return named(['u'], 'Instagram link shim');
  if ((host === 'www.google.com' || host.startsWith('google.') || host === 'www.google.co.uk') && path === '/url') {
    return named(['q', 'url'], 'Google redirect');
  }
  if ((host.endsWith('youtube.com') || host === 'youtu.be') && path.startsWith('/redirect')) {
    return named(['q'], 'YouTube redirect');
  }
  if (host === 'out.reddit.com' || host.endsWith('reddit.com')) {
    const r = named(['url'], 'Reddit outbound link');
    if (r) return r;
  }
  if (host === 'duckduckgo.com' && path.startsWith('/l/')) return named(['uddg'], 'DuckDuckGo redirect');
  if (host.endsWith('linkedin.com') && path.startsWith('/slink')) return named(['url'], 'LinkedIn redirect');
  if (host.endsWith('bing.com') && path.startsWith('/ck/')) {
    const u = param('u');
    if (u) {
      // Bing encodes the target as base64 after an "a1" prefix.
      try {
        const decoded = utf8Decode(base64ToBytes(u.replace(/^a1/, '')));
        if (looksLikeUrlParam(decoded)) return { url: decoded, via: 'Bing redirect (base64 target)' };
      } catch { /* fall through */ }
    }
  }
  if (host.endsWith('yahoo.com') && /\/RU=/.test(url.pathname)) {
    const m = url.pathname.match(/\/RU=([^/]+)/);
    if (m) {
      try {
        const decoded = decodeURIComponent(m[1]);
        if (looksLikeUrlParam(decoded)) return { url: decoded, via: 'Yahoo redirect' };
      } catch { /* fall through */ }
    }
  }
  // Generic wrapper: a well-known redirect parameter holding a full URL.
  // Only unwrap when the parameter clearly carries another http(s) URL.
  return named(REDIRECT_PARAMS, `generic redirect parameter`);
}
export function defangUrl(urlString) {
  return String(urlString || '')
    .replace(/^https:/i, 'hxxps:')
    .replace(/^http:/i, 'hxxp:')
    .replace(/\./g, '[.]');
}
export function urlSafetyWarnings(urlString) {
  const warnings = [];
  let url;
  try { url = new URL(urlString); } catch { return ['This is not a parseable URL.']; }
  const host = url.hostname.toLowerCase();
  if (url.protocol === 'http:') warnings.push('Plain http — not encrypted; do not enter passwords or card details.');
  if (!/^https?:$/.test(url.protocol)) warnings.push(`Unusual scheme "${url.protocol}" — not a normal web link.`);
  if (url.username || url.password) warnings.push('The link embeds a username/password before the @ — a classic disguise trick. The real host is what follows the @.');
  if (host.startsWith('xn--') || host.includes('.xn--')) warnings.push('Punycode host (xn--) — it may visually imitate another site\'s name. Check the decoded name carefully.');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) warnings.push('The host is a raw IP address, not a named site — unusual for legitimate links.');
  if (SHORTENER_HOSTS.has(host)) warnings.push(`${host} is a link shortener — the real destination cannot be known without visiting it (this tool never fetches links).`);
  if (host.split('.').length >= 5) warnings.push('Many subdomains — check the registrable domain (the part just before the final .com/.co.uk etc.) is really who you expect.');
  if (/%[0-9a-f]{2}/i.test(url.pathname) && /%2f|%5c|%40/i.test(url.pathname)) warnings.push('The path contains encoded slashes/@ — sometimes used to disguise the destination.');
  return warnings;
}
export function unwrapRedirect(input, maxDepth = 8) {
  let current = String(input || '').trim();
  if (!current) throw new Error('Paste a link first.');
  if (/^www\./i.test(current)) current = 'https://' + current;
  let parsed;
  try { parsed = new URL(current); } catch { throw new Error('That does not look like a URL.'); }
  if (!/^https?:$/.test(parsed.protocol)) {
    throw new Error(`Refusing to unwrap a "${parsed.protocol}" link — only http/https links are handled.`);
  }
  const chain = [{ url: current, via: 'pasted link' }];
  const seen = new Set([current]);
  for (let depth = 0; depth < maxDepth; depth++) {
    const step = unwrapRedirectStep(current);
    if (!step) break;
    let next = step.url;
    if (/^www\./i.test(next)) next = 'https://' + next;
    if (seen.has(next)) { chain.push({ url: next, via: step.via + ' (loop — stopped)' }); break; }
    seen.add(next);
    chain.push({ url: next, via: step.via });
    current = next;
  }
  let finalHost = '';
  try { finalHost = new URL(current).hostname; } catch { /* keep empty */ }
  return {
    chain,
    final: current,
    finalHost,
    defanged: defangUrl(current),
    wrapped: chain.length > 1,
    warnings: urlSafetyWarnings(current),
    isShortener: SHORTENER_HOSTS.has(finalHost.toLowerCase()),
  };
}

/* ================= 198. Link cleaner & local shortener ================= */

export const TRACKING_PARAMS = new Set([
  'fbclid', 'gclid', 'dclid', 'gclsrc', 'msclkid', 'twclid', 'igshid', 'igsh',
  'mc_cid', 'mc_eid', '_ga', '_gl', '_hsenc', '_hsmi', 'hsctatracking',
  'ref', 'ref_src', 'ref_url', 'referrer', 'source', 'campaign', 'medium',
  'affiliate', 'aff_id', 'affid', 'tag', 'ascsubtag', 'linkcode', 'camp',
  'creative', 'creativeasin', 'si', 'feature', 'spm', 'scm', 'yclid', 'ymclid',
  'rb_clickid', 's_cid', 'vero_id', 'vero_conv', 'wickedid', 'mkt_tok',
  'trk', 'trkcampaign', 'trkemail', 'trkmodule', 'trk_msg', 'trk_sid',
  'gbraid', 'wbraid', 'gad_source', 'gad_medium', 'gad_campaign',
  'sessionid', 'session_id', 'sid', 'phpsessid', 'jsessionid', 'aspsessionid',
  'cfid', 'cftoken', 'pk_campaign', 'pk_kwd', 'piwik_campaign', 'matomo_campaign',
  'hsa_acc', 'hsa_cam', 'hsa_grp', 'hsa_ad', 'hsa_src', 'hsa_tgt', 'hsa_kw',
  'hsa_mt', 'hsa_net', 'hsa_ver', 'at_medium', 'at_campaign', 'at_custom1',
  '__s', '__hssc', '__hstc', '__hsfp', 'oly_anon_id', 'oly_enc_id',
  'rb_clickid', 's_kwcid', 'ef_id', 'zanpid', 'awc', 'irclickid', 'irgwc',
  'sharedid', 'subid', 'sub_id', 'clickid', 'click_id', 'cid', 'cmpid',
  'icid', 'ncid', 'soc_src', 'soc_trk', 'output', 'amp', 'amp_lite',
]);
export const TRACKING_PREFIXES = ['utm_', 'mtm_', 'pk_', 'hsa_', 'at_', 'sc_', 'gad_', 'ga_', 'trk_', 'vero_', 'oly_', 'pk_', 'matomo_'];
export function isTrackingParam(name, keep = new Set()) {
  const key = String(name || '').toLowerCase();
  if (keep.has(key)) return false;
  if (TRACKING_PARAMS.has(key)) return true;
  return TRACKING_PREFIXES.some((p) => key.startsWith(p));
}
// Clean one link. Never fetches anything. Returns the purified URL plus a
// human-readable list of everything that was removed/changed.
export function cleanLink(input, opts = {}) {
  const {
    keep = [], unwrap = true, stripAmp = true, forceHttps = true,
    stripWww = false, stripFragment = true, stripTrailingSlash = false,
  } = opts;
  const keepSet = new Set(keep.map((k) => String(k).trim().toLowerCase()).filter(Boolean));
  let raw = String(input || '').trim();
  if (!raw) throw new Error('Paste a link first.');
  if (/^www\./i.test(raw)) raw = 'https://' + raw;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = 'https://' + raw;
  let url;
  try { url = new URL(raw); } catch { throw new Error(`Not a valid link: ${String(input).slice(0, 80)}`); }
  if (!/^https?:$/.test(url.protocol)) {
    throw new Error(`Refusing to clean a "${url.protocol}" link — only http/https links are handled.`);
  }
  const removed = [];
  const notes = [];
  if (unwrap) {
    const unwrapped = unwrapRedirect(url.toString());
    if (unwrapped.wrapped) {
      notes.push(`Unwrapped ${unwrapped.chain.length - 1} redirect wrapper(s): ${unwrapped.chain.slice(1).map((c) => c.via).join(' → ')}`);
      url = new URL(unwrapped.final);
    }
    if (unwrapped.isShortener) {
      notes.push(`${url.hostname} is a shortener — its real destination cannot be resolved on-device, so only its own parameters were cleaned.`);
    }
  }
  // AMP variants: /amp, /amp/, .amp, ?amp, ?output=1 on news sites.
  if (stripAmp) {
    const before = url.pathname;
    url.pathname = url.pathname.replace(/\/amp\//i, '/').replace(/\/amp\/?$/i, '/').replace(/\.amp$/i, '');
    if (url.pathname !== before) removed.push('AMP path suffix');
    for (const name of [...url.searchParams.keys()]) {
      if (/^amp(_lite)?$/i.test(name) || (name.toLowerCase() === 'output' && url.searchParams.get(name) === '1')) {
        url.searchParams.delete(name);
        removed.push(`?${name} (AMP)`);
      }
    }
  }
  for (const name of [...url.searchParams.keys()]) {
    if (isTrackingParam(name, keepSet)) {
      removed.push(`?${name}=${url.searchParams.get(name)}`);
      url.searchParams.delete(name);
    }
  }
  if (forceHttps && url.protocol === 'http:' && !/^(localhost|127\.|192\.168\.|10\.|\[::1\])/.test(url.hostname)) {
    url.protocol = 'https:';
    notes.push('Upgraded http → https');
  }
  const hostBefore = url.hostname;
  url.hostname = url.hostname.toLowerCase();
  if (stripWww && url.hostname.startsWith('www.')) url.hostname = url.hostname.slice(4);
  if (url.hostname !== hostBefore) notes.push(`Host normalised: ${hostBefore} → ${url.hostname}`);
  if ((url.protocol === 'https:' && url.port === '443') || (url.protocol === 'http:' && url.port === '80')) {
    url.port = '';
    notes.push('Removed default port');
  }
  if (stripFragment && url.hash) {
    removed.push(`#${url.hash.slice(1)} (fragment)`);
    url.hash = '';
  }
  if (stripTrailingSlash && url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\/+$/, '');
  }
  // Collapse duplicate slashes in the path (not after the scheme).
  url.pathname = url.pathname.replace(/\/{2,}/g, '/');
  return { original: String(input).trim(), cleaned: url.toString(), removed, notes };
}
export function cleanLinks(text, opts = {}) {
  return String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    try { return { ok: true, ...cleanLink(line, opts) }; }
    catch (err) { return { ok: false, original: line, error: err.message }; }
  });
}

/* Local shortener: aliases live only in this browser's localStorage.
 * There is no backend, so an alias link (#go=CODE) only resolves on the
 * device where it was created. The encoded link (#go64=...) carries the
 * destination inside itself, works anywhere, is not shorter, and always
 * shows a warning page naming the destination before redirecting. */
export const SHORTLINK_STORE_KEY = 'vorhand-tools:shortlinks';
const ALIAS_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export function makeAliasCode(length = 6, randInt = cryptoRandomInt) {
  let code = '';
  for (let i = 0; i < length; i++) code += ALIAS_ALPHABET[randInt(ALIAS_ALPHABET.length)];
  return code;
}
export function validateAliasCode(code) {
  const clean = String(code || '').trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,30}$/.test(clean)) {
    throw new Error('Alias codes are 2-31 characters: lowercase letters, digits and hyphens.');
  }
  return clean;
}
export function validateShortTarget(urlString) {
  let url;
  try { url = new URL(String(urlString || '').trim()); } catch { throw new Error('Enter a full link starting with https://'); }
  if (!/^https?:$/.test(url.protocol)) {
    throw new Error(`Refusing "${url.protocol}" links — only http/https destinations are allowed.`);
  }
  return url.toString();
}
export function loadShortlinks(storage) {
  try {
    const parsed = JSON.parse((storage || globalThis.localStorage)?.getItem(SHORTLINK_STORE_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}
export function saveShortlinks(store, storage) {
  try { (storage || globalThis.localStorage)?.setItem(SHORTLINK_STORE_KEY, JSON.stringify(store)); } catch { /* private mode */ }
}
export function createShortlink(store, target, code, randInt = cryptoRandomInt) {
  const cleanTarget = validateShortTarget(target);
  let alias = code ? validateAliasCode(code) : makeAliasCode(6, randInt);
  if (!code) { let guard = 0; while (store[alias] && guard++ < 50) alias = makeAliasCode(6, randInt); }
  if (store[alias] && store[alias] !== cleanTarget) {
    throw new Error(`Alias "${alias}" already points somewhere else on this device. Pick another code.`);
  }
  return { code: alias, target: cleanTarget, store: { ...store, [alias]: cleanTarget } };
}
export function resolveShortlink(store, code) {
  const target = store?.[String(code || '').trim().toLowerCase()];
  if (!target) return null;
  try { return validateShortTarget(target); } catch { return null; }
}
export function encodeGoLink(target) {
  const clean = validateShortTarget(target);
  return bytesToBase64(utf8Bytes(clean)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeGoLink(encoded) {
  const decoded = utf8Decode(base64ToBytes(String(encoded || '').trim()));
  return validateShortTarget(decoded);
}

/* ================= 189. Docker run ⇄ Compose converter ================= */

export function shellSplit(command) {
  const tokens = [];
  let current = ''; let quote = null; let escaped = false; let has = false;
  const s = String(command || '').replace(/\\\r?\n/g, ' ');
  for (const ch of s) {
    if (escaped) { current += ch; escaped = false; has = true; continue; }
    if (ch === '\\' && quote !== "'") { escaped = true; continue; }
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
      has = true;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; has = true; continue; }
    if (/\s/.test(ch)) {
      if (has || current) { tokens.push(current); current = ''; has = false; }
      continue;
    }
    current += ch; has = true;
  }
  if (quote) throw new Error(`Unclosed ${quote} quote in the command.`);
  if (has || current) tokens.push(current);
  return tokens;
}
const DOCKER_VALUE_FLAGS = {
  '-p': 'ports', '--publish': 'ports', '-v': 'volumes', '--volume': 'volumes',
  '-e': 'environment', '--env': 'environment', '--env-file': 'env_file',
  '--name': 'container_name', '--restart': 'restart', '--network': 'network_mode',
  '--net': 'network_mode', '-u': 'user', '--user': 'user', '-w': 'working_dir',
  '--workdir': 'working_dir', '--entrypoint': 'entrypoint', '-l': 'labels',
  '--label': 'labels', '--hostname': 'hostname', '--add-host': 'extra_hosts',
  '--dns': 'dns', '--memory': 'mem_limit', '-m': 'mem_limit', '--cpus': 'cpus',
  '--platform': 'platform', '--pull': 'pull_policy', '--stop-timeout': 'stop_grace_period',
  '--cap-add': 'cap_add', '--cap-drop': 'cap_drop', '--device': 'devices',
  '--expose': 'expose', '--log-driver': 'logging_driver', '--health-cmd': 'healthcheck_test',
  '-h': 'hostname',
};
const DOCKER_BOOL_FLAGS = {
  '-d': 'detach', '--detach': 'detach', '-i': 'stdin_open', '--interactive': 'stdin_open',
  '-t': 'tty', '--tty': 'tty', '--privileged': 'privileged', '--rm': 'rm',
  '--read-only': 'read_only', '--init': 'init',
};
export function parseDockerRun(command) {
  const tokens = shellSplit(command);
  let i = 0;
  if (tokens[i] === 'sudo') i++;
  if (tokens[i] !== 'docker') throw new Error('Command should start with "docker run".');
  i++;
  if (tokens[i] === 'container') i++;
  if (tokens[i] !== 'run') throw new Error('Command should start with "docker run".');
  i++;
  const svc = {
    ports: [], volumes: [], environment: [], labels: [], extra_hosts: [], dns: [],
    cap_add: [], cap_drop: [], devices: [], expose: [], env_file: [], warnings: [],
  };
  let image = null;
  const commandParts = [];
  const pushValue = (key, value) => {
    if (Array.isArray(svc[key])) svc[key].push(value);
    else svc[key] = value;
  };
  for (; i < tokens.length; i++) {
    const token = tokens[i];
    if (image) { commandParts.push(token); continue; }
    if (token === '--') { i++; if (tokens[i]) image = tokens[i]; continue; }
    if (!token.startsWith('-') || token === '-') { image = token; continue; }
    const eq = token.indexOf('=');
    const flag = eq > -1 ? token.slice(0, eq) : token;
    const inlineValue = eq > -1 ? token.slice(eq + 1) : null;
    // Combined short bools like -dit / -it.
    if (/^-[dit]+$/.test(token)) {
      for (const ch of token.slice(1)) svc[DOCKER_BOOL_FLAGS['-' + ch]] = true;
      continue;
    }
    if (flag in DOCKER_BOOL_FLAGS && inlineValue === null) { svc[DOCKER_BOOL_FLAGS[flag]] = true; continue; }
    if (flag in DOCKER_VALUE_FLAGS) {
      const value = inlineValue !== null ? inlineValue : tokens[++i];
      if (value === undefined) throw new Error(`Flag ${flag} needs a value.`);
      pushValue(DOCKER_VALUE_FLAGS[flag], value);
      continue;
    }
    // Short flag with attached value: -p8080:80, -eKEY=val, -v/data:/data.
    const short = token.slice(0, 2);
    if (short in DOCKER_VALUE_FLAGS && token.length > 2) {
      pushValue(DOCKER_VALUE_FLAGS[short], token.slice(2).replace(/^=/, ''));
      continue;
    }
    svc.warnings.push(`Unknown flag ${flag} was kept as a comment — check it manually.`);
    if (inlineValue === null && tokens[i + 1] && !tokens[i + 1].startsWith('-')) {
      svc.warnings[svc.warnings.length - 1] += ` (value: ${tokens[++i]})`;
    }
  }
  if (!image) throw new Error('No image found in the docker run command.');
  svc.image = image;
  if (commandParts.length) svc.command = commandParts;
  return svc;
}
const yamlQuote = (v) => {
  const s = String(v);
  return /^[A-Za-z0-9_.\/:@-]+$/.test(s) && !/^\d+:\d+$/.test(s) ? s : `'${s.replace(/'/g, "''")}'`;
};
export function dockerRunToCompose(command, serviceName) {
  const svc = parseDockerRun(command);
  const fallbackName = (svc.container_name || svc.image.split('/').pop().split(':')[0] || 'app')
    .toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  const name = (serviceName || fallbackName || 'app').trim() || 'app';
  const lines = ['services:', `  ${name}:`, `    image: ${yamlQuote(svc.image)}`];
  const scalar = (key, value) => { if (value !== undefined && value !== '') lines.push(`    ${key}: ${yamlQuote(value)}`); };
  const list = (key, values) => {
    if (values?.length) { lines.push(`    ${key}:`); values.forEach((v) => lines.push(`      - ${yamlQuote(v)}`)); }
  };
  scalar('container_name', svc.container_name);
  scalar('restart', svc.restart);
  scalar('network_mode', svc.network_mode);
  scalar('user', svc.user);
  scalar('working_dir', svc.working_dir);
  scalar('hostname', svc.hostname);
  scalar('platform', svc.platform);
  scalar('pull_policy', svc.pull_policy);
  scalar('mem_limit', svc.mem_limit);
  if (svc.cpus) lines.push(`    cpus: ${svc.cpus}`);
  if (svc.privileged) lines.push('    privileged: true');
  if (svc.read_only) lines.push('    read_only: true');
  if (svc.stdin_open) lines.push('    stdin_open: true');
  if (svc.tty) lines.push('    tty: true');
  if (svc.init) lines.push('    init: true');
  list('ports', svc.ports);
  list('expose', svc.expose);
  list('volumes', svc.volumes);
  list('environment', svc.environment);
  list('env_file', svc.env_file);
  list('labels', svc.labels);
  list('extra_hosts', svc.extra_hosts);
  list('dns', svc.dns);
  list('cap_add', svc.cap_add);
  list('cap_drop', svc.cap_drop);
  list('devices', svc.devices);
  if (svc.entrypoint) lines.push(`    entrypoint: ${yamlQuote(svc.entrypoint)}`);
  if (svc.command?.length) {
    lines.push(`    command: [${svc.command.map((c) => JSON.stringify(c)).join(', ')}]`);
  }
  if (svc.logging_driver) lines.push('    logging:', `      driver: ${yamlQuote(svc.logging_driver)}`);
  if (svc.healthcheck_test) {
    lines.push('    healthcheck:', `      test: ["CMD-SHELL", ${JSON.stringify(svc.healthcheck_test)}]`);
  }
  for (const warning of svc.warnings) lines.push(`    # ⚠ ${warning}`);
  if (svc.rm) lines.push('    # note: --rm has no Compose equivalent (containers are removed by `docker compose down`)');
  if (svc.detach) lines.push('    # note: -d (detached) is `docker compose up -d`');
  return { yaml: lines.join('\n') + '\n', service: svc, name };
}
// Minimal YAML subset reader for the reverse direction: one service,
// scalar keys and "- item" lists, inline [a, b] lists, quoted strings.
export function parseComposeService(yaml) {
  const lines = String(yaml || '').split('\n');
  let inServices = false; let serviceName = null; let serviceIndent = null;
  const svc = {};
  let currentKey = null;
  const unquote = (s) => {
    s = s.trim();
    if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
    if (s.startsWith('"') && s.endsWith('"')) { try { return JSON.parse(s); } catch { return s.slice(1, -1); } }
    return s;
  };
  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+#.*$/, '');
    if (!line.trim()) continue;
    const indent = line.match(/^\s*/)[0].length;
    const text = line.trim();
    if (indent === 0) { inServices = text === 'services:'; currentKey = null; continue; }
    if (!inServices) continue;
    if (serviceName === null) {
      const m = text.match(/^([\w-]+):$/);
      if (m) { serviceName = m[1]; serviceIndent = indent; }
      continue;
    }
    if (indent <= serviceIndent) break; // second service — only the first is converted
    const item = text.match(/^-\s+(.*)$/);
    if (item && currentKey) {
      if (!Array.isArray(svc[currentKey])) svc[currentKey] = [];
      svc[currentKey].push(unquote(item[1]));
      continue;
    }
    const kv = text.match(/^([\w-]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, rest] = kv;
    if (indent > serviceIndent + 2 && currentKey && typeof svc[currentKey] === 'object' && !Array.isArray(svc[currentKey])) {
      svc[currentKey][key] = unquote(rest);
      continue;
    }
    currentKey = key;
    if (!rest) { svc[key] = []; continue; } // list or nested map follows; fixed up below
    if (rest.startsWith('[') && rest.endsWith(']')) {
      svc[key] = rest.slice(1, -1).split(',').map((s) => unquote(s)).filter(Boolean);
    } else svc[key] = unquote(rest);
  }
  for (const key of Object.keys(svc)) {
    if (Array.isArray(svc[key]) && svc[key].length === 0) delete svc[key];
  }
  if (!serviceName || !svc.image) throw new Error('Could not find a service with an image: in that Compose YAML.');
  return { name: serviceName, service: svc };
}
const shellQuote = (v) => (/^[A-Za-z0-9_.\/:@%+=,-]+$/.test(String(v)) ? String(v) : `'${String(v).replace(/'/g, "'\\''")}'`);
export function composeToDockerRun(yaml) {
  const { name, service: svc } = parseComposeService(yaml);
  const parts = ['docker', 'run', '-d'];
  const flag = (f, v) => { if (v !== undefined && v !== '') parts.push(f, shellQuote(v)); };
  const flags = (f, values) => { (Array.isArray(values) ? values : values ? [values] : []).forEach((v) => parts.push(f, shellQuote(v))); };
  flag('--name', svc.container_name || name);
  flag('--restart', svc.restart);
  flag('--network', svc.network_mode);
  flag('-u', svc.user);
  flag('-w', svc.working_dir);
  flag('--hostname', svc.hostname);
  flag('--platform', svc.platform);
  if (String(svc.privileged) === 'true') parts.push('--privileged');
  if (String(svc.read_only) === 'true') parts.push('--read-only');
  if (String(svc.stdin_open) === 'true') parts.push('-i');
  if (String(svc.tty) === 'true') parts.push('-t');
  flags('-p', svc.ports);
  flags('--expose', svc.expose);
  flags('-v', svc.volumes);
  if (Array.isArray(svc.environment)) flags('-e', svc.environment);
  else if (svc.environment && typeof svc.environment === 'object') {
    flags('-e', Object.entries(svc.environment).map(([k, v]) => `${k}=${v}`));
  }
  flags('--env-file', svc.env_file);
  flags('-l', svc.labels);
  flags('--add-host', svc.extra_hosts);
  flags('--dns', svc.dns);
  flags('--cap-add', svc.cap_add);
  flags('--cap-drop', svc.cap_drop);
  flags('--device', svc.devices);
  flag('--entrypoint', Array.isArray(svc.entrypoint) ? svc.entrypoint.join(' ') : svc.entrypoint);
  parts.push(shellQuote(svc.image));
  if (Array.isArray(svc.command)) parts.push(...svc.command.map(shellQuote));
  else if (svc.command) parts.push(...shellSplit(svc.command).map(shellQuote));
  return { command: parts.join(' '), name };
}

/* ================= 191. BIP39 mnemonic generator / checker ================= */

// The official BIP39 English wordlist (2,048 words), from bitcoin/bips
// bip-0039/english.txt. The BIP39 specification and wordlists are MIT
// licensed; see THIRD-PARTY-NOTICES.md for attribution.
export const BIP39_WORDS = 'abandon ability able about above absent absorb abstract absurd abuse access accident account accuse achieve acid acoustic acquire across act action actor actress actual adapt add addict address adjust admit adult advance advice aerobic affair afford afraid again age agent agree ahead aim air airport aisle alarm album alcohol alert alien all alley allow almost alone alpha already also alter always amateur amazing among amount amused analyst anchor ancient anger angle angry animal ankle announce annual another answer antenna antique anxiety any apart apology appear apple approve april arch arctic area arena argue arm armed armor army around arrange arrest arrive arrow art artefact artist artwork ask aspect assault asset assist assume asthma athlete atom attack attend attitude attract auction audit august aunt author auto autumn average avocado avoid awake aware away awesome awful awkward axis baby bachelor bacon badge bag balance balcony ball bamboo banana banner bar barely bargain barrel base basic basket battle beach bean beauty because become beef before begin behave behind believe below belt bench benefit best betray better between beyond bicycle bid bike bind biology bird birth bitter black blade blame blanket blast bleak bless blind blood blossom blouse blue blur blush board boat body boil bomb bone bonus book boost border boring borrow boss bottom bounce box boy bracket brain brand brass brave bread breeze brick bridge brief bright bring brisk broccoli broken bronze broom brother brown brush bubble buddy budget buffalo build bulb bulk bullet bundle bunker burden burger burst bus business busy butter buyer buzz cabbage cabin cable cactus cage cake call calm camera camp can canal cancel candy cannon canoe canvas canyon capable capital captain car carbon card cargo carpet carry cart case cash casino castle casual cat catalog catch category cattle caught cause caution cave ceiling celery cement census century cereal certain chair chalk champion change chaos chapter charge chase chat cheap check cheese chef cherry chest chicken chief child chimney choice choose chronic chuckle chunk churn cigar cinnamon circle citizen city civil claim clap clarify claw clay clean clerk clever click client cliff climb clinic clip clock clog close cloth cloud clown club clump cluster clutch coach coast coconut code coffee coil coin collect color column combine come comfort comic common company concert conduct confirm congress connect consider control convince cook cool copper copy coral core corn correct cost cotton couch country couple course cousin cover coyote crack cradle craft cram crane crash crater crawl crazy cream credit creek crew cricket crime crisp critic crop cross crouch crowd crucial cruel cruise crumble crunch crush cry crystal cube culture cup cupboard curious current curtain curve cushion custom cute cycle dad damage damp dance danger daring dash daughter dawn day deal debate debris decade december decide decline decorate decrease deer defense define defy degree delay deliver demand demise denial dentist deny depart depend deposit depth deputy derive describe desert design desk despair destroy detail detect develop device devote diagram dial diamond diary dice diesel diet differ digital dignity dilemma dinner dinosaur direct dirt disagree discover disease dish dismiss disorder display distance divert divide divorce dizzy doctor document dog doll dolphin domain donate donkey donor door dose double dove draft dragon drama drastic draw dream dress drift drill drink drip drive drop drum dry duck dumb dune during dust dutch duty dwarf dynamic eager eagle early earn earth easily east easy echo ecology economy edge edit educate effort egg eight either elbow elder electric elegant element elephant elevator elite else embark embody embrace emerge emotion employ empower empty enable enact end endless endorse enemy energy enforce engage engine enhance enjoy enlist enough enrich enroll ensure enter entire entry envelope episode equal equip era erase erode erosion error erupt escape essay essence estate eternal ethics evidence evil evoke evolve exact example excess exchange excite exclude excuse execute exercise exhaust exhibit exile exist exit exotic expand expect expire explain expose express extend extra eye eyebrow fabric face faculty fade faint faith fall false fame family famous fan fancy fantasy farm fashion fat fatal father fatigue fault favorite feature february federal fee feed feel female fence festival fetch fever few fiber fiction field figure file film filter final find fine finger finish fire firm first fiscal fish fit fitness fix flag flame flash flat flavor flee flight flip float flock floor flower fluid flush fly foam focus fog foil fold follow food foot force forest forget fork fortune forum forward fossil foster found fox fragile frame frequent fresh friend fringe frog front frost frown frozen fruit fuel fun funny furnace fury future gadget gain galaxy gallery game gap garage garbage garden garlic garment gas gasp gate gather gauge gaze general genius genre gentle genuine gesture ghost giant gift giggle ginger giraffe girl give glad glance glare glass glide glimpse globe gloom glory glove glow glue goat goddess gold good goose gorilla gospel gossip govern gown grab grace grain grant grape grass gravity great green grid grief grit grocery group grow grunt guard guess guide guilt guitar gun gym habit hair half hammer hamster hand happy harbor hard harsh harvest hat have hawk hazard head health heart heavy hedgehog height hello helmet help hen hero hidden high hill hint hip hire history hobby hockey hold hole holiday hollow home honey hood hope horn horror horse hospital host hotel hour hover hub huge human humble humor hundred hungry hunt hurdle hurry hurt husband hybrid ice icon idea identify idle ignore ill illegal illness image imitate immense immune impact impose improve impulse inch include income increase index indicate indoor industry infant inflict inform inhale inherit initial inject injury inmate inner innocent input inquiry insane insect inside inspire install intact interest into invest invite involve iron island isolate issue item ivory jacket jaguar jar jazz jealous jeans jelly jewel job join joke journey joy judge juice jump jungle junior junk just kangaroo keen keep ketchup key kick kid kidney kind kingdom kiss kit kitchen kite kitten kiwi knee knife knock know lab label labor ladder lady lake lamp language laptop large later latin laugh laundry lava law lawn lawsuit layer lazy leader leaf learn leave lecture left leg legal legend leisure lemon lend length lens leopard lesson letter level liar liberty library license life lift light like limb limit link lion liquid list little live lizard load loan lobster local lock logic lonely long loop lottery loud lounge love loyal lucky luggage lumber lunar lunch luxury lyrics machine mad magic magnet maid mail main major make mammal man manage mandate mango mansion manual maple marble march margin marine market marriage mask mass master match material math matrix matter maximum maze meadow mean measure meat mechanic medal media melody melt member memory mention menu mercy merge merit merry mesh message metal method middle midnight milk million mimic mind minimum minor minute miracle mirror misery miss mistake mix mixed mixture mobile model modify mom moment monitor monkey monster month moon moral more morning mosquito mother motion motor mountain mouse move movie much muffin mule multiply muscle museum mushroom music must mutual myself mystery myth naive name napkin narrow nasty nation nature near neck need negative neglect neither nephew nerve nest net network neutral never news next nice night noble noise nominee noodle normal north nose notable note nothing notice novel now nuclear number nurse nut oak obey object oblige obscure observe obtain obvious occur ocean october odor off offer office often oil okay old olive olympic omit once one onion online only open opera opinion oppose option orange orbit orchard order ordinary organ orient original orphan ostrich other outdoor outer output outside oval oven over own owner oxygen oyster ozone pact paddle page pair palace palm panda panel panic panther paper parade parent park parrot party pass patch path patient patrol pattern pause pave payment peace peanut pear peasant pelican pen penalty pencil people pepper perfect permit person pet phone photo phrase physical piano picnic picture piece pig pigeon pill pilot pink pioneer pipe pistol pitch pizza place planet plastic plate play please pledge pluck plug plunge poem poet point polar pole police pond pony pool popular portion position possible post potato pottery poverty powder power practice praise predict prefer prepare present pretty prevent price pride primary print priority prison private prize problem process produce profit program project promote proof property prosper protect proud provide public pudding pull pulp pulse pumpkin punch pupil puppy purchase purity purpose purse push put puzzle pyramid quality quantum quarter question quick quit quiz quote rabbit raccoon race rack radar radio rail rain raise rally ramp ranch random range rapid rare rate rather raven raw razor ready real reason rebel rebuild recall receive recipe record recycle reduce reflect reform refuse region regret regular reject relax release relief rely remain remember remind remove render renew rent reopen repair repeat replace report require rescue resemble resist resource response result retire retreat return reunion reveal review reward rhythm rib ribbon rice rich ride ridge rifle right rigid ring riot ripple risk ritual rival river road roast robot robust rocket romance roof rookie room rose rotate rough round route royal rubber rude rug rule run runway rural sad saddle sadness safe sail salad salmon salon salt salute same sample sand satisfy satoshi sauce sausage save say scale scan scare scatter scene scheme school science scissors scorpion scout scrap screen script scrub sea search season seat second secret section security seed seek segment select sell seminar senior sense sentence series service session settle setup seven shadow shaft shallow share shed shell sheriff shield shift shine ship shiver shock shoe shoot shop short shoulder shove shrimp shrug shuffle shy sibling sick side siege sight sign silent silk silly silver similar simple since sing siren sister situate six size skate sketch ski skill skin skirt skull slab slam sleep slender slice slide slight slim slogan slot slow slush small smart smile smoke smooth snack snake snap sniff snow soap soccer social sock soda soft solar soldier solid solution solve someone song soon sorry sort soul sound soup source south space spare spatial spawn speak special speed spell spend sphere spice spider spike spin spirit split spoil sponsor spoon sport spot spray spread spring spy square squeeze squirrel stable stadium staff stage stairs stamp stand start state stay steak steel stem step stereo stick still sting stock stomach stone stool story stove strategy street strike strong struggle student stuff stumble style subject submit subway success such sudden suffer sugar suggest suit summer sun sunny sunset super supply supreme sure surface surge surprise surround survey suspect sustain swallow swamp swap swarm swear sweet swift swim swing switch sword symbol symptom syrup system table tackle tag tail talent talk tank tape target task taste tattoo taxi teach team tell ten tenant tennis tent term test text thank that theme then theory there they thing this thought three thrive throw thumb thunder ticket tide tiger tilt timber time tiny tip tired tissue title toast tobacco today toddler toe together toilet token tomato tomorrow tone tongue tonight tool tooth top topic topple torch tornado tortoise toss total tourist toward tower town toy track trade traffic tragic train transfer trap trash travel tray treat tree trend trial tribe trick trigger trim trip trophy trouble truck true truly trumpet trust truth try tube tuition tumble tuna tunnel turkey turn turtle twelve twenty twice twin twist two type typical ugly umbrella unable unaware uncle uncover under undo unfair unfold unhappy uniform unique unit universe unknown unlock until unusual unveil update upgrade uphold upon upper upset urban urge usage use used useful useless usual utility vacant vacuum vague valid valley valve van vanish vapor various vast vault vehicle velvet vendor venture venue verb verify version very vessel veteran viable vibrant vicious victory video view village vintage violin virtual virus visa visit visual vital vivid vocal voice void volcano volume vote voyage wage wagon wait walk wall walnut want warfare warm warrior wash wasp waste water wave way wealth weapon wear weasel weather web wedding weekend weird welcome west wet whale what wheat wheel when where whip whisper wide width wife wild will win window wine wing wink winner winter wire wisdom wise wish witness wolf woman wonder wood wool word work world worry worth wrap wreck wrestle wrist write wrong yard year yellow you young youth zebra zero zone zoo'.split(' ');
const BIP39_INDEX = new Map(BIP39_WORDS.map((w, i) => [w, i]));

export function bip39FromEntropy(entropy) {
  const bytes = entropy instanceof Uint8Array ? entropy : new Uint8Array(entropy);
  if (![16, 20, 24, 28, 32].includes(bytes.length)) {
    throw new Error('Entropy must be 128, 160, 192, 224 or 256 bits (16-32 bytes).');
  }
  const checksumBits = (bytes.length * 8) / 32;
  const hash = sha256Bytes(bytes);
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  bits += hash[0].toString(2).padStart(8, '0').slice(0, checksumBits);
  const words = [];
  for (let i = 0; i < bits.length; i += 11) words.push(BIP39_WORDS[parseInt(bits.slice(i, i + 11), 2)]);
  return words.join(' ');
}
export function bip39Generate(strengthBits = 128, randBytes) {
  if (![128, 160, 192, 224, 256].includes(strengthBits)) {
    throw new Error('Strength must be 128, 160, 192, 224 or 256 bits.');
  }
  return bip39FromEntropy(randomBytes(strengthBits / 8, randBytes));
}
export function bip39Validate(phrase) {
  const words = String(phrase || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const problems = [];
  if (![12, 15, 18, 21, 24].includes(words.length)) {
    problems.push(`A BIP39 phrase has 12, 15, 18, 21 or 24 words; this has ${words.length}.`);
  }
  const unknown = words.filter((w) => !BIP39_INDEX.has(w));
  if (unknown.length) problems.push(`Not in the BIP39 English wordlist: ${[...new Set(unknown)].join(', ')}`);
  let entropyHex = '';
  if (!problems.length) {
    const bits = words.map((w) => BIP39_INDEX.get(w).toString(2).padStart(11, '0')).join('');
    const checksumBits = bits.length / 33;
    const entropyBits = bits.slice(0, bits.length - checksumBits);
    const givenChecksum = bits.slice(bits.length - checksumBits);
    const entropy = new Uint8Array(entropyBits.length / 8);
    for (let i = 0; i < entropy.length; i++) entropy[i] = parseInt(entropyBits.slice(i * 8, i * 8 + 8), 2);
    const expected = sha256Bytes(entropy)[0].toString(2).padStart(8, '0').slice(0, checksumBits);
    if (givenChecksum !== expected) {
      problems.push('Checksum word does not match — a word is wrong or out of order.');
    } else entropyHex = bytesToHex(entropy);
  }
  return { valid: problems.length === 0, words, wordCount: words.length, entropyHex, problems };
}

/* ================= 192. RSA key pair generator (WebCrypto) ================= */

export function pemEncode(label, bytes) {
  const b64 = bytesToBase64(bytes);
  const lines = b64.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
}
export async function generateRsaKeyPair({ bits = 2048, usage = 'oaep' } = {}) {
  if (![2048, 3072, 4096].includes(bits)) throw new Error('Key size must be 2048, 3072 or 4096 bits.');
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('WebCrypto is not available in this browser/context (needs https or localhost).');
  const algorithm = usage === 'sign'
    ? { name: 'RSASSA-PKCS1-v1_5', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }
    : { name: 'RSA-OAEP', modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
  const usages = usage === 'sign' ? ['sign', 'verify'] : ['encrypt', 'decrypt'];
  const pair = await subtle.generateKey(algorithm, true, usages);
  const spki = new Uint8Array(await subtle.exportKey('spki', pair.publicKey));
  const pkcs8 = new Uint8Array(await subtle.exportKey('pkcs8', pair.privateKey));
  const fingerprint = bytesToHex(sha256Bytes(spki)).replace(/(.{2})/g, '$1:').slice(0, -1).toUpperCase();
  return {
    bits,
    usage,
    publicPem: pemEncode('PUBLIC KEY', spki),
    privatePem: pemEncode('PRIVATE KEY', pkcs8),
    fingerprint,
  };
}

/* ================= 194. X.509 certificate parser (hand-written ASN.1) ================= */

function readTlv(bytes, offset) {
  if (offset >= bytes.length) throw new Error(`Unexpected end of data at offset ${offset}.`);
  const first = bytes[offset];
  const tagClass = first >> 6;
  const constructed = Boolean(first & 0x20);
  let tag = first & 0x1f;
  let pos = offset + 1;
  if (tag === 0x1f) {
    tag = 0;
    let b;
    do {
      if (pos >= bytes.length) throw new Error(`Truncated tag at offset ${offset}.`);
      b = bytes[pos++];
      tag = tag * 128 + (b & 0x7f);
    } while (b & 0x80);
  }
  if (pos >= bytes.length) throw new Error(`Truncated length at offset ${offset}.`);
  let length = bytes[pos++];
  if (length & 0x80) {
    const count = length & 0x7f;
    if (count === 0) throw new Error(`Indefinite length at offset ${offset} is not valid DER.`);
    if (count > 4 || pos + count > bytes.length) throw new Error(`Bad length at offset ${offset}.`);
    length = 0;
    for (let i = 0; i < count; i++) length = length * 256 + bytes[pos++];
  }
  if (pos + length > bytes.length) throw new Error(`Truncated value at offset ${offset} (needs ${length} bytes).`);
  return {
    tagClass, constructed, tag, headerLength: pos - offset, length,
    start: offset, valueStart: pos, end: pos + length,
    value: bytes.subarray(pos, pos + length),
  };
}
function readChildren(bytes, node) {
  const children = [];
  let pos = node.valueStart;
  while (pos < node.end) {
    const child = readTlv(bytes, pos);
    children.push(child);
    pos = child.end;
  }
  return children;
}
function decodeOid(value) {
  if (!value.length) return '';
  const parts = [Math.floor(value[0] / 40), value[0] % 40];
  let acc = 0;
  for (let i = 1; i < value.length; i++) {
    acc = acc * 128 + (value[i] & 0x7f);
    if (!(value[i] & 0x80)) { parts.push(acc); acc = 0; }
  }
  return parts.join('.');
}
const OID_NAMES = {
  '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.9': 'street',
  '2.5.4.10': 'O', '2.5.4.11': 'OU', '2.5.4.5': 'serialNumber', '2.5.4.17': 'postalCode',
  '1.2.840.113549.1.9.1': 'emailAddress', '0.9.2342.19200300.100.1.25': 'DC',
  '0.9.2342.19200300.100.1.1': 'UID',
  '1.2.840.113549.1.1.1': 'RSA', '1.2.840.10045.2.1': 'EC', '1.3.101.112': 'Ed25519',
  '1.3.101.113': 'Ed448', '1.2.840.10040.4.1': 'DSA',
  '1.2.840.113549.1.1.11': 'SHA256withRSA', '1.2.840.113549.1.1.12': 'SHA384withRSA',
  '1.2.840.113549.1.1.13': 'SHA512withRSA', '1.2.840.113549.1.1.5': 'SHA1withRSA',
  '1.2.840.113549.1.1.10': 'RSASSA-PSS',
  '1.2.840.10045.4.3.2': 'ECDSA-with-SHA256', '1.2.840.10045.4.3.3': 'ECDSA-with-SHA384',
  '1.2.840.10045.4.3.4': 'ECDSA-with-SHA512', '1.2.840.10045.4.1': 'ECDSA-with-SHA1',
  '1.2.840.10045.3.1.7': 'P-256', '1.3.132.0.34': 'P-384', '1.3.132.0.35': 'P-521',
  '2.5.29.17': 'subjectAltName', '2.5.29.19': 'basicConstraints', '2.5.29.15': 'keyUsage',
  '2.5.29.37': 'extKeyUsage', '2.5.29.14': 'subjectKeyIdentifier',
  '2.5.29.35': 'authorityKeyIdentifier', '2.5.29.31': 'crlDistributionPoints',
  '1.3.6.1.5.5.7.1.1': 'authorityInfoAccess', '2.5.29.32': 'certificatePolicies',
};
function decodeAsn1String(node) {
  const v = node.value;
  if (node.tag === 30) { // BMPString UTF-16BE
    let out = '';
    for (let i = 0; i + 1 < v.length; i += 2) out += String.fromCharCode(v[i] * 256 + v[i + 1]);
    return out;
  }
  if (node.tag === 28) { // UniversalString UTF-32BE (rare)
    let out = '';
    for (let i = 0; i + 3 < v.length; i += 4) out += String.fromCodePoint(v[i + 2] * 256 + v[i + 3]);
    return out;
  }
  return utf8Decode(v); // UTF8/Printable/IA5/Teletex (approx.)/Visible
}
function parseDn(bytes, node) {
  const parts = [];
  for (const rdn of readChildren(bytes, node)) {
    for (const atv of readChildren(bytes, rdn)) {
      const [oidNode, valueNode] = readChildren(bytes, atv);
      const oid = decodeOid(oidNode.value);
      parts.push({ oid, name: OID_NAMES[oid] || oid, value: decodeAsn1String(valueNode) });
    }
  }
  return { parts, text: parts.map((p) => `${p.name}=${p.value}`).join(', ') };
}
function parseAsn1Time(node) {
  const s = utf8Decode(node.value);
  let m;
  if (node.tag === 23) { // UTCTime YYMMDDHHMMSSZ
    m = s.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{4})?$/);
    if (!m) return { raw: s, iso: '' };
    const year = Number(m[1]) < 50 ? 2000 + Number(m[1]) : 1900 + Number(m[1]);
    return { raw: s, iso: new Date(Date.UTC(year, +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))).toISOString() };
  }
  m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?/); // GeneralizedTime
  if (!m) return { raw: s, iso: '' };
  return { raw: s, iso: new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))).toISOString() };
}
export function pemToBytes(input) {
  const s = String(input || '').trim();
  const pem = s.match(/-----BEGIN [^-]+-----([\s\S]*?)-----END [^-]+-----/);
  if (pem) return base64ToBytes(pem[1]);
  if (/^[0-9a-f\s:_-]+$/i.test(s) && s.replace(/\W/g, '').length % 2 === 0) return hexToBytes(s);
  return base64ToBytes(s); // bare base64 DER
}
export function parseX509(input) {
  const bytes = input instanceof Uint8Array ? input : pemToBytes(input);
  const cert = readTlv(bytes, 0);
  if (cert.tag !== 16 || !cert.constructed) throw new Error('Not an X.509 certificate (outer SEQUENCE missing).');
  const [tbs, sigAlgNode] = readChildren(bytes, cert);
  if (!tbs) throw new Error('Certificate has no TBSCertificate.');
  const fields = readChildren(bytes, tbs);
  let idx = 0;
  let version = 1;
  if (fields[0].tagClass === 2 && fields[0].tag === 0) {
    const inner = readTlv(bytes, fields[0].valueStart);
    version = (inner.value[inner.value.length - 1] || 0) + 1;
    idx = 1;
  }
  const serialNode = fields[idx++];
  const serialHex = bytesToHex(serialNode.value).toUpperCase().replace(/^00(?=[0-9A-F]{2})/, '');
  idx++; // tbs signature algorithm (same as outer)
  const issuer = parseDn(bytes, fields[idx++]);
  const validity = readChildren(bytes, fields[idx++]);
  const notBefore = parseAsn1Time(validity[0]);
  const notAfter = parseAsn1Time(validity[1]);
  const subject = parseDn(bytes, fields[idx++]);
  const spki = fields[idx++];
  const [spkiAlg, spkiBits] = readChildren(bytes, spki);
  const keyOid = decodeOid(readChildren(bytes, spkiAlg)[0].value);
  let keyDetail = OID_NAMES[keyOid] || keyOid;
  try {
    if (keyOid === '1.2.840.113549.1.1.1') {
      const rsaSeq = readTlv(bytes, spkiBits.valueStart + 1); // skip unused-bits byte
      const modulus = readChildren(bytes, rsaSeq)[0];
      const modulusBytes = modulus.value[0] === 0 ? modulus.value.length - 1 : modulus.value.length;
      keyDetail = `RSA ${modulusBytes * 8}-bit`;
    } else if (keyOid === '1.2.840.10045.2.1') {
      const params = readChildren(bytes, spkiAlg)[1];
      if (params && params.tag === 6) keyDetail = `EC ${OID_NAMES[decodeOid(params.value)] || decodeOid(params.value)}`;
    }
  } catch { /* keep generic key type */ }
  // Optional [1]/[2] unique ids, then [3] extensions.
  const extensions = [];
  const san = [];
  let isCa = null;
  for (; idx < fields.length; idx++) {
    const node = fields[idx];
    if (node.tagClass !== 2 || node.tag !== 3) continue;
    const extSeq = readTlv(bytes, node.valueStart);
    for (const ext of readChildren(bytes, extSeq)) {
      const parts = readChildren(bytes, ext);
      const oid = decodeOid(parts[0].value);
      const valueNode = parts[parts.length - 1];
      extensions.push({ oid, name: OID_NAMES[oid] || oid, critical: parts.length === 3 });
      try {
        if (oid === '2.5.29.17') {
          const names = readTlv(valueNode.value, 0);
          for (const gn of readChildren(valueNode.value, names)) {
            const kinds = { 1: 'email', 2: 'DNS', 6: 'URI', 7: 'IP' };
            let value = utf8Decode(gn.value);
            if (gn.tag === 7) value = gn.value.length === 4 ? [...gn.value].join('.') : bytesToHex(gn.value);
            san.push({ type: kinds[gn.tag] || `type ${gn.tag}`, value });
          }
        }
        if (oid === '2.5.29.19') {
          const bc = readTlv(valueNode.value, 0);
          const bcChildren = readChildren(valueNode.value, bc);
          isCa = bcChildren.length > 0 && bcChildren[0].tag === 1 && bcChildren[0].value[0] !== 0;
        }
      } catch { /* extension listed even if its value is not decoded */ }
    }
  }
  const sigOid = sigAlgNode ? decodeOid(readChildren(bytes, sigAlgNode)[0].value) : '';
  const now = Date.now();
  const fingerprint = bytesToHex(sha256Bytes(bytes)).replace(/(.{2})/g, '$1:').slice(0, -1).toUpperCase();
  return {
    version,
    serialHex,
    issuer: issuer.text,
    subject: subject.text,
    subjectParts: subject.parts,
    issuerParts: issuer.parts,
    notBefore: notBefore.iso || notBefore.raw,
    notAfter: notAfter.iso || notAfter.raw,
    expired: notAfter.iso ? now > Date.parse(notAfter.iso) : null,
    notYetValid: notBefore.iso ? now < Date.parse(notBefore.iso) : null,
    selfSignedName: issuer.text === subject.text,
    keyType: keyDetail,
    signatureAlgorithm: OID_NAMES[sigOid] || sigOid,
    san,
    extensions,
    isCa,
    fingerprintSha256: fingerprint,
    derBytes: bytes.length,
  };
}

/* ================= 195. CBOR / BSON / MessagePack decoder ================= */

function binaryInputToBytes(input, encoding = 'auto') {
  const s = String(input || '').trim();
  if (!s) throw new Error('Paste hex or base64 data first.');
  if (encoding === 'hex') return hexToBytes(s);
  if (encoding === 'base64') return base64ToBytes(s);
  if (/^(0x)?[0-9a-f\s:_-]+$/i.test(s) && s.replace(/0x/gi, '').replace(/\W/g, '').length % 2 === 0) {
    return hexToBytes(s);
  }
  return base64ToBytes(s);
}
const jsonSafe = (value) => JSON.parse(JSON.stringify(value, (k, v) => {
  if (typeof v === 'bigint') return v.toString();
  if (v instanceof Uint8Array) return { $bytes: bytesToHex(v) };
  return v;
}));

export function decodeCbor(bytes) {
  let pos = 0;
  const fail = (msg, at = pos) => { throw new Error(`CBOR: ${msg} at offset ${at}.`); };
  const read = (count) => {
    if (pos + count > bytes.length) fail(`unexpected end (wanted ${count} more bytes)`);
    const slice = bytes.subarray(pos, pos + count);
    pos += count;
    return slice;
  };
  const readUint = (count) => {
    let v = 0n;
    for (const b of read(count)) v = v * 256n + BigInt(b);
    return v;
  };
  function argument(info, at) {
    if (info < 24) return BigInt(info);
    if (info === 24) return readUint(1);
    if (info === 25) return readUint(2);
    if (info === 26) return readUint(4);
    if (info === 27) return readUint(8);
    if (info === 31) return null; // indefinite
    fail(`reserved additional information ${info}`, at);
  }
  function halfFloat(bits) {
    const sign = bits & 0x8000 ? -1 : 1;
    const exp = (bits >> 10) & 0x1f;
    const frac = bits & 0x3ff;
    if (exp === 0) return sign * (frac / 1024) * 2 ** -14;
    if (exp === 31) return frac ? NaN : sign * Infinity;
    return sign * (1 + frac / 1024) * 2 ** (exp - 15);
  }
  function item(depth) {
    if (depth > 100) fail('nesting too deep');
    const at = pos;
    const initial = read(1)[0];
    const major = initial >> 5;
    const info = initial & 0x1f;
    if (major === 7) {
      if (info < 20) return { $simple: info };
      if (info === 20) return false;
      if (info === 21) return true;
      if (info === 22) return null;
      if (info === 23) return { $undefined: true };
      if (info === 24) return { $simple: read(1)[0] };
      if (info === 25) { const b = read(2); return halfFloat(b[0] * 256 + b[1]); }
      if (info === 26) return new DataView(read(4).slice().buffer).getFloat32(0);
      if (info === 27) return new DataView(read(8).slice().buffer).getFloat64(0);
      if (info === 31) fail('unexpected "break" outside indefinite-length item', at);
      fail(`reserved simple value ${info}`, at);
    }
    const arg = argument(info, at);
    const count = arg === null ? null : Number(arg);
    if (count !== null && major >= 2 && major <= 5 && count > bytes.length + 1) fail(`declared length ${count} exceeds the data`, at);
    switch (major) {
      case 0: return arg <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(arg) : arg;
      case 1: { const v = -1n - arg; return v >= BigInt(Number.MIN_SAFE_INTEGER) ? Number(v) : v; }
      case 2: case 3: {
        let chunks;
        if (count === null) {
          chunks = [];
          for (;;) {
            if (pos >= bytes.length) fail('unterminated indefinite string', at);
            if (bytes[pos] === 0xff) { pos++; break; }
            const chunk = item(depth + 1);
            chunks.push(major === 2 ? chunk.$bytes : chunk);
          }
          if (major === 3) return chunks.join('');
          return { $bytes: chunks.join('') };
        }
        const raw = read(count);
        return major === 2 ? { $bytes: bytesToHex(raw), $text: printableText(raw) } : utf8Decode(raw);
      }
      case 4: {
        const arr = [];
        if (count === null) {
          for (;;) {
            if (pos >= bytes.length) fail('unterminated indefinite array', at);
            if (bytes[pos] === 0xff) { pos++; break; }
            arr.push(item(depth + 1));
          }
        } else for (let i = 0; i < count; i++) arr.push(item(depth + 1));
        return arr;
      }
      case 5: {
        const obj = {};
        const put = () => {
          const key = item(depth + 1);
          const value = item(depth + 1);
          obj[typeof key === 'string' || typeof key === 'number' ? String(key) : JSON.stringify(jsonSafe(key))] = value;
        };
        if (count === null) {
          for (;;) {
            if (pos >= bytes.length) fail('unterminated indefinite map', at);
            if (bytes[pos] === 0xff) { pos++; break; }
            put();
          }
        } else for (let i = 0; i < count; i++) put();
        return obj;
      }
      case 6: {
        const inner = item(depth + 1);
        if (count === 1 && typeof inner === 'number') return { $datetime: new Date(inner * 1000).toISOString(), $epoch: inner };
        if (count === 0 && typeof inner === 'string') return { $datetime: inner };
        return { $tag: count, $value: inner };
      }
      default: fail(`unknown major type ${major}`, at);
    }
  }
  const value = item(0);
  return { value: jsonSafe(value), bytesRead: pos, trailingBytes: bytes.length - pos };
}
function printableText(bytes) {
  const text = utf8Decode(bytes);
  return /^[\x20-\x7e\s]*$/.test(text) ? text : undefined;
}

export function decodeMsgPack(bytes) {
  let pos = 0;
  const fail = (msg, at = pos) => { throw new Error(`MessagePack: ${msg} at offset ${at}.`); };
  const read = (count) => {
    if (pos + count > bytes.length) fail(`unexpected end (wanted ${count} more bytes)`);
    const slice = bytes.subarray(pos, pos + count);
    pos += count;
    return slice;
  };
  const view = (count) => new DataView(read(count).slice().buffer);
  function str(count) { return utf8Decode(read(count)); }
  function bin(count) { const raw = read(count); return { $bytes: bytesToHex(raw), $text: printableText(raw) }; }
  function ext(count) {
    const type = read(1)[0];
    const signedType = type > 127 ? type - 256 : type;
    const raw = read(count);
    if (signedType === -1 && (count === 4 || count === 8 || count === 12)) {
      // Timestamp extension.
      let seconds; let nanos = 0;
      if (count === 4) seconds = new DataView(raw.slice().buffer).getUint32(0);
      else if (count === 8) {
        const v = new DataView(raw.slice().buffer).getBigUint64(0);
        nanos = Number(v >> 34n); seconds = Number(v & ((1n << 34n) - 1n));
      } else {
        const dv = new DataView(raw.slice().buffer);
        nanos = dv.getUint32(0); seconds = Number(dv.getBigInt64(4));
      }
      return { $timestamp: new Date(seconds * 1000 + nanos / 1e6).toISOString() };
    }
    return { $ext: signedType, $bytes: bytesToHex(raw) };
  }
  function item(depth) {
    if (depth > 100) fail('nesting too deep');
    const at = pos;
    const b = read(1)[0];
    if (b <= 0x7f) return b;
    if (b >= 0xe0) return b - 256;
    if ((b & 0xf0) === 0x80) return map(b & 0x0f, depth);
    if ((b & 0xf0) === 0x90) return array(b & 0x0f, depth);
    if ((b & 0xe0) === 0xa0) return str(b & 0x1f);
    switch (b) {
      case 0xc0: return null;
      case 0xc1: fail('0xc1 is never used in MessagePack', at); break;
      case 0xc2: return false;
      case 0xc3: return true;
      case 0xc4: return bin(read(1)[0]);
      case 0xc5: return bin(view(2).getUint16(0));
      case 0xc6: return bin(view(4).getUint32(0));
      case 0xc7: return ext(read(1)[0]);
      case 0xc8: return ext(view(2).getUint16(0));
      case 0xc9: return ext(view(4).getUint32(0));
      case 0xca: return view(4).getFloat32(0);
      case 0xcb: return view(8).getFloat64(0);
      case 0xcc: return read(1)[0];
      case 0xcd: return view(2).getUint16(0);
      case 0xce: return view(4).getUint32(0);
      case 0xcf: { const v = view(8).getBigUint64(0); return v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v; }
      case 0xd0: return view(1).getInt8(0);
      case 0xd1: return view(2).getInt16(0);
      case 0xd2: return view(4).getInt32(0);
      case 0xd3: { const v = view(8).getBigInt64(0); return v >= BigInt(Number.MIN_SAFE_INTEGER) ? Number(v) : v; }
      case 0xd4: return ext(1);
      case 0xd5: return ext(2);
      case 0xd6: return ext(4);
      case 0xd7: return ext(8);
      case 0xd8: return ext(16);
      case 0xd9: return str(read(1)[0]);
      case 0xda: return str(view(2).getUint16(0));
      case 0xdb: return str(view(4).getUint32(0));
      case 0xdc: return array(view(2).getUint16(0), depth);
      case 0xdd: return array(view(4).getUint32(0), depth);
      case 0xde: return map(view(2).getUint16(0), depth);
      case 0xdf: return map(view(4).getUint32(0), depth);
      default: fail(`unknown type byte 0x${b.toString(16)}`, at);
    }
  }
  function array(count, depth) {
    if (count > bytes.length + 1) fail(`declared array length ${count} exceeds the data`);
    return Array.from({ length: count }, () => item(depth + 1));
  }
  function map(count, depth) {
    if (count > bytes.length + 1) fail(`declared map length ${count} exceeds the data`);
    const obj = {};
    for (let i = 0; i < count; i++) {
      const key = item(depth + 1);
      obj[typeof key === 'string' || typeof key === 'number' ? String(key) : JSON.stringify(jsonSafe(key))] = item(depth + 1);
    }
    return obj;
  }
  const value = item(0);
  return { value: jsonSafe(value), bytesRead: pos, trailingBytes: bytes.length - pos };
}

export function decodeBson(bytes) {
  const fail = (msg, at) => { throw new Error(`BSON: ${msg} at offset ${at}.`); };
  function document(offset, depth) {
    if (depth > 100) fail('nesting too deep', offset);
    if (offset + 5 > bytes.length) fail('document too short', offset);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const length = dv.getInt32(offset, true);
    if (length < 5 || offset + length > bytes.length) fail(`bad document length ${length}`, offset);
    const end = offset + length;
    if (bytes[end - 1] !== 0) fail('document does not end with 0x00', end - 1);
    const obj = {};
    let pos = offset + 4;
    const cstring = (at) => {
      let stop = at;
      while (stop < end && bytes[stop] !== 0) stop++;
      if (stop >= end) fail('unterminated key string', at);
      return { text: utf8Decode(bytes.subarray(at, stop)), next: stop + 1 };
    };
    while (pos < end - 1) {
      const typeAt = pos;
      const type = bytes[pos++];
      const { text: key, next } = cstring(pos);
      pos = next;
      const need = (count) => { if (pos + count > end) fail('unexpected end of document', pos); };
      switch (type) {
        case 0x01: need(8); obj[key] = dv.getFloat64(pos, true); pos += 8; break;
        case 0x02: case 0x0d: case 0x0e: {
          need(4);
          const len = dv.getInt32(pos, true);
          if (len < 1 || pos + 4 + len > end) fail('bad string length', pos);
          obj[key] = utf8Decode(bytes.subarray(pos + 4, pos + 4 + len - 1));
          pos += 4 + len;
          break;
        }
        case 0x03: { const sub = document(pos, depth + 1); obj[key] = sub.value; pos = sub.next; break; }
        case 0x04: {
          const sub = document(pos, depth + 1);
          obj[key] = Object.keys(sub.value).sort((a, b) => Number(a) - Number(b)).map((k) => sub.value[k]);
          pos = sub.next;
          break;
        }
        case 0x05: {
          need(5);
          const len = dv.getInt32(pos, true);
          const subtype = bytes[pos + 4];
          if (len < 0 || pos + 5 + len > end) fail('bad binary length', pos);
          let raw = bytes.subarray(pos + 5, pos + 5 + len);
          if (subtype === 0x02 && len >= 4) raw = raw.subarray(4); // old binary wraps its own length
          obj[key] = subtype === 0x04 && raw.length === 16
            ? { $uuid: `${bytesToHex(raw.subarray(0, 4))}-${bytesToHex(raw.subarray(4, 6))}-${bytesToHex(raw.subarray(6, 8))}-${bytesToHex(raw.subarray(8, 10))}-${bytesToHex(raw.subarray(10))}` }
            : { $bytes: bytesToHex(raw), $subtype: subtype, $text: printableText(raw) };
          pos += 5 + len;
          break;
        }
        case 0x06: obj[key] = { $undefined: true }; break;
        case 0x07: need(12); obj[key] = { $oid: bytesToHex(bytes.subarray(pos, pos + 12)) }; pos += 12; break;
        case 0x08: need(1); obj[key] = bytes[pos] !== 0; pos += 1; break;
        case 0x09: need(8); obj[key] = { $date: new Date(Number(dv.getBigInt64(pos, true))).toISOString() }; pos += 8; break;
        case 0x0a: obj[key] = null; break;
        case 0x0b: {
          const pattern = cstring(pos);
          const options = cstring(pattern.next);
          obj[key] = { $regex: pattern.text, $options: options.text };
          pos = options.next;
          break;
        }
        case 0x0c: { // dbPointer: string + 12 bytes
          need(4);
          const len = dv.getInt32(pos, true);
          obj[key] = { $dbPointer: utf8Decode(bytes.subarray(pos + 4, pos + 4 + len - 1)), $oid: bytesToHex(bytes.subarray(pos + 4 + len, pos + 4 + len + 12)) };
          pos += 4 + len + 12;
          break;
        }
        case 0x0f: { // code with scope
          need(4);
          const total = dv.getInt32(pos, true);
          if (total < 14 || pos + total > end) fail('bad code-with-scope length', pos);
          const strLen = dv.getInt32(pos + 4, true);
          const code = utf8Decode(bytes.subarray(pos + 8, pos + 8 + strLen - 1));
          const scope = document(pos + 8 + strLen, depth + 1);
          obj[key] = { $code: code, $scope: scope.value };
          pos += total;
          break;
        }
        case 0x10: need(4); obj[key] = dv.getInt32(pos, true); pos += 4; break;
        case 0x11: need(8); obj[key] = { $timestamp: { increment: dv.getUint32(pos, true), time: dv.getUint32(pos + 4, true) } }; pos += 8; break;
        case 0x12: { need(8); const v = dv.getBigInt64(pos, true); obj[key] = v >= BigInt(Number.MIN_SAFE_INTEGER) && v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v; pos += 8; break; }
        case 0x13: need(16); obj[key] = { $decimal128: bytesToHex(bytes.subarray(pos, pos + 16)) }; pos += 16; break;
        case 0xff: obj[key] = { $minKey: true }; break;
        case 0x7f: obj[key] = { $maxKey: true }; break;
        default: fail(`unknown element type 0x${type.toString(16)}`, typeAt);
      }
    }
    return { value: obj, next: end };
  }
  const { value, next } = document(0, 0);
  return { value: jsonSafe(value), bytesRead: next, trailingBytes: bytes.length - next };
}

export function decodeBinaryFormat(format, input, encoding = 'auto') {
  const bytes = binaryInputToBytes(input, encoding);
  if (bytes.length > 1024 * 1024) throw new Error('Input is over 1 MB — trim it down first.');
  const decoders = { cbor: decodeCbor, bson: decodeBson, msgpack: decodeMsgPack };
  if (format !== 'auto' && decoders[format]) {
    return { format, ...decoders[format](bytes), totalBytes: bytes.length };
  }
  // Auto: try each and keep the one that consumes the input cleanly.
  const attempts = [];
  for (const [name, decode] of Object.entries(decoders)) {
    try {
      const result = decode(bytes);
      attempts.push({ format: name, ...result, totalBytes: bytes.length });
    } catch (err) {
      attempts.push({ format: name, error: err.message });
    }
  }
  const clean = attempts.filter((a) => !a.error && a.trailingBytes === 0);
  if (clean.length) return { ...clean[0], alsoTried: attempts.map((a) => a.format + (a.error ? ' ✗' : ' ✓')).join(', ') };
  const partial = attempts.filter((a) => !a.error).sort((a, b) => a.trailingBytes - b.trailingBytes);
  if (partial.length) return { ...partial[0], alsoTried: attempts.map((a) => a.format + (a.error ? ' ✗' : ' ✓')).join(', ') };
  throw new Error('Could not decode as CBOR, BSON or MessagePack. ' + attempts.map((a) => a.error).join(' '));
}

/* ================= 197. Layered encoding detector (Magic-lite) ================= */

const COMMON_WORDS = [' the ', ' and ', 'hello', 'world', 'password', 'secret', 'flag', 'http',
  'https', 'true', 'false', 'null', 'name', 'user', 'admin', 'welcome', 'please', 'thank',
  'this', 'that', 'with', 'from', 'your', 'have', 'will', 'shalom', 'lazer', 'vorhand'];
export function readabilityScore(text) {
  const s = String(text || '');
  if (!s) return -100;
  let printable = 0;
  for (const ch of s) {
    const code = ch.codePointAt(0);
    if ((code >= 32 && code < 127) || code === 10 || code === 13 || code === 9 || code > 160) printable++;
  }
  let score = (printable / s.length) * 60;
  const lower = ' ' + s.toLowerCase() + ' ';
  for (const word of COMMON_WORDS) if (lower.includes(word)) score += 12;
  if (/^[\[{]/.test(s.trim())) { try { JSON.parse(s); score += 30; } catch { /* not JSON */ } }
  if (/^https?:\/\//i.test(s.trim())) score += 20;
  if (/^[a-z][a-z' ]{8,}$/i.test(s.trim())) score += 10; // plain sentence-ish
  const spaces = (s.match(/ /g) || []).length;
  if (spaces > 0 && s.length / (spaces + 1) < 12) score += 8;
  return Math.round(score * 10) / 10;
}
export function rot13(text) {
  return String(text).replace(/[a-z]/gi, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
  });
}
function magicCandidates(text) {
  const s = text.trim();
  const out = [];
  const compact = s.replace(/\s/g, '');
  if (/^[A-Za-z0-9+/=_-]+$/.test(compact) && compact.length >= 8 && compact.length % 4 !== 1
    && /[A-Za-z]/.test(compact) && (/[+/=_-]/.test(compact) || compact.length % 4 === 0)) {
    try {
      const decoded = utf8Decode(base64ToBytes(compact));
      if (decoded && decoded !== s) out.push({ via: 'base64 decode', text: decoded });
    } catch { /* not base64 */ }
  }
  if (/^(0x)?[0-9a-f\s]+$/i.test(s) && s.replace(/0x/gi, '').replace(/\s/g, '').length >= 8
    && s.replace(/0x/gi, '').replace(/\s/g, '').length % 2 === 0) {
    try {
      const decoded = utf8Decode(hexToBytes(s));
      if (decoded && decoded !== s) out.push({ via: 'hex decode', text: decoded });
    } catch { /* not hex */ }
  }
  if (/%[0-9a-f]{2}/i.test(s)) {
    try {
      const decoded = decodeURIComponent(s.replace(/\+/g, ' '));
      if (decoded !== s) out.push({ via: 'URL decode', text: decoded });
    } catch { /* bad escapes */ }
  }
  if (/[a-z]/i.test(s)) {
    const rotated = rot13(s);
    if (rotated !== s) out.push({ via: 'ROT13', text: rotated });
    const reversed = [...s].reverse().join('');
    if (reversed !== s) out.push({ via: 'reverse', text: reversed });
  }
  return out;
}
// Breadth-first search over decode layers, scored by readability. Caps
// keep it instant and honest: it reports the chain it found, or says the
// input already looks like plain text / nothing scored better.
export function magicLite(input, { maxDepth = 6, maxSize = 20000 } = {}) {
  const start = String(input || '');
  if (!start.trim()) throw new Error('Paste something encoded first.');
  if (start.length > maxSize) throw new Error(`Input is over ${maxSize.toLocaleString()} characters — Magic-lite caps its search there.`);
  const startScore = readabilityScore(start);
  let best = { chain: [], text: start, score: startScore };
  const seen = new Set([start]);
  let frontier = [{ chain: [], text: start, score: startScore }];
  for (let depth = 0; depth < maxDepth && frontier.length; depth++) {
    const next = [];
    for (const node of frontier) {
      for (const candidate of magicCandidates(node.text)) {
        if (candidate.text.length > maxSize || seen.has(candidate.text)) continue;
        seen.add(candidate.text);
        const score = readabilityScore(candidate.text);
        const entry = { chain: [...node.chain, candidate.via], text: candidate.text, score };
        next.push(entry);
        // Prefer higher score; on ties prefer the shorter chain.
        if (score > best.score + 2 || (score > best.score && entry.chain.length < best.chain.length)) best = entry;
      }
    }
    // Keep the search bounded: follow only the most promising branches.
    frontier = next.sort((a, b) => b.score - a.score).slice(0, 12);
    if (best.score >= 95 && best.chain.length) break;
  }
  return {
    input: start,
    inputScore: startScore,
    chain: best.chain,
    output: best.text,
    outputScore: best.score,
    decoded: best.chain.length > 0,
  };
}

/* ================= 188. Smart Paste detector ================= */

// Clean-room "paste anything, get routed to the right tool" detection.
// Each hit names existing hub tools by id so the UI can deep-link them.
export function detectPaste(input) {
  const raw = String(input || '');
  const text = raw.trim();
  const hits = [];
  const add = (type, label, confidence, detail, tools) => hits.push({ type, label, confidence, detail, tools });
  if (!text) return hits;

  if (/-----BEGIN (CERTIFICATE|PUBLIC KEY|PRIVATE KEY|RSA PRIVATE KEY|EC PRIVATE KEY)-----/.test(text)) {
    const kind = text.match(/BEGIN ([^-]+)-----/)[1].trim();
    add('pem', `PEM block (${kind})`, 99,
      kind === 'CERTIFICATE' ? 'An X.509 certificate in PEM armour.' : 'A cryptographic key in PEM armour. Never share a private key.',
      kind === 'CERTIFICATE' ? ['x509-certificate-parser'] : ['rsa-key-pair-generator', 'hash-and-checksum-generator-file-and-text']);
  }
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(text)) {
    add('jwt', 'JSON Web Token (JWT)', 98, 'Three base64url parts separated by dots, starting with the usual {"alg"… header.',
      ['jwt-decoder-and-inspector', 'jwt-signer-hs256-verifier-client-side']);
  }
  if (/^[{\[]/.test(text)) {
    try {
      const parsed = JSON.parse(text);
      add('json', Array.isArray(parsed) ? 'JSON array' : 'JSON object', 97,
        `Valid JSON (${Array.isArray(parsed) ? parsed.length + ' items' : Object.keys(parsed).length + ' keys'}).`,
        ['json-formatter-validator-and-minifier', 'json-path-and-query-tester', 'json-schema-and-typescript-zod-interface-generator']);
    } catch { /* not JSON */ }
  }
  const ibanCandidate = text.replace(/[\s-]/g, '').toUpperCase();
  if (/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(ibanCandidate) && validateIban(ibanCandidate).mod97 === 1) {
    const info = validateIban(ibanCandidate);
    add('iban', `IBAN (${info.country}${info.countryName ? ' — ' + info.countryName : ''})`, 96,
      info.valid ? 'Checksum (mod-97) and length both check out.' : 'Checksum checks out; see the parser for length notes.',
      ['iban-validator-and-parser']);
  }
  if (/^https?:\/\//i.test(text) || /^www\.[^\s]+\.[a-z]{2,}/i.test(text)) {
    let host = '';
    try { host = new URL(/^www\./i.test(text) ? 'https://' + text : text).hostname; } catch { /* ignore */ }
    const unwrapped = (() => { try { return unwrapRedirect(text); } catch { return null; } })();
    if (unwrapped?.wrapped) {
      add('redirect-url', 'Redirect / SafeLinks wrapper', 94,
        `Wraps the real destination ${unwrapped.finalHost} via ${unwrapped.chain[1].via}.`,
        ['outlook-safelinks-redirect-decoder', 'link-cleaner-and-local-shortener']);
    } else {
      add('url', `Web link${host ? ' (' + host + ')' : ''}`, 92,
        'A URL. Clean tracking off it, shorten it locally, or inspect its parts.',
        ['link-cleaner-and-local-shortener', 'url-parser-and-query-string-builder', 'url-tracker-and-utm-parameter-stripper', 'qr-barcode-generator']);
    }
  }
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(text)) {
    add('email', 'Email address', 90, 'Looks like an email address.',
      ['email-osint-and-domain-gravatar-pivot-tool', 'vcard-vcf-contact-qr-and-file-generator']);
  }
  if (/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text) || /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+/i.test(text)
    || /^hsla?\(/i.test(text)) {
    add('colour', 'Colour value', 90, 'A CSS colour (hex/rgb/hsl).',
      ['color-picker-contrast-checker-and-palette-generator', 'image-color-palette-extractor']);
  }
  const coord = text.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (coord && Math.abs(Number(coord[1])) <= 90 && Math.abs(Number(coord[2])) <= 180 && /\./.test(text)) {
    add('coordinates', 'Latitude / longitude', 88,
      `${coord[1]}, ${coord[2]} — also encodable as geohash ${geohashEncode(Number(coord[1]), Number(coord[2]), 9)}.`,
      ['geohash-converter', 'reverse-geolocation-and-coordinate-format-converter', 'jewish-zmanim-calculator']);
  }
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text)) {
    add('uuid', 'UUID', 95, `Version ${text[14]} UUID.`, ['uuid-ulid-nanoid-bulk-generator', 'hash-and-checksum-generator-file-and-text']);
  }
  if (/^(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?$/.test(text) && text.split(/[./]/).every((p) => Number(p) <= 255)) {
    add('ipv4', 'IPv4 address' + (text.includes('/') ? ' / CIDR' : ''), 90, 'An IPv4 address or subnet.',
      ['ipv4-ipv6-subnet-and-cidr-calculator', 'ip-address-and-asn-osint-pivot-helper', 'subnet-vlan-and-ipv4-wildcard-binary-visualizer']);
  }
  if (/^[0-9a-f]{32}$/i.test(text)) add('hash', 'Possible MD5 hash (32 hex)', 70, '32 hex characters — MD5 length, or a plain hex string.', ['hash-and-checksum-generator-file-and-text', 'bcrypt-argon2-hash-format-inspector', 'layered-encoding-detector-magic-lite']);
  if (/^[0-9a-f]{40}$/i.test(text)) add('hash', 'Possible SHA-1 hash (40 hex)', 72, '40 hex characters — SHA-1 / git commit length.', ['hash-and-checksum-generator-file-and-text', 'bcrypt-argon2-hash-format-inspector']);
  if (/^[0-9a-f]{64}$/i.test(text)) add('hash', 'Possible SHA-256 hash (64 hex)', 74, '64 hex characters — SHA-256 length.', ['hash-and-checksum-generator-file-and-text', 'bcrypt-argon2-hash-format-inspector']);
  if (/^\$2[aby]\$\d{2}\$/.test(text) || /^\$argon2/.test(text)) {
    add('password-hash', 'bcrypt / Argon2 password hash', 96, 'A password hash in modular crypt format.',
      ['bcrypt-argon2-hash-format-inspector']);
  }
  const cronParts = text.split(/\s+/);
  if (cronParts.length === 5 && cronParts.every((p) => /^[\d*/,\-A-Za-z]+$/.test(p)) && /[*\/]/.test(text)) {
    add('cron', 'Cron expression', 80, 'Five fields — minute hour day month weekday.',
      ['cron-expression-parser-and-generator']);
  }
  if (/^docker\s+(container\s+)?run\s/.test(text)) {
    add('docker', 'docker run command', 95, 'Convert it to a Compose service (or back).',
      ['docker-run-to-compose-converter']);
  }
  if (/^services:\s*$/m.test(text) && /^\s+image:/m.test(text)) {
    add('compose', 'Docker Compose YAML', 88, 'A Compose file with at least one service image.',
      ['docker-run-to-compose-converter']);
  }
  if (/[\u0590-\u05FF]/.test(text)) {
    const hebrewCount = (text.match(/[\u0590-\u05FF]/g) || []).length;
    add('hebrew', 'Hebrew text', 85, `${hebrewCount} Hebrew letters detected.`,
      ['gematria-hebrew-inspector', 'hebrew-transliteration-helper', 'hebrew-keyboard-nikud-typer', 'siddur-daily-prayers-reader']);
  }
  const words = text.toLowerCase().split(/\s+/);
  if ([12, 15, 18, 21, 24].includes(words.length) && words.every((w) => BIP39_INDEX.has(w))) {
    const check = bip39Validate(text);
    add('bip39', 'Possible BIP39 seed phrase', check.valid ? 97 : 75,
      check.valid ? 'All words are in the BIP39 list and the checksum matches. Never share a real seed phrase with anyone.'
        : 'All words are in the BIP39 list but the checksum does not match.',
      ['bip39-mnemonic-generator-checker']);
  }
  if (/^[0-9bcdefghjkmnpqrstuvwxyz]{5,12}$/i.test(text) && /[0-9]/.test(text) && /[a-z]/i.test(text)) {
    try {
      const decoded = geohashDecode(text);
      add('geohash', 'Possible geohash', 55,
        `Decodes near ${decoded.lat.toFixed(4)}, ${decoded.lon.toFixed(4)} (could also just be a random code).`,
        ['geohash-converter']);
    } catch { /* not a geohash */ }
  }
  if (/^\d{10}(\d{3})?$/.test(text)) {
    const asDate = new Date(Number(text) * (text.length === 10 ? 1000 : 1));
    add('timestamp', 'Unix timestamp', 78, `That is ${asDate.toISOString()} (UTC).`,
      ['unix-timestamp-and-timezone-converter']);
  }
  if (/^[A-Za-z0-9+/=_-]{16,}$/.test(text.replace(/\s/g, '')) && !hits.some((h) => h.type === 'hash')) {
    try {
      const decoded = utf8Decode(base64ToBytes(text.replace(/\s/g, '')));
      if (readabilityScore(decoded) > 55) {
        add('base64', 'Base64-encoded text', 76, `Decodes to readable text: “${decoded.slice(0, 60)}${decoded.length > 60 ? '…' : ''}”`,
          ['base64-and-url-encoder-decoder', 'layered-encoding-detector-magic-lite']);
      }
    } catch { /* not base64 */ }
  }
  if (/^(?:0x)?[0-9a-f]{16,}$/i.test(text.replace(/\s/g, '')) && text.replace(/\s/g, '').length % 2 === 0
    && !hits.some((h) => h.type === 'hash')) {
    add('hex', 'Hex data', 60, 'Even-length hex — could be CBOR/BSON/MessagePack, a certificate, or plain bytes.',
      ['cbor-bson-messagepack-decoder', 'ascii-hex-binary-decimal-converter', 'layered-encoding-detector-magic-lite']);
  }
  if (!hits.length) {
    add('text', 'Plain text', 40, 'No special format detected — treat it as ordinary text.',
      ['word-counter', 'text-markdown-cleaner', 'case-converter', 'layered-encoding-detector-magic-lite']);
  }
  return hits.sort((a, b) => b.confidence - a.confidence);
}

/* ================= UI helpers (same conventions as other categories) ================= */

let mountSeq = 0;
const q = (root, s) => root.querySelector(s);
const qa = (root, s) => [...root.querySelectorAll(s)];
const val = (root, k) => q(root, `[data-field="${k}"]`)?.value ?? '';
const checked = (root, k) => Boolean(q(root, `[data-field="${k}"]`)?.checked);

function field(uid, key, label, inner, hint = '') {
  return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>${inner}`
    + (hint ? `<p class="field-hint">${esc(hint)}</p>` : '') + '</div>';
}
const textIn = (uid, key, label, value = '', extra = '', hint = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${esc(value)}" ${extra}>`, hint);
const numIn = (uid, key, label, value, extra = '', hint = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`, hint);
const areaIn = (uid, key, label, value = '', rows = 6, extra = '') => field(uid, key, label,
  `<textarea id="${uid}-${key}" class="textarea" data-field="${key}" rows="${rows}" ${extra}>${esc(value)}</textarea>`);
function selectIn(uid, key, label, options, value, hint = '') {
  const opts = options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return field(uid, key, label, `<select id="${uid}-${key}" class="select" data-field="${key}">${opts}</select>`, hint);
}
const checkIn = (key, label, isChecked = false) =>
  `<label class="check"><input type="checkbox" data-field="${key}"${isChecked ? ' checked' : ''}> ${esc(label)}</label>`;
const btn = (action, label, primary = false, extra = '') =>
  `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" data-action="${action}" ${extra}>${esc(label)}</button>`;
const btnRow = (buttons) => `<div class="row catm-btn-row">${buttons}</div>`;
const outputBox = (uid, label = 'Output (copy / download)', rows = 8, filename = '') => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output${filename ? ` data-filename="${esc(filename)}"` : ''} rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const previewBox = (label) => `<div class="field"><label>${esc(label)}</label><div class="catm-preview" data-preview aria-live="polite"></div></div>`;
const intro = (text) => `<p class="catm-note">${esc(text)}</p>`;
const setOutput = (root, text) => { const out = q(root, '[data-output]'); if (out) out.value = String(text ?? ''); };
const setPreview = (root, html) => { const box = q(root, '[data-preview]'); if (box) box.innerHTML = html; };
const statsHtml = (items) => `<div class="stats">${items.map(([l, v]) => `<div class="stat"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join('')}</div>`;

function makeCtx() {
  const timers = new Set();
  const cleanups = [];
  return {
    cancelled: false,
    every(ms, fn) { const id = setInterval(fn, ms); timers.add(id); return id; },
    after(ms, fn) { const id = setTimeout(fn, ms); timers.add(id); return id; },
    stop(id) { clearInterval(id); clearTimeout(id); timers.delete(id); },
    onCleanup(fn) { cleanups.push(fn); },
    cleanup() {
      this.cancelled = true;
      timers.forEach((id) => { clearInterval(id); clearTimeout(id); });
      timers.clear();
      cleanups.forEach((fn) => { try { fn(); } catch { /* ignore */ } });
      cleanups.length = 0;
    },
  };
}
function onAction(root, action, fn) {
  q(root, `[data-action="${action}"]`)?.addEventListener('click', fn);
}
function onInput(root, fn) {
  qa(root, '[data-field]').forEach((el) => {
    el.addEventListener('input', fn);
    el.addEventListener('change', fn);
  });
}
function beep(times = 3, frequency = 880) {
  try {
    const AudioCtor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    for (let i = 0; i < times; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = frequency;
      gain.gain.value = 0.15;
      osc.connect(gain);
      gain.connect(ctx.destination);
      const start = ctx.currentTime + i * 0.35;
      osc.start(start);
      osc.stop(start + 0.25);
    }
  } catch { /* sound is optional */ }
}

/* ---------- 186 decision button UI ---------- */
function mountDecision(root, h, uid, ctx) {
  root.innerHTML = intro('One big button. Cryptographic randomness (crypto.getRandomValues, no modulo bias) picks the answer — the shuffle animation is just theatre.')
    + `<div class="catm-decision" data-preview aria-live="polite"><span class="catm-decision-answer">?</span></div>`
    + btnRow(btn('decide', '🎲 Decide for me', true, 'class="btn btn-primary catm-big-btn"'))
    + selectIn(uid, 'mode', 'Answers', [
      ['yesnomaybe', 'Yes / No / Maybe (Maybe half as likely)'],
      ['yesno', 'Yes / No (50/50)'],
      ['custom', 'My own answers (below)'],
    ], 'yesnomaybe')
    + areaIn(uid, 'custom', 'Custom answers — one per line, optional weight like "Pizza | 3"', 'Pizza | 3\nSushi | 2\nCook at home', 4)
    + `<div class="catm-checks">${checkIn('magic8', 'Add a magic-8-ball phrase')}${checkIn('sound', 'Play a sound')}</div>`
    + btnRow(btn('copy', 'Copy result') + btn('share', 'Share result') + btn('clear-history', 'Clear history'))
    + previewBox('History (this visit only)')
    + outputBox(uid, 'Latest result (copy / download)', 2);
  // The big button needs the catm class merged, not a duplicate class attr.
  const decideBtn = q(root, '[data-action="decide"]');
  if (decideBtn) decideBtn.className = 'btn btn-primary catm-big-btn';
  const history = [];
  let lastResult = '';
  const renderHistory = () => {
    const boxes = qa(root, '[data-preview]');
    if (boxes[1]) {
      boxes[1].innerHTML = history.length
        ? `<ol class="catm-history">${history.map((item) => `<li>${esc(item)}</li>`).join('')}</ol>`
        : '<p class="muted">No decisions yet — tap the big button.</p>';
    }
  };
  renderHistory();
  onAction(root, 'decide', () => {
    let result;
    try {
      result = decideAnswer({
        mode: val(root, 'mode'), customText: val(root, 'custom'), magic8: checked(root, 'magic8'),
      });
    } catch (err) { h.setStatus(err.message, 'error'); return; }
    const display = q(root, '.catm-decision-answer');
    const labels = result.options.map((o) => o.label);
    let ticks = 0;
    const shuffle = ctx.every(70, () => {
      if (display) display.textContent = labels[cryptoRandomInt(labels.length)];
      if (++ticks >= 7) {
        ctx.stop(shuffle);
        if (display) {
          display.textContent = result.answer;
          display.classList.remove('catm-pop');
          void display.offsetWidth;
          display.classList.add('catm-pop');
        }
        lastResult = result.answer + (result.phrase ? ` — ${result.phrase}` : '');
        history.unshift(lastResult);
        renderHistory();
        setOutput(root, `Decision: ${lastResult}`);
        if (checked(root, 'sound')) beep(1, 660);
        h.setStatus(`The answer is ${result.answer} (about ${Math.round(result.chance * 100)}% chance).`, 'ok');
      }
    });
  });
  onAction(root, 'copy', () => {
    if (!lastResult) { h.setStatus('Tap Decide first.', 'error'); return; }
    h.copy(`Decision: ${lastResult}`);
  });
  onAction(root, 'share', async () => {
    if (!lastResult) { h.setStatus('Tap Decide first.', 'error'); return; }
    const text = `Decision: ${lastResult}`;
    if (navigator.share) {
      try { await navigator.share({ text }); } catch { /* user cancelled */ }
    } else h.copy(text);
  });
  onAction(root, 'clear-history', () => { history.length = 0; renderHistory(); });
}

/* ---------- 187 basic timer & stopwatch UI ---------- */
function mountTimer(root, h, uid, ctx) {
  root.innerHTML = intro('A plain kitchen timer and stopwatch with big buttons. Keep this tab open — closing it stops the timer. For Pomodoro cycles see tool 90; for several named timers at once see tool 91.')
    + `<div class="catm-clock" data-preview aria-live="polite">0:00</div>`
    + `<div class="catm-presets">${TIMER_PRESETS.map((p) => `<button type="button" class="btn catm-preset" data-preset="${p.seconds}">${p.label}</button>`).join('')}</div>`
    + textIn(uid, 'custom', 'Or type a time (minutes, 1:30, or 1h 5m 10s)', '5', 'inputmode="text"')
    + btnRow(btn('start-timer', '▶ Start timer', true) + btn('pause-timer', '⏸ Pause') + btn('reset-timer', '↺ Reset'))
    + `<div class="catm-checks">${checkIn('sound', 'Alarm sound when done', true)}`
    + `${checkIn('keepAwake', 'Keep screen awake while running', false)}`
    + `${checkIn('ring', 'Ring properly until I stop it (sound, vibration, notification)', true)}</div>`
    + selectIn(uid, 'alarmStyle', 'Alarm sound', [['classic', 'Classic bell'], ['chime', 'Soft chime'], ['urgent', 'Urgent beeps'], ['gentle', 'Gentle rise']], 'classic')
    + '<h3 class="catm-subhead">Stopwatch</h3>'
    + `<div class="catm-clock catm-clock-small" data-stopwatch aria-live="off">0:00.0</div>`
    + btnRow(btn('start-stopwatch', '▶ Start stopwatch', true) + btn('lap', '🏁 Lap') + btn('reset-stopwatch', '↺ Reset stopwatch'))
    + previewBox('Laps')
    + outputBox(uid, 'Summary (copy / download)', 4);
  const clock = q(root, '[data-preview]');
  const swClock = q(root, '[data-stopwatch]');
  let timerEnd = null; let timerRemaining = 0; let timerTick = null; let timerLabel = '';
  let swStart = null; let swAccumulated = 0; let swTick = null; const laps = [];
  let endWork = null; let wakeHeld = false;
  const renderLaps = () => {
    const boxes = qa(root, '[data-preview]');
    if (boxes[1]) {
      boxes[1].innerHTML = laps.length
        ? `<ol class="catm-history">${laps.map((lap, i) => `<li>Lap ${i + 1}: ${esc(formatClock(lap, { tenths: true }))}${i ? ` (+${esc(formatClock(lap - laps[i - 1], { tenths: true }))})` : ''}</li>`).join('')}</ol>`
        : '<p class="muted">No laps yet.</p>';
    }
  };
  renderLaps();
  const summary = () => setOutput(root, [
    timerLabel ? `Timer: ${timerLabel}` : '',
    laps.length ? `Stopwatch laps: ${laps.map((l) => formatClock(l, { tenths: true })).join(', ')}` : '',
  ].filter(Boolean).join('\n'));
  function stopTimerTick() { if (timerTick) { ctx.stop(timerTick); timerTick = null; } }
  function releaseGuards() {
    if (endWork) { endWork(); endWork = null; }
    if (wakeHeld) { wakeHeld = false; h.releaseWakeLock?.(); }
  }
  function startTimer(seconds) {
    stopTimerTick();
    releaseGuards();
    h.stopAlarm?.();
    endWork = h.beginWork?.(`Timer ${formatClock(seconds)}`) || null;
    if (checked(root, 'keepAwake')) { wakeHeld = true; h.acquireWakeLock?.(); }
    timerRemaining = seconds;
    timerEnd = Date.now() + seconds * 1000;
    timerLabel = formatClock(seconds);
    clock.textContent = formatClock(seconds);
    h.setStatus(`Timer running: ${timerLabel}.`, 'ok');
    timerTick = ctx.every(200, () => {
      const left = Math.max(0, (timerEnd - Date.now()) / 1000);
      timerRemaining = left;
      clock.textContent = formatClock(Math.ceil(left));
      if (left <= 0) {
        stopTimerTick();
        releaseGuards();
        clock.textContent = '0:00';
        h.setStatus('⏰ Time up!', 'ok');
        if (checked(root, 'ring') && h.alarm) {
          h.alarm({
            title: '⏰ Time up!',
            body: `Your ${timerLabel} timer has finished.`,
            style: val(root, 'alarmStyle') || 'classic',
            sound: checked(root, 'sound'),
            onSnooze: () => startTimer(60),
          });
        } else {
          if (checked(root, 'sound')) beep(4, 880);
          try { navigator.vibrate?.([200, 100, 200]); } catch { /* optional */ }
          h.notify?.('⏰ Time up!', `Your ${timerLabel} timer has finished.`);
        }
        summary();
      }
    });
    summary();
  }
  qa(root, '[data-preset]').forEach((button) => button.addEventListener('click', () => {
    q(root, '[data-field="custom"]').value = String(Number(button.dataset.preset) / 60);
    startTimer(Number(button.dataset.preset));
  }));
  onAction(root, 'start-timer', () => {
    try {
      const seconds = timerRemaining > 0 && !timerTick && timerEnd ? timerRemaining : parseTimerInput(val(root, 'custom'));
      if (seconds <= 0) throw new Error('Enter a time above zero.');
      startTimer(seconds);
    } catch (err) { h.setStatus(err.message, 'error'); }
  });
  onAction(root, 'pause-timer', () => {
    if (timerTick) {
      timerRemaining = Math.max(0, (timerEnd - Date.now()) / 1000);
      stopTimerTick();
      releaseGuards();
      clock.textContent = formatClock(Math.ceil(timerRemaining));
      h.setStatus(`Paused with ${formatClock(Math.ceil(timerRemaining))} left. Press Start timer to resume.`);
    }
  });
  onAction(root, 'reset-timer', () => {
    stopTimerTick(); releaseGuards(); h.stopAlarm?.();
    timerEnd = null; timerRemaining = 0; timerLabel = '';
    clock.textContent = '0:00'; h.setStatus('Timer reset.');
  });
  const onSnooze = () => startTimer(60);
  window.addEventListener?.('vorhand-snooze', onSnooze);
  ctx.onCleanup?.(() => { window.removeEventListener?.('vorhand-snooze', onSnooze); releaseGuards(); });
  const swElapsed = () => swAccumulated + (swStart ? (Date.now() - swStart) / 1000 : 0);
  onAction(root, 'start-stopwatch', (event) => {
    if (swStart) {
      swAccumulated = swElapsed();
      swStart = null;
      if (swTick) { ctx.stop(swTick); swTick = null; }
      event.target.textContent = '▶ Resume stopwatch';
      h.setStatus(`Stopwatch paused at ${formatClock(swAccumulated, { tenths: true })}.`);
    } else {
      swStart = Date.now();
      event.target.textContent = '⏸ Pause stopwatch';
      swTick = ctx.every(100, () => { swClock.textContent = formatClock(swElapsed(), { tenths: true }); });
      h.setStatus('Stopwatch running.', 'ok');
    }
  });
  onAction(root, 'lap', () => {
    const elapsed = swElapsed();
    if (elapsed <= 0) { h.setStatus('Start the stopwatch first.', 'error'); return; }
    laps.push(elapsed);
    renderLaps(); summary();
    h.setStatus(`Lap ${laps.length}: ${formatClock(elapsed, { tenths: true })}`, 'ok');
  });
  onAction(root, 'reset-stopwatch', () => {
    swStart = null; swAccumulated = 0; laps.length = 0;
    if (swTick) { ctx.stop(swTick); swTick = null; }
    swClock.textContent = '0:00.0';
    const startBtn = q(root, '[data-action="start-stopwatch"]');
    if (startBtn) startBtn.textContent = '▶ Start stopwatch';
    renderLaps(); summary();
  });
}

/* ---------- 188 smart paste UI ---------- */
function mountSmartPaste(root, h, uid) {
  root.innerHTML = intro('Paste anything — a link, JSON, a JWT, an IBAN, coordinates, Hebrew, a hash, a cron line — and this guesses what it is and links you to the right tool in the hub. Detection is local; nothing is sent anywhere.')
    + areaIn(uid, 'input', 'Paste anything here', 'GB29 NWBK 6016 1331 9268 19', 5, 'spellcheck="false"')
    + previewBox('What it looks like')
    + outputBox(uid, 'Detection summary (copy / download)', 6);
  const run = () => {
    const hits = detectPaste(val(root, 'input'));
    setPreview(root, hits.map((hit) => `<div class="catm-hit">
        <strong>${esc(hit.label)}</strong> <span class="chip">${hit.confidence}% match</span>
        <p>${esc(hit.detail)}</p>
        <p class="chip-row">${hit.tools.map((id) => `<a class="chip catm-tool-link" href="#${esc(id)}">Open ${esc(id.replace(/-/g, ' '))} →</a>`).join('')}</p>
      </div>`).join(''));
    setOutput(root, hits.map((hit) => `${hit.label} (${hit.confidence}%): ${hit.detail}\n  Tools: ${hit.tools.join(', ')}`).join('\n'));
  };
  onInput(root, run);
  run();
}

/* ---------- 189 docker UI ---------- */
function mountDocker(root, h, uid) {
  root.innerHTML = intro('Paste a docker run command to get a Compose service, or paste Compose YAML to get a docker run command back. Unknown flags are kept as warning comments, never silently dropped.')
    + selectIn(uid, 'direction', 'Direction', [
      ['run-to-compose', 'docker run → Compose YAML'],
      ['compose-to-run', 'Compose YAML → docker run'],
    ], 'run-to-compose')
    + areaIn(uid, 'input', 'Input', 'docker run -d --name web -p 8080:80 -v /srv/site:/usr/share/nginx/html:ro -e TZ=Europe/London --restart unless-stopped nginx:alpine', 5, 'spellcheck="false"')
    + textIn(uid, 'service', 'Service name (optional, run → Compose only)', '')
    + previewBox('Notes')
    + outputBox(uid, 'Converted output (copy / download)', 12, 'docker-compose.yml');
  const run = () => {
    try {
      if (val(root, 'direction') === 'run-to-compose') {
        const { yaml, service, name } = dockerRunToCompose(val(root, 'input'), val(root, 'service') || undefined);
        setOutput(root, yaml);
        setPreview(root, statsHtml([['service', name], ['image', service.image],
          ['ports', service.ports.length], ['volumes', service.volumes.length], ['env vars', service.environment.length]])
          + (service.warnings.length ? `<p class="warning">${service.warnings.map(esc).join('<br>')}</p>` : ''));
        h.setStatus('Converted to Compose YAML.', 'ok');
      } else {
        const { command, name } = composeToDockerRun(val(root, 'input'));
        setOutput(root, command);
        setPreview(root, statsHtml([['service', name]]) + '<p class="muted">Only the first service is converted; build:, depends_on: and networks: need manual handling.</p>');
        h.setStatus('Converted to a docker run command.', 'ok');
      }
    } catch (err) {
      setOutput(root, '');
      setPreview(root, `<p class="error">${esc(err.message)}</p>`);
      h.setStatus(err.message, 'error');
    }
  };
  onInput(root, run);
  run();
}

/* ---------- 190 IBAN UI ---------- */
function mountIban(root, h, uid) {
  root.innerHTML = intro('Checks an IBAN properly: country length table plus the mod-97 checksum, then splits out the bank/sort/account parts where that layout is standard. Positional parsing only — it does not look up the bank, and a valid checksum does not prove the account exists.')
    + textIn(uid, 'input', 'IBAN', 'GB29 NWBK 6016 1331 9268 19', 'spellcheck="false" autocomplete="off"')
    + previewBox('Result')
    + outputBox(uid, 'Parsed IBAN (copy / download)', 8);
  const run = () => {
    const result = validateIban(val(root, 'input'));
    if (!result.iban) { setPreview(root, '<p class="muted">Paste an IBAN.</p>'); setOutput(root, ''); return; }
    setPreview(root, statsHtml([
      ['valid', result.valid ? '✓ YES' : '✗ NO'],
      ['country', result.country + (result.countryName ? ` (${result.countryName})` : '')],
      ['length', `${result.length}${result.expectedLength ? ' / ' + result.expectedLength : ''}`],
      ['mod-97', result.mod97 === null ? '—' : String(result.mod97) + (result.mod97 === 1 ? ' ✓' : ' ✗')],
    ]) + (result.parts.length
      ? `<dl class="detail-list">${result.parts.map((p) => `<li><span class="detail-key">${esc(p.label.toUpperCase())}</span><span class="mono">${esc(p.value)}</span></li>`).join('')}</dl>`
      : '')
      + (result.problems.length ? `<p class="error">${result.problems.map(esc).join('<br>')}</p>` : '<p class="success">Checksum and length are correct.</p>'));
    setOutput(root, [
      `IBAN: ${result.formatted}`,
      `Valid: ${result.valid ? 'yes' : 'no'}`,
      `Country: ${result.country}${result.countryName ? ' (' + result.countryName + ')' : ''}`,
      `Check digits: ${result.checkDigits}`,
      ...result.parts.map((p) => `${p.label}: ${p.value}`),
      ...result.problems.map((p) => `Problem: ${p}`),
    ].join('\n'));
    h.setStatus(result.valid ? 'IBAN is valid (checksum + length).' : 'IBAN has problems — see the result.', result.valid ? 'ok' : 'error');
  };
  onInput(root, run);
  run();
}

/* ---------- 191 BIP39 UI ---------- */
function mountBip39(root, h, uid) {
  root.innerHTML = intro('⚠ A seed phrase is the master key to a wallet. Anyone who sees it can take everything. Generate only on a device you trust, ideally offline (download the offline pack, then switch on aeroplane mode), write it on paper, and never type a real phrase into any website — including this one. Checking here is local, but the habit is dangerous.')
    + selectIn(uid, 'strength', 'Phrase length', [
      ['128', '12 words (128-bit entropy)'], ['160', '15 words (160-bit)'],
      ['192', '18 words (192-bit)'], ['224', '21 words (224-bit)'],
      ['256', '24 words (256-bit entropy)'],
    ], '128')
    + btnRow(btn('generate', 'Generate a new phrase', true) + btn('hide', 'Hide / show phrase'))
    + previewBox('Generated phrase (numbered — write it down in order)')
    + areaIn(uid, 'check', 'Check a phrase (words + checksum)', '', 3, 'spellcheck="false" autocomplete="off"')
    + btnRow(btn('validate', 'Check phrase', true))
    + outputBox(uid, 'Result (copy / download)', 6);
  let generated = '';
  let hidden = false;
  const renderGenerated = () => {
    if (!generated) { setPreview(root, '<p class="muted">Press Generate. Nothing is stored or sent anywhere.</p>'); return; }
    if (hidden) { setPreview(root, '<p class="muted">Phrase hidden. Press Hide / show to reveal it again.</p>'); return; }
    setPreview(root, `<ol class="catm-seed">${generated.split(' ').map((w) => `<li>${esc(w)}</li>`).join('')}</ol>`);
  };
  renderGenerated();
  onAction(root, 'generate', () => {
    try {
      generated = bip39Generate(Number(val(root, 'strength')));
      hidden = false;
      renderGenerated();
      setOutput(root, generated);
      h.setStatus('Phrase generated locally with crypto.getRandomValues. Write it down; it is not stored.', 'ok');
    } catch (err) { h.setStatus(err.message, 'error'); }
  });
  onAction(root, 'hide', () => { hidden = !hidden; renderGenerated(); });
  onAction(root, 'validate', () => {
    const result = bip39Validate(val(root, 'check'));
    setOutput(root, result.valid
      ? `Valid BIP39 phrase: ${result.wordCount} words, checksum matches.\nEntropy (hex): ${result.entropyHex}`
      : `Not valid:\n${result.problems.map((p) => '- ' + p).join('\n')}`);
    h.setStatus(result.valid ? 'Phrase is valid (words + checksum).' : 'Phrase is not valid — see the result.', result.valid ? 'ok' : 'error');
  });
}

/* ---------- 192 RSA UI ---------- */
function mountRsa(root, h, uid) {
  root.innerHTML = intro('Generates an RSA key pair with your browser\'s WebCrypto. Keys exist only in this page\'s memory — never stored, never uploaded. ⚠ The private key is a secret: anyone holding it can decrypt or sign as you. 2048-bit is the usual minimum; 4096 is slower to generate.')
    + selectIn(uid, 'bits', 'Key size', [['2048', '2048-bit (standard)'], ['3072', '3072-bit'], ['4096', '4096-bit (slow)']], '2048')
    + selectIn(uid, 'usage', 'Purpose', [
      ['oaep', 'Encryption (RSA-OAEP, SHA-256)'],
      ['sign', 'Signing (RSASSA-PKCS1-v1_5, SHA-256)'],
    ], 'oaep')
    + btnRow(btn('generate', 'Generate key pair', true) + btn('copy-public', 'Copy public key') + btn('copy-private', 'Copy private key'))
    + previewBox('Fingerprint (SHA-256 of the public key)')
    + outputBox(uid, 'Keys in PEM format (copy / download)', 16, 'rsa-keys.pem');
  let keys = null;
  setPreview(root, '<p class="muted">No keys yet — press Generate.</p>');
  onAction(root, 'generate', async () => {
    h.setStatus('Generating… (4096-bit can take a few seconds)');
    try {
      keys = await generateRsaKeyPair({ bits: Number(val(root, 'bits')), usage: val(root, 'usage') });
      setPreview(root, statsHtml([['key size', keys.bits + '-bit'], ['purpose', keys.usage === 'sign' ? 'signing' : 'encryption']])
        + `<p class="mono catm-fingerprint">${esc(keys.fingerprint)}</p>`);
      setOutput(root, keys.publicPem + '\n' + keys.privatePem);
      h.setStatus('Key pair generated locally. Keep the private key secret.', 'ok');
    } catch (err) { h.setStatus(err.message, 'error'); }
  });
  onAction(root, 'copy-public', () => (keys ? h.copy(keys.publicPem) : h.setStatus('Generate a key pair first.', 'error')));
  onAction(root, 'copy-private', () => (keys ? h.copy(keys.privatePem) : h.setStatus('Generate a key pair first.', 'error')));
}

/* ---------- 193 SafeLinks UI ---------- */
function mountSafeLinks(root, h, uid) {
  root.innerHTML = intro('Unwraps Outlook SafeLinks, Google/Facebook/YouTube/Bing redirect wrappers and generic ?url= parameters to reveal the real destination — without visiting anything. Shortener links (t.co, bit.ly…) cannot be resolved on-device and are labelled as such.')
    + areaIn(uid, 'input', 'Paste the wrapped link', 'https://eur01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fwww.example.com%2Farticle%3Futm_source%3Demail&data=05%7C02%7C', 4, 'spellcheck="false"')
    + previewBox('Unwrapped chain')
    + outputBox(uid, 'Real destination (copy / download)', 5);
  const run = () => {
    try {
      const result = unwrapRedirect(val(root, 'input'));
      setPreview(root, `<ol class="catm-history">${result.chain.map((step) => `<li><span class="chip">${esc(step.via)}</span><br><span class="mono catm-break">${esc(step.url)}</span></li>`).join('')}</ol>`
        + statsHtml([['real host', result.finalHost || '—'], ['wrappers removed', result.chain.length - 1]])
        + (result.warnings.length ? `<p class="warning">${result.warnings.map(esc).join('<br>')}</p>` : '<p class="success">No obvious red flags in the destination itself — still check the host is who you expect.</p>'));
      setOutput(root, `Real destination: ${result.final}\nDefanged (safe to share): ${result.defanged}\nHost: ${result.finalHost}`);
      h.setStatus(result.wrapped ? `Unwrapped to ${result.finalHost}.` : 'That link is not wrapped — it goes straight to its destination.', 'ok');
    } catch (err) {
      setPreview(root, `<p class="error">${esc(err.message)}</p>`);
      setOutput(root, '');
      h.setStatus(err.message, 'error');
    }
  };
  onInput(root, run);
  run();
}

/* ---------- 194 X.509 UI ---------- */
function mountX509(root, h, uid) {
  root.innerHTML = intro('Parses a certificate locally with a hand-written ASN.1 reader: subject, issuer, validity, SANs, serial, key type and SHA-256 fingerprint. It reads the certificate — it does not validate the chain, signature or revocation, so a parsed cert is not automatically a trusted one.')
    + areaIn(uid, 'input', 'Paste a PEM certificate (or hex / base64 DER)', '', 8, 'spellcheck="false" placeholder="-----BEGIN CERTIFICATE-----"')
    + btnRow(btn('sample-note', 'Where do I get one?'))
    + previewBox('Certificate details')
    + outputBox(uid, 'Summary (copy / download)', 12);
  setPreview(root, '<p class="muted">Paste a certificate above. Tip: in a browser, click the padlock → connection details → certificate, and export/copy the PEM.</p>');
  onAction(root, 'sample-note', () => h.setStatus('Browser padlock → certificate details, or: openssl s_client -connect example.com:443 -showcerts'));
  const run = () => {
    if (!val(root, 'input').trim()) return;
    try {
      const cert = parseX509(val(root, 'input'));
      const validity = cert.expired ? '✗ EXPIRED' : cert.notYetValid ? '✗ NOT YET VALID' : '✓ in date';
      setPreview(root, statsHtml([
        ['validity', validity], ['key', cert.keyType], ['version', 'v' + cert.version],
        ['CA cert', cert.isCa === null ? 'not stated' : cert.isCa ? 'yes' : 'no'],
        ['self-signed name', cert.selfSignedName ? 'issuer = subject' : 'no'],
      ]) + `<dl class="detail-list">
        <li><span class="detail-key">SUBJECT</span><span>${esc(cert.subject || '—')}</span></li>
        <li><span class="detail-key">ISSUER</span><span>${esc(cert.issuer || '—')}</span></li>
        <li><span class="detail-key">NOT BEFORE</span><span>${esc(cert.notBefore)}</span></li>
        <li><span class="detail-key">NOT AFTER</span><span>${esc(cert.notAfter)}</span></li>
        <li><span class="detail-key">SERIAL</span><span class="mono catm-break">${esc(cert.serialHex)}</span></li>
        <li><span class="detail-key">SIGNATURE</span><span>${esc(cert.signatureAlgorithm)}</span></li>
        <li><span class="detail-key">SHA-256</span><span class="mono catm-break">${esc(cert.fingerprintSha256)}</span></li>
      </dl>`
        + (cert.san.length ? `<p><strong>Subject alternative names:</strong></p><p class="chip-row">${cert.san.map((s) => `<span class="chip">${esc(s.type)}: ${esc(s.value)}</span>`).join('')}</p>` : '<p class="muted">No subject alternative names.</p>')
        + (cert.extensions.length ? `<p class="muted small">Extensions: ${cert.extensions.map((e) => esc(e.name) + (e.critical ? ' (critical)' : '')).join(', ')}</p>` : ''));
      setOutput(root, [
        `Subject: ${cert.subject}`, `Issuer: ${cert.issuer}`,
        `Valid: ${cert.notBefore} → ${cert.notAfter} (${validity})`,
        `Serial: ${cert.serialHex}`, `Key: ${cert.keyType}`,
        `Signature: ${cert.signatureAlgorithm}`,
        `SANs: ${cert.san.map((s) => `${s.type}:${s.value}`).join(', ') || 'none'}`,
        `SHA-256 fingerprint: ${cert.fingerprintSha256}`,
      ].join('\n'));
      h.setStatus('Certificate parsed locally (not chain-validated).', 'ok');
    } catch (err) {
      setPreview(root, `<p class="error">${esc(err.message)}</p>`);
      setOutput(root, '');
      h.setStatus(err.message, 'error');
    }
  };
  onInput(root, run);
}

/* ---------- 195 CBOR/BSON/MessagePack UI ---------- */
function mountBinary(root, h, uid) {
  root.innerHTML = intro('Decodes CBOR, BSON and MessagePack from hex or base64 into a readable JSON tree, with byte-offset errors when the data is malformed. Binary values show as $bytes hex; timestamps, ObjectIds and UUIDs are labelled.')
    + selectIn(uid, 'format', 'Format', [
      ['auto', 'Auto-detect'], ['cbor', 'CBOR'], ['bson', 'BSON'], ['msgpack', 'MessagePack'],
    ], 'auto')
    + selectIn(uid, 'encoding', 'Input encoding', [
      ['auto', 'Auto (hex or base64)'], ['hex', 'Hex'], ['base64', 'Base64'],
    ], 'auto')
    + areaIn(uid, 'input', 'Hex or base64 data', 'a26161016162820203', 4, 'spellcheck="false"')
    + previewBox('Decoded')
    + outputBox(uid, 'JSON (copy / download)', 12, 'decoded.json');
  const run = () => {
    try {
      const result = decodeBinaryFormat(val(root, 'format'), val(root, 'input'), val(root, 'encoding'));
      const json = JSON.stringify(result.value, null, 2);
      setPreview(root, statsHtml([
        ['format', result.format.toUpperCase()], ['bytes read', `${result.bytesRead} / ${result.totalBytes}`],
        ['trailing bytes', result.trailingBytes],
      ]) + (result.alsoTried ? `<p class="muted small">Auto-detect tried: ${esc(result.alsoTried)}</p>` : '')
        + (result.trailingBytes ? '<p class="warning">There are trailing bytes after the first value — the input may hold several values or be truncated/corrupt.</p>' : ''));
      setOutput(root, json);
      h.setStatus(`Decoded as ${result.format.toUpperCase()}.`, 'ok');
    } catch (err) {
      setPreview(root, `<p class="error">${esc(err.message)}</p>`);
      setOutput(root, '');
      h.setStatus(err.message, 'error');
    }
  };
  onInput(root, run);
  run();
}

/* ---------- 196 geohash UI ---------- */
function mountGeohash(root, h, uid) {
  root.innerHTML = intro('A geohash squeezes a latitude/longitude into a short code (longer = more precise). Encode coordinates, decode a hash back to its cell, and see the eight neighbouring cells.')
    + `<div class="catm-grid-2">${numIn(uid, 'lat', 'Latitude', '51.5074', 'step="any" min="-90" max="90"')}${numIn(uid, 'lon', 'Longitude', '-0.1278', 'step="any" min="-180" max="180"')}</div>`
    + selectIn(uid, 'precision', 'Precision (hash length)', [5, 6, 7, 8, 9, 10, 11, 12].map((p) => [String(p), `${p} characters (${geohashPrecisionInfo(p)})`]), '9')
    + btnRow(btn('encode', 'Encode coordinates', true))
    + textIn(uid, 'hash', '…or decode a geohash', 'gcpvj0duq', 'spellcheck="false"')
    + btnRow(btn('decode', 'Decode geohash', true))
    + previewBox('Result')
    + outputBox(uid, 'Summary (copy / download)', 8);
  const show = (hash) => {
    const decoded = geohashDecode(hash);
    const neighbours = geohashNeighbours(hash);
    const cell = (v) => `<td class="mono">${v ? esc(v) : '—'}</td>`;
    setPreview(root, statsHtml([
      ['geohash', hash], ['latitude', decoded.lat.toFixed(6)], ['longitude', decoded.lon.toFixed(6)],
      ['cell ≈', geohashPrecisionInfo(hash.length)],
    ]) + `<table class="catm-table"><caption>Neighbouring cells</caption>
      <tr>${cell(neighbours.nw)}${cell(neighbours.n)}${cell(neighbours.ne)}</tr>
      <tr>${cell(neighbours.w)}<td class="mono"><strong>${esc(neighbours.centre)}</strong></td>${cell(neighbours.e)}</tr>
      <tr>${cell(neighbours.sw)}${cell(neighbours.s)}${cell(neighbours.se)}</tr></table>`
      + `<p class="chip-row">
          <a class="chip catm-tool-link" href="https://www.openstreetmap.org/?mlat=${decoded.lat}&mlon=${decoded.lon}#map=15/${decoded.lat}/${decoded.lon}" target="_blank" rel="noopener noreferrer">OpenStreetMap ↗</a>
          <a class="chip catm-tool-link" href="https://www.google.com/maps?q=${decoded.lat},${decoded.lon}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
          <a class="chip catm-tool-link" href="#reverse-geolocation-and-coordinate-format-converter">Coordinate converter →</a>
        </p>`);
    setOutput(root, [
      `Geohash: ${hash}`,
      `Centre: ${decoded.lat.toFixed(6)}, ${decoded.lon.toFixed(6)}`,
      `Bounds: S ${decoded.bounds.south.toFixed(6)} N ${decoded.bounds.north.toFixed(6)} W ${decoded.bounds.west.toFixed(6)} E ${decoded.bounds.east.toFixed(6)}`,
      `Neighbours: N ${neighbours.n || '—'} S ${neighbours.s || '—'} E ${neighbours.e || '—'} W ${neighbours.w || '—'}`,
    ].join('\n'));
  };
  onAction(root, 'encode', () => {
    try {
      const hash = geohashEncode(Number(val(root, 'lat')), Number(val(root, 'lon')), Number(val(root, 'precision')));
      q(root, '[data-field="hash"]').value = hash;
      show(hash);
      h.setStatus(`Encoded as ${hash}.`, 'ok');
    } catch (err) { h.setStatus(err.message, 'error'); }
  });
  onAction(root, 'decode', () => {
    try {
      show(val(root, 'hash').trim().toLowerCase());
      h.setStatus('Geohash decoded.', 'ok');
    } catch (err) { h.setStatus(err.message, 'error'); }
  });
  try { show(geohashEncode(51.5074, -0.1278, 9)); } catch { /* defaults are valid */ }
}

/* ---------- 197 magic-lite UI ---------- */
function mountMagic(root, h, uid) {
  root.innerHTML = intro('Magic-lite peels layered encodings — base64, hex, URL-encoding, ROT13 and reversal — scoring each layer for readability until plain text emerges. Depth and size are capped, and it shows its working. It is a guesser: check the chain makes sense.')
    + areaIn(uid, 'input', 'Encoded text', '6147567362473867643239796247516764476870637942706379426849484e6c59334a6c644342745a584e7a5957646c', 4, 'spellcheck="false"')
    + previewBox('Decode chain')
    + outputBox(uid, 'Decoded result (copy / download)', 6);
  const run = () => {
    try {
      const result = magicLite(val(root, 'input'));
      setPreview(root, result.decoded
        ? `<ol class="catm-history">${result.chain.map((step) => `<li>${esc(step)}</li>`).join('')}</ol>`
          + statsHtml([['layers', result.chain.length], ['readability', `${result.inputScore} → ${result.outputScore}`]])
        : `<p class="muted">No decode layer scored better than the input (readability ${result.inputScore}) — it may already be plain text, or use an encoding Magic-lite does not try.</p>`);
      setOutput(root, result.output);
      h.setStatus(result.decoded ? `Decoded through ${result.chain.length} layer(s): ${result.chain.join(' → ')}.` : 'Nothing decoded — input left as-is.', result.decoded ? 'ok' : undefined);
    } catch (err) {
      setPreview(root, `<p class="error">${esc(err.message)}</p>`);
      setOutput(root, '');
      h.setStatus(err.message, 'error');
    }
  };
  onInput(root, run);
  run();
}

/* ---------- 198 link cleaner & local shortener UI ---------- */
function mountLinkCleaner(root, h, uid) {
  root.innerHTML = intro('Purifies links: strips utm_*/fbclid/gclid and friends, unwraps redirect wrappers, removes AMP and fragments — in bulk, with a before/after list of everything removed. The shortener is honest about physics: real public short links need a server, and this site has none. Aliases below live only on this device; the encoded link works anywhere but is not shorter and always shows its destination first. See also tool 71 (UTM stripper).')
    + areaIn(uid, 'input', 'Links to clean (one per line)', 'https://www.example.com/article?utm_source=newsletter&utm_medium=email&fbclid=IwAR123&id=42#comments', 4, 'spellcheck="false"')
    + textIn(uid, 'keep', 'Keep these parameters anyway (comma separated)', '', 'placeholder="id, page"')
    + `<div class="catm-checks">
        ${checkIn('unwrap', 'Unwrap redirects', true)}
        ${checkIn('amp', 'Remove AMP', true)}
        ${checkIn('https', 'Upgrade to https', true)}
        ${checkIn('www', 'Strip www.')}
        ${checkIn('fragment', 'Strip #fragment', true)}
      </div>`
    + previewBox('Cleaned links — what was removed')
    + outputBox(uid, 'Cleaned links (copy / download)', 6)
    + '<h3 class="catm-subhead">Local shortener (this device only)</h3>'
    + textIn(uid, 'target', 'Long link to shorten', '', 'placeholder="https://…" spellcheck="false"')
    + textIn(uid, 'code', 'Alias code (optional — blank = random)', '', 'placeholder="e.g. recipes" spellcheck="false"')
    + btnRow(btn('shorten', 'Create local alias', true) + btn('encoded', 'Make encoded link (works anywhere)'))
    + `<div class="catm-preview" data-shortlinks aria-live="polite"></div>`;
  const base = () => {
    try { return location.origin + location.pathname; } catch { return 'https://www.vorhand.co.uk./'; }
  };
  const runClean = () => {
    const results = cleanLinks(val(root, 'input'), {
      keep: val(root, 'keep').split(','),
      unwrap: checked(root, 'unwrap'), stripAmp: checked(root, 'amp'),
      forceHttps: checked(root, 'https'), stripWww: checked(root, 'www'),
      stripFragment: checked(root, 'fragment'),
    });
    setPreview(root, results.length ? results.map((r) => (r.ok
      ? `<div class="catm-hit"><p class="mono catm-break"><strong>${esc(r.cleaned)}</strong></p>
         ${r.removed.length ? `<p class="muted small">Removed: ${r.removed.map(esc).join(' · ')}</p>` : '<p class="muted small">Nothing to remove — already clean.</p>'}
         ${r.notes.length ? `<p class="muted small">${r.notes.map(esc).join(' · ')}</p>` : ''}</div>`
      : `<div class="catm-hit"><p class="error">${esc(r.original)} — ${esc(r.error)}</p></div>`)).join('')
      : '<p class="muted">Paste a link above.</p>');
    setOutput(root, results.filter((r) => r.ok).map((r) => r.cleaned).join('\n'));
  };
  const renderAliases = (highlight) => {
    const store = loadShortlinks();
    const entries = Object.entries(store);
    const box = q(root, '[data-shortlinks]');
    if (!box) return;
    box.innerHTML = (highlight ? `<p class="success">Alias link: <span class="mono catm-break">${esc(highlight)}</span></p>` : '')
      + (entries.length
        ? `<p><strong>Aliases on this device</strong> (they only resolve here — that is the honest limit of a serverless shortener):</p>
           <ul class="catm-history">${entries.map(([code, target]) => `<li><span class="mono">#go=${esc(code)}</span> → <span class="mono catm-break">${esc(target)}</span>
             <button type="button" class="btn btn-ghost catm-mini" data-copy-alias="${esc(code)}">Copy link</button>
             <button type="button" class="btn btn-ghost catm-mini" data-qr-alias="${esc(code)}">QR</button>
             <button type="button" class="btn btn-ghost catm-mini" data-delete-alias="${esc(code)}">Delete</button></li>`).join('')}</ul>
           <div data-qr></div>`
        : '<p class="muted">No aliases yet on this device.</p>');
    qa(root, '[data-copy-alias]').forEach((b) => b.addEventListener('click', () => h.copy(`${base()}#go=${b.dataset.copyAlias}`)));
    qa(root, '[data-delete-alias]').forEach((b) => b.addEventListener('click', () => {
      const store2 = loadShortlinks();
      delete store2[b.dataset.deleteAlias];
      saveShortlinks(store2);
      renderAliases();
      h.setStatus(`Alias ${b.dataset.deleteAlias} deleted from this device.`);
    }));
    qa(root, '[data-qr-alias]').forEach((b) => b.addEventListener('click', () => {
      const link = `${base()}#go=${b.dataset.qrAlias}`;
      const qrBox = q(root, '[data-qr]');
      try {
        if (qrBox) qrBox.innerHTML = `<p class="muted small">QR for ${esc(link)} (resolves on this device)</p>` + qrToSvg(encodeQr(link, { ecc: 'M' }).modules, { scale: 6 });
      } catch (err) { h.setStatus(err.message, 'error'); }
    }));
  };
  onInput(root, runClean);
  runClean();
  renderAliases();
  onAction(root, 'shorten', () => {
    try {
      const target = cleanLink(val(root, 'target'), { keep: val(root, 'keep').split(',') }).cleaned;
      const { code, store } = createShortlink(loadShortlinks(), target, val(root, 'code') || undefined);
      saveShortlinks(store);
      const link = `${base()}#go=${code}`;
      renderAliases(link);
      setOutput(root, link);
      h.setStatus(`Alias #go=${code} saved on this device (cleaned target). It will not resolve on other devices.`, 'ok');
    } catch (err) { h.setStatus(err.message, 'error'); }
  });
  onAction(root, 'encoded', () => {
    try {
      const target = cleanLink(val(root, 'target'), { keep: val(root, 'keep').split(',') }).cleaned;
      const link = `${base()}#go64=${encodeGoLink(target)}`;
      setOutput(root, link);
      h.setStatus('Encoded link made: works anywhere, is not shorter, and shows a destination warning before redirecting.', 'ok');
    } catch (err) { h.setStatus(err.message, 'error'); }
  });
}

const MOUNTERS = {
  'yes-no-maybe-decision-button': mountDecision,
  'basic-timer-and-stopwatch': mountTimer,
  'smart-paste-detector': mountSmartPaste,
  'docker-run-to-compose-converter': mountDocker,
  'iban-validator-and-parser': mountIban,
  'bip39-mnemonic-generator-checker': mountBip39,
  'rsa-key-pair-generator': mountRsa,
  'outlook-safelinks-redirect-decoder': mountSafeLinks,
  'x509-certificate-parser': mountX509,
  'cbor-bson-messagepack-decoder': mountBinary,
  'geohash-converter': mountGeohash,
  'layered-encoding-detector-magic-lite': mountMagic,
  'link-cleaner-and-local-shortener': mountLinkCleaner,
};

export function mountCatM(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-m-${mountSeq}`;
  const ctx = makeCtx();
  root.dataset.toolId = id;
  try {
    mounter(root, h, uid, ctx);
    h.setStatus('Live — runs entirely on this device. Nothing is uploaded.', 'ok');
  } catch (err) {
    root.innerHTML = `<p class="error">This tool failed to start (${esc(err?.message || 'unknown error')}).</p>`;
    h.setStatus('Tool failed to start.', 'error');
  }
  return () => { ctx.cleanup(); root.innerHTML = ''; };
}
