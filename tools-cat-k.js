// Category K tools (151-165) OSINT, Geolocation & Investigation
// for vorhand.co.uk. Vanilla ES module, no dependencies.
//
// ETHICS / PRIVACY DESIGN: these tools are for investigating your own,
// consented, or genuinely public data. Results are pivots/leads, not proof
// of identity. Nothing is scraped and no access control is bypassed.
// Everything is computed locally EXCEPT two explicit, opt-in actions:
//   1. "Query DNS" buttons send only the domain name to a public
//      DNS-over-HTTPS resolver (Cloudflare or Google), on click only.
//   2. Gravatar avatar images load only when the user clicks to load them
//      (loading reveals your IP address to Gravatar).
// Map/archive/profile pivots are generated links the user chooses to open;
// no map tiles or third-party images load automatically. Case notes live
// in localStorage only. QR image decoding reuses the Category G fallback
// decoder, lazy-imported only when an image is actually decoded.

export const CAT_K_IDS = [
  'exif-forensics',
  'reverse-geolocation-and-coordinate-format-converter',
  'email-osint-and-domain-gravatar-pivot-tool',
  'username-and-handle-osint-pivot-builder',
  'domain-subdomain-and-dns-ssl-recon-helper',
  'ip-address-and-asn-osint-pivot-helper',
  'search-engine-dork-builder-google-duckduckgo-github',
  'social-and-web-archive-waypoint-link-builder',
  'file-magic-bytes-and-header-signature-inspector',
  'email-header-eml-raw-headers-analyzer',
  'exif-thumbnail-and-document-image-forensics-viewer',
  'phone-number-format-and-carrier-region-parser',
  'qr-code-barcode-data-matrix-payload-inspector',
  'text-paste-artifact-and-ioc-extractor',
  'osint-case-notes-and-timeline-scratchpad',
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const escapeHtmlK = esc;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r6 = (n) => Math.round(n * 1e6) / 1e6;
const r7 = (n) => Math.round(n * 1e7) / 1e7;
const bytesOf = (input) => (input instanceof Uint8Array ? input
  : input instanceof ArrayBuffer ? new Uint8Array(input)
    : Array.isArray(input) ? Uint8Array.from(input) : new Uint8Array(input || []));

/* ================= coordinates (151/152) ================= */

export function decimalToDms(value, isLat = true) {
  const v = Number(value);
  if (!Number.isFinite(v)) throw new Error('Coordinate must be a number.');
  const hemi = isLat ? (v < 0 ? 'S' : 'N') : (v < 0 ? 'W' : 'E');
  const abs = Math.abs(v);
  let deg = Math.floor(abs);
  let minFloat = (abs - deg) * 60;
  let min = Math.floor(minFloat);
  let sec = Math.round((minFloat - min) * 60 * 100) / 100;
  if (sec >= 60) { sec -= 60; min += 1; }
  if (min >= 60) { min -= 60; deg += 1; }
  return {
    degrees: deg, minutes: min, seconds: sec, hemisphere: hemi,
    text: `${deg}°${String(min).padStart(2, '0')}'${sec.toFixed(2).padStart(5, '0')}"${hemi}`,
  };
}
export function dmsToDecimal(degrees, minutes = 0, seconds = 0, hemisphere = '') {
  let dec = Math.abs(Number(degrees)) + Number(minutes) / 60 + Number(seconds) / 3600;
  if (/^[SW]$/i.test(hemisphere) || Number(degrees) < 0) dec = -dec;
  return r7(dec);
}
export function formatCoordinates(lat, lon) {
  const la = Number(lat); const lo = Number(lon);
  if (!Number.isFinite(la) || la < -90 || la > 90) throw new Error('Latitude must be between -90 and 90.');
  if (!Number.isFinite(lo) || lo < -180 || lo > 180) throw new Error('Longitude must be between -180 and 180.');
  const latDms = decimalToDms(la, true); const lonDms = decimalToDms(lo, false);
  let utm = null;
  try { utm = latLonToUtm(la, lo); } catch { utm = null; }
  return {
    lat: r7(la), lon: r7(lo),
    decimal: `${r7(la)}, ${r7(lo)}`,
    dms: `${latDms.text} ${lonDms.text}`,
    latDms, lonDms,
    geoUri: `geo:${r7(la)},${r7(lo)}`,
    utm,
    utmText: utm ? `${utm.zone}${utm.band} ${Math.round(utm.easting)} ${Math.round(utm.northing)}` : 'outside UTM range',
  };
}
export function mapLinks(lat, lon) {
  const la = r7(Number(lat)); const lo = r7(Number(lon));
  return [
    { label: 'OpenStreetMap', url: `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=16/${la}/${lo}` },
    { label: 'Google Maps', url: `https://www.google.com/maps/search/?api=1&query=${la},${lo}` },
    { label: 'Google Street View', url: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${la},${lo}` },
    { label: 'Bing Maps', url: `https://www.bing.com/maps?q=${la},${lo}` },
    { label: 'Geo URI', url: `geo:${la},${lo}` },
  ];
}
// WGS84 UTM forward/inverse (standard series expansion).
const UTM_A = 6378137; const UTM_F = 1 / 298.257223563; const UTM_K0 = 0.9996;
const UTM_E2 = UTM_F * (2 - UTM_F); const UTM_EP2 = UTM_E2 / (1 - UTM_E2);
export function latLonToUtm(lat, lon) {
  const la = Number(lat); const lo = Number(lon);
  if (!Number.isFinite(la) || la < -80 || la > 84) throw new Error('UTM is only defined between 80°S and 84°N.');
  if (!Number.isFinite(lo) || lo < -180 || lo > 180) throw new Error('Longitude must be between -180 and 180.');
  let zone = Math.floor((lo + 180) / 6) + 1;
  // Norway / Svalbard zone exceptions
  if (la >= 56 && la < 64 && lo >= 3 && lo < 12) zone = 32;
  if (la >= 72 && la < 84) {
    if (lo >= 0 && lo < 9) zone = 31; else if (lo >= 9 && lo < 21) zone = 33;
    else if (lo >= 21 && lo < 33) zone = 35; else if (lo >= 33 && lo < 42) zone = 37;
  }
  const lon0 = (zone - 1) * 6 - 180 + 3;
  const phi = la * Math.PI / 180; const lam = lo * Math.PI / 180; const lam0 = lon0 * Math.PI / 180;
  const sinP = Math.sin(phi); const cosP = Math.cos(phi); const tanP = Math.tan(phi);
  const N = UTM_A / Math.sqrt(1 - UTM_E2 * sinP * sinP);
  const T = tanP * tanP; const C = UTM_EP2 * cosP * cosP; const A = cosP * (lam - lam0);
  const e4 = UTM_E2 ** 2; const e6 = UTM_E2 ** 3;
  const M = UTM_A * ((1 - UTM_E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi
    - (3 * UTM_E2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * phi)
    + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * phi)
    - (35 * e6 / 3072) * Math.sin(6 * phi));
  let easting = UTM_K0 * N * (A + (1 - T + C) * A ** 3 / 6
    + (5 - 18 * T + T * T + 72 * C - 58 * UTM_EP2) * A ** 5 / 120) + 500000;
  let northing = UTM_K0 * (M + N * tanP * (A * A / 2
    + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24
    + (61 - 58 * T + T * T + 600 * C - 330 * UTM_EP2) * A ** 6 / 720));
  if (la < 0) northing += 10000000;
  const bands = 'CDEFGHJKLMNPQRSTUVWX';
  const band = bands[clamp(Math.floor((la + 80) / 8), 0, bands.length - 1)];
  easting = Math.round(easting * 100) / 100; northing = Math.round(northing * 100) / 100;
  return { zone, band, hemisphere: la < 0 ? 'S' : 'N', easting, northing };
}
export function utmToLatLon(zone, bandOrHemi, easting, northing) {
  const z = Number(zone); const x = Number(easting) - 500000;
  let y = Number(northing);
  const southern = /^S$/i.test(bandOrHemi || '') || /^[C-H]$/i.test(bandOrHemi || '');
  if (southern) y -= 10000000;
  if (!Number.isInteger(z) || z < 1 || z > 60) throw new Error('UTM zone must be 1-60.');
  const lon0 = (z - 1) * 6 - 180 + 3;
  const M = y / UTM_K0;
  const mu = M / (UTM_A * (1 - UTM_E2 / 4 - 3 * UTM_E2 ** 2 / 64 - 5 * UTM_E2 ** 3 / 256));
  const e1 = (1 - Math.sqrt(1 - UTM_E2)) / (1 + Math.sqrt(1 - UTM_E2));
  const phi1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu)
    + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
    + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const sin1 = Math.sin(phi1); const cos1 = Math.cos(phi1); const tan1 = Math.tan(phi1);
  const C1 = UTM_EP2 * cos1 * cos1; const T1 = tan1 * tan1;
  const N1 = UTM_A / Math.sqrt(1 - UTM_E2 * sin1 * sin1);
  const R1 = UTM_A * (1 - UTM_E2) / (1 - UTM_E2 * sin1 * sin1) ** 1.5;
  const D = x / (N1 * UTM_K0);
  const lat = phi1 - (N1 * tan1 / R1) * (D * D / 2
    - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * UTM_EP2) * D ** 4 / 24
    + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * UTM_EP2 - 3 * C1 * C1) * D ** 6 / 720);
  const lon = lon0 * Math.PI / 180 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6
    + (5 - 2 * C1 + 28 * T1 - 8 * C1 * C1 + 8 * UTM_EP2 + 24 * T1 * T1) * D ** 5 / 120) / cos1;
  return { lat: r7(lat * 180 / Math.PI), lon: r7(lon * 180 / Math.PI) };
}
export function parseCoordinates(input) {
  const s = String(input ?? '').trim();
  if (!s) throw new Error('Paste coordinates, e.g. 51.5074, -0.1278 or 51°30\'26.6"N 0°07\'40.1"W.');
  const geo = s.match(/^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i);
  if (geo) return { lat: Number(geo[1]), lon: Number(geo[2]), format: 'geo-uri' };
  const utm = s.match(/^(\d{1,2})\s*([A-Za-z])\s+(\d{5,7}(?:\.\d+)?)[\s,]+(\d{6,8}(?:\.\d+)?)$/);
  if (utm) {
    const p = utmToLatLon(Number(utm[1]), utm[2].toUpperCase(), Number(utm[3]), Number(utm[4]));
    return { ...p, format: 'utm' };
  }
  const dmsParts = [...s.matchAll(/(\d{1,3})[°\s]+(\d{1,2})['′\s]+(\d{1,2}(?:\.\d+)?)["″]?\s*([NSEW])/gi)];
  if (dmsParts.length >= 2) {
    const vals = dmsParts.slice(0, 2).map((m) => ({
      value: dmsToDecimal(Number(m[1]), Number(m[2]), Number(m[3]), m[4]), hemi: m[4].toUpperCase(),
    }));
    const latPart = vals.find((v) => 'NS'.includes(v.hemi)) || vals[0];
    const lonPart = vals.find((v) => 'EW'.includes(v.hemi)) || vals[1];
    return { lat: latPart.value, lon: lonPart.value, format: 'dms' };
  }
  const nums = s.replace(/[()]/g, ' ').split(/[\s,;]+/).filter(Boolean).map(Number);
  if (nums.length >= 2 && nums.slice(0, 2).every(Number.isFinite)) {
    let [lat, lon] = nums;
    if (/S\b/i.test(s) && lat > 0) lat = -lat;
    if (/W\b/i.test(s) && lon > 0) lon = -lon;
    if (Math.abs(lat) > 90 && Math.abs(lon) <= 90) [lat, lon] = [lon, lat];
    return { lat, lon, format: 'decimal' };
  }
  throw new Error('Could not parse those coordinates. Try decimal (51.5074, -0.1278), DMS, geo: URI, or UTM (30U 699316 5710163).');
}
export function distanceBearing(a, b) {
  const rad = (d) => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat); const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  const km = 6371.0088 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  const y = Math.sin(dLon) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(dLon);
  const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(bearing / 45) % 8];
  const midLat = Math.atan2(
    Math.sin(rad(a.lat)) + Math.sin(rad(b.lat)),
    Math.sqrt((Math.cos(rad(a.lat)) + Math.cos(rad(b.lat)) * Math.cos(dLon)) ** 2
      + (Math.cos(rad(b.lat)) * Math.sin(dLon)) ** 2)) * 180 / Math.PI;
  const midLon = a.lon + Math.atan2(Math.sin(dLon) * Math.cos(rad(b.lat)),
    Math.cos(rad(a.lat)) + Math.cos(rad(b.lat)) * Math.cos(dLon)) * 180 / Math.PI;
  return {
    km: Math.round(km * 1000) / 1000, miles: Math.round(km * 0.621371 * 1000) / 1000,
    metres: Math.round(km * 1000), bearing: Math.round(bearing * 10) / 10, compass,
    midpoint: { lat: r7(midLat), lon: r7(((midLon + 540) % 360) - 180) },
  };
}
export const haversineKm = (a, b) => distanceBearing(a, b).km;

/* ================= MD5 (small pure copy, cf. Category E) ================= */
const MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296));
export function md5Hex(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : bytesOf(input);
  const bitLen = bytes.length * 8;
  const padded = new Uint8Array((((bytes.length + 9 + 63) >> 6) << 6));
  padded.set(bytes); padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, bitLen >>> 0, true);
  dv.setUint32(padded.length - 4, Math.floor(bitLen / 4294967296), true);
  let [a0, b0, c0, d0] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  const rot = (x, c) => ((x << c) | (x >>> (32 - c))) >>> 0;
  for (let off = 0; off < padded.length; off += 64) {
    const M = Array.from({ length: 16 }, (_, i) => dv.getUint32(off + i * 4, true));
    let [A, B, C, D] = [a0, b0, c0, d0];
    for (let i = 0; i < 64; i += 1) {
      let F; let g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + MD5_K[i] + M[g]) >>> 0;
      A = D; D = C; C = B;
      B = (B + rot(F, MD5_S[i])) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  return [a0, b0, c0, d0].map((w) => [0, 8, 16, 24].map((s) => ((w >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}

/* ================= email / domain / DNS (153/155) ================= */
export const DISPOSABLE_DOMAINS = ['mailinator.com', 'tempmail.com', 'temp-mail.org', 'guerrillamail.com',
  '10minutemail.com', 'yopmail.com', 'throwawaymail.com', 'sharklasers.com', 'getnada.com', 'maildrop.cc',
  'dispostable.com', 'fakeinbox.com', 'mintemail.com', 'trashmail.com', 'emailondeck.com'];
export const ROLE_LOCALPARTS = ['admin', 'administrator', 'info', 'support', 'sales', 'contact', 'hello',
  'noreply', 'no-reply', 'donotreply', 'postmaster', 'webmaster', 'abuse', 'security', 'billing', 'help',
  'office', 'team', 'enquiries', 'inquiries', 'jobs', 'careers', 'press', 'marketing', 'root'];
export function analyseEmail(input) {
  const raw = String(input ?? '').trim();
  const m = raw.match(/^(?:[^<>]*<)?\s*([^\s<>@]+)@([^\s<>@]+?)\s*>?$/);
  if (!m) throw new Error('That does not look like an email address (expected name@domain).');
  const local = m[1]; const domain = m[2].toLowerCase().replace(/\.$/, '');
  const issues = [];
  if (local.length > 64) issues.push('Local part over 64 characters (RFC limit).');
  if (raw.length > 254) issues.push('Address over 254 characters (RFC limit).');
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) issues.push('Dots at start/end or doubled in local part — usually invalid.');
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain) && !domain.startsWith('xn--')) issues.push('Domain does not look like a public hostname with a TLD.');
  const plusAt = local.indexOf('+');
  const baseLocal = plusAt >= 0 ? local.slice(0, plusAt) : local;
  const tag = plusAt >= 0 ? local.slice(plusAt + 1) : '';
  const isGmail = ['gmail.com', 'googlemail.com'].includes(domain);
  const canonicalLocal = isGmail ? baseLocal.replace(/\./g, '').toLowerCase() : baseLocal.toLowerCase();
  return {
    email: `${local}@${domain}`, local, baseLocal, tag, domain,
    validSyntax: issues.length === 0, issues,
    isRole: ROLE_LOCALPARTS.includes(baseLocal.toLowerCase()),
    isDisposable: DISPOSABLE_DOMAINS.includes(domain),
    isFreeProvider: ['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'yahoo.co.uk',
      'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'gmx.com', 'aol.com', 'live.com', 'msn.com'].includes(domain),
    canonical: `${canonicalLocal}@${isGmail ? 'gmail.com' : domain}`,
    notes: [
      ...(tag ? [`Plus-addressing tag "${tag}" — mail to ${baseLocal}+anything@${domain} usually lands in the ${baseLocal} inbox.`] : []),
      ...(isGmail ? ['Gmail ignores dots in the local part and treats googlemail.com as gmail.com, so dotted variants are the same inbox.'] : []),
    ],
  };
}
export function emailVariants(email) {
  const a = analyseEmail(email);
  const out = new Set([a.email, a.canonical]);
  if (a.tag) out.add(`${a.baseLocal}@${a.domain}`);
  out.add(`${a.baseLocal}+test@${a.domain}`);
  if (['gmail.com', 'googlemail.com'].includes(a.domain)) {
    const plain = a.baseLocal.replace(/\./g, '');
    if (plain.length > 2) out.add(`${plain.slice(0, 1)}.${plain.slice(1)}@gmail.com`);
    out.add(`${plain}@googlemail.com`);
  }
  return [...out];
}
export function gravatarUrls(email, sha256HexValue = '') {
  const norm = String(email ?? '').trim().toLowerCase();
  const md5 = md5Hex(norm);
  const urls = {
    md5, normalised: norm,
    avatarMd5: `https://www.gravatar.com/avatar/${md5}?s=256&d=404`,
    profileMd5: `https://www.gravatar.com/${md5}`,
  };
  if (/^[0-9a-f]{64}$/i.test(sha256HexValue)) {
    urls.sha256 = sha256HexValue.toLowerCase();
    urls.avatarSha256 = `https://www.gravatar.com/avatar/${urls.sha256}?s=256&d=404`;
    urls.profileSha256 = `https://www.gravatar.com/${urls.sha256}`;
  }
  return urls;
}
export function emailPivots(email) {
  const a = analyseEmail(email);
  const q = encodeURIComponent(`"${a.email}"`);
  const qLocal = encodeURIComponent(`"${a.baseLocal}" "${a.domain}"`);
  return [
    { label: 'Google exact email', url: `https://www.google.com/search?q=${q}` },
    { label: 'DuckDuckGo exact email', url: `https://duckduckgo.com/?q=${q}` },
    { label: 'Bing exact email', url: `https://www.bing.com/search?q=${q}` },
    { label: 'Google local + domain', url: `https://www.google.com/search?q=${qLocal}` },
    { label: 'GitHub code search (email)', url: `https://github.com/search?q=${q}&type=code` },
    { label: 'GitHub users search', url: `https://github.com/search?q=${encodeURIComponent(a.baseLocal)}&type=users` },
    { label: 'Gravatar profile (MD5)', url: gravatarUrls(a.email).profileMd5 },
    { label: 'Domain search', url: `https://duckduckgo.com/?q=${encodeURIComponent(`site:${a.domain}`)}` },
  ];
}
const DOH_PROVIDERS = {
  cloudflare: (name, type) => `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`,
  google: (name, type) => `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`,
};
export async function dohQuery(name, type = 'A', { fetchFn, provider = 'cloudflare' } = {}) {
  const clean = String(name ?? '').trim().toLowerCase().replace(/\.$/, '');
  if (!clean || /[\s/]/.test(clean)) throw new Error('Enter a domain name to query.');
  const make = DOH_PROVIDERS[provider] || DOH_PROVIDERS.cloudflare;
  const url = make(clean, type);
  const doFetch = fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
  if (!doFetch) throw new Error('No fetch available in this environment.');
  let res;
  try {
    res = await doFetch(url, { headers: { accept: 'application/dns-json' } });
  } catch (e) {
    throw new Error(`DNS lookup failed (offline, blocked, or resolver unreachable): ${e.message}`);
  }
  if (!res || res.ok === false) throw new Error(`DNS resolver returned HTTP ${res?.status ?? 'error'} — try the other provider or check the domain.`);
  const data = typeof res.json === 'function' ? await res.json() : res;
  const answers = (data.Answer || []).map((r) => ({
    name: r.name, type: r.type, ttl: r.TTL, data: String(r.data ?? '').replace(/^"|"$/g, ''),
  }));
  return { name: clean, type, provider, status: data.Status, answers, url, external: true };
}
export function parseSpf(record) {
  const s = String(record ?? '').trim().replace(/^"|"$/g, '');
  if (!/^v=spf1\b/i.test(s)) return { valid: false, error: 'Not an SPF record (must start v=spf1).' };
  const parts = s.split(/\s+/).slice(1);
  const mechanisms = parts.map((p) => {
    const m = p.match(/^([+\-~?]?)([a-z0-9]+)(?::([^/\s]+))?(?:\/(\d+))?$/i);
    return m ? { raw: p, qualifier: m[1] || '+', mechanism: m[2].toLowerCase(), value: m[3] || '', cidr: m[4] || '' }
      : { raw: p, qualifier: '', mechanism: p, value: '', cidr: '' };
  });
  const all = mechanisms.find((m) => m.mechanism === 'all');
  const lookups = mechanisms.filter((m) => ['include', 'a', 'mx', 'ptr', 'exists', 'redirect'].includes(m.mechanism)).length;
  return {
    valid: true, mechanisms, lookups,
    policy: all ? { '+': 'pass all (dangerous)', '-': 'hard fail', '~': 'soft fail', '?': 'neutral' }[all.qualifier] : 'no all mechanism',
    warnings: [
      ...(lookups > 10 ? [`${lookups} DNS-lookup mechanisms — over the SPF limit of 10, receivers may permerror.`] : []),
      ...(!all ? ['No "all" mechanism — default is ?all (neutral).'] : []),
      ...(all?.qualifier === '+' ? ['+all allows anyone to send as this domain.'] : []),
    ],
  };
}
export function parseDmarc(record) {
  const s = String(record ?? '').trim().replace(/^"|"$/g, '');
  if (!/^v=DMARC1\b/i.test(s)) return { valid: false, error: 'Not a DMARC record (must start v=DMARC1).' };
  const tags = {};
  for (const part of s.split(';')) {
    const m = part.trim().match(/^([a-z]+)\s*=\s*(.+)$/i);
    if (m) tags[m[1].toLowerCase()] = m[2].trim();
  }
  return {
    valid: true, tags,
    policy: tags.p || '(missing p=)',
    subdomainPolicy: tags.sp || tags.p || '',
    percent: tags.pct ? Number(tags.pct) : 100,
    reports: [tags.rua, tags.ruf].filter(Boolean),
    warnings: [
      ...(!tags.p ? ['Missing required p= policy tag.'] : []),
      ...(tags.p === 'none' ? ['p=none is monitor-only — spoofed mail is not rejected/quarantined.'] : []),
      ...(!tags.rua ? ['No rua= aggregate report address.'] : []),
    ],
  };
}
const MULTI_LABEL_SUFFIXES = ['co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'co.nz', 'com.br',
  'co.jp', 'co.kr', 'com.mx', 'co.in', 'com.sg', 'com.hk', 'co.za', 'com.tr', 'com.pl'];
export function analyseDomain(input) {
  let s = String(input ?? '').trim().toLowerCase();
  if (!s) throw new Error('Enter a domain, e.g. example.co.uk.');
  let url = null;
  try { url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`); } catch { /* handled below */ }
  if (!url || !url.hostname.includes('.')) throw new Error(`"${s}" does not look like a domain name.`);
  const hostname = url.hostname.replace(/\.$/, '');
  const labels = hostname.split('.');
  const suffix2 = labels.slice(-2).join('.');
  const suffixLen = MULTI_LABEL_SUFFIXES.includes(suffix2) ? 2 : 1;
  const registrable = labels.slice(-(suffixLen + 1)).join('.');
  const subdomain = labels.slice(0, -(suffixLen + 1)).join('.');
  const unicode = (() => { try { return decodeURIComponent(hostname); } catch { return hostname; } })();
  return {
    hostname, labels, tld: labels[labels.length - 1],
    publicSuffix: labels.slice(-suffixLen).join('.'),
    registrableDomain: registrable, subdomain,
    isPunycode: labels.some((l) => l.startsWith('xn--')),
    hasSubdomain: Boolean(subdomain),
    depth: labels.length,
    protocol: url.protocol.replace(':', ''), port: url.port || '(default)',
    path: url.pathname === '/' ? '' : url.pathname,
    unicodeNote: unicode !== hostname ? unicode : '',
    warnings: [
      ...(labels.some((l) => l.startsWith('xn--')) ? ['Contains punycode (xn--) labels — check for lookalike/homograph characters before trusting it.'] : []),
      ...(labels.length >= 5 ? ['Deep subdomain chain — common in phishing/tracking hosts; check the registrable domain, not the leftmost labels.'] : []),
      ...(/\d/.test(registrable) ? ['Registrable domain contains digits — verify it is the brand you expect, not a lookalike.'] : []),
    ],
  };
}
export const SUBDOMAIN_WORDS = ['www', 'mail', 'smtp', 'imap', 'pop', 'webmail', 'api', 'dev', 'staging',
  'test', 'admin', 'portal', 'vpn', 'remote', 'blog', 'shop', 'store', 'support', 'help', 'docs', 'cdn',
  'static', 'assets', 'img', 'images', 'app', 'dashboard', 'login', 'auth', 'sso', 'git', 'ci', 'jenkins',
  'backup', 'db', 'mysql', 'ftp', 'ns1', 'ns2', 'mx', 'autodiscover', 'cpanel', 'whm', 'status', 'beta'];
export function subdomainWordlist(domain, words = SUBDOMAIN_WORDS) {
  const d = analyseDomain(domain).registrableDomain;
  return words.map((w) => `${w}.${d}`);
}
export function domainPivots(domain) {
  const d = analyseDomain(domain);
  const host = d.hostname; const reg = d.registrableDomain;
  return [
    { label: 'crt.sh certificates', url: `https://crt.sh/?q=${encodeURIComponent(`%.${reg}`)}` },
    { label: 'WHOIS (who.is)', url: `https://who.is/whois/${encodeURIComponent(reg)}` },
    { label: 'ICANN lookup', url: `https://lookup.icann.org/rdap/domain/${encodeURIComponent(reg)}` },
    { label: 'Google site: search', url: `https://www.google.com/search?q=${encodeURIComponent(`site:${reg}`)}` },
    { label: 'DuckDuckGo site: search', url: `https://duckduckgo.com/?q=${encodeURIComponent(`site:${reg}`)}` },
    { label: 'Wayback Machine', url: `https://web.archive.org/web/*/${encodeURIComponent(host)}` },
    { label: 'urlscan search', url: `https://urlscan.io/search/#${encodeURIComponent(`domain:${reg}`)}` },
    { label: 'SecurityTrails (public page)', url: `https://securitytrails.com/domain/${encodeURIComponent(reg)}/dns` },
  ];
}

/* ================= username pivots (154) ================= */
export function normaliseHandle(input) {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error('Enter a username/handle, e.g. lazer_dev.');
  let h = raw.replace(/^@+/, '');
  const urlMatch = h.match(/(?:https?:\/\/)?(?:www\.)?[^/\s]+\/(?:@|user\/|users\/|u\/)?([A-Za-z0-9._-]+)\/?$/);
  if (h.includes('/') && urlMatch) h = urlMatch[1];
  h = h.replace(/\s+/g, '');
  return h;
}
export function usernameVariations(input) {
  const h = normaliseHandle(input);
  const lower = h.toLowerCase();
  const parts = lower.split(/[._-]+/).filter(Boolean);
  const joined = parts.join('');
  const out = new Set([h, lower, joined,
    parts.join('.'), parts.join('_'), parts.join('-'),
    `${joined}1`, `${joined}123`, `${joined}_dev`, `${joined}dev`,
    `the${joined}`, `${joined}official`, `real${joined}`, `${joined}uk`, `uk${joined}`,
  ]);
  if (parts.length > 1) {
    out.add([...parts].reverse().join(''));
    out.add(`${parts[0][0]}${parts.slice(1).join('')}`);
    out.add(parts.map((p) => p[0]).join(''));
  }
  return [...out].filter((v) => v.length >= 2 && v.length <= 40);
}
export const USERNAME_PLATFORMS = [
  ['GitHub', (h) => `https://github.com/${h}`, 'code'],
  ['GitLab', (h) => `https://gitlab.com/${h}`, 'code'],
  ['Codeberg', (h) => `https://codeberg.org/${h}`, 'code'],
  ['X / Twitter', (h) => `https://x.com/${h}`, 'social'],
  ['Instagram', (h) => `https://www.instagram.com/${h}/`, 'social'],
  ['TikTok', (h) => `https://www.tiktok.com/@${h}`, 'social'],
  ['YouTube', (h) => `https://www.youtube.com/@${h}`, 'social'],
  ['Twitch', (h) => `https://www.twitch.tv/${h}`, 'social'],
  ['Reddit', (h) => `https://www.reddit.com/user/${h}`, 'forum'],
  ['Hacker News', (h) => `https://news.ycombinator.com/user?id=${h}`, 'forum'],
  ['Stack Overflow search', (h) => `https://stackoverflow.com/users?tab=Reputation&filter=all&search=${h}`, 'forum'],
  ['Dev.to', (h) => `https://dev.to/${h}`, 'code'],
  ['Medium', (h) => `https://medium.com/@${h}`, 'social'],
  ['Bluesky', (h) => `https://bsky.app/profile/${h}.bsky.social`, 'social'],
  ['Mastodon search', (h) => `https://mastodon.social/search?q=${encodeURIComponent(`@${h}`)}`, 'social'],
  ['Steam community', (h) => `https://steamcommunity.com/id/${h}`, 'gaming'],
  ['Keybase', (h) => `https://keybase.io/${h}`, 'code'],
  ['Gravatar search', (h) => `https://www.gravatar.com/${h}`, 'social'],
  ['Pastebin search (Google)', (h) => `https://www.google.com/search?q=${encodeURIComponent(`site:pastebin.com "${h}"`)}`, 'paste'],
  ['Google exact handle', (h) => `https://www.google.com/search?q=${encodeURIComponent(`"${h}"`)}`, 'search'],
  ['DuckDuckGo exact handle', (h) => `https://duckduckgo.com/?q=${encodeURIComponent(`"${h}"`)}`, 'search'],
  ['GitHub code search', (h) => `https://github.com/search?q=${encodeURIComponent(`"${h}"`)}&type=code`, 'code'],
];
export function usernamePivots(input) {
  const h = normaliseHandle(input);
  const enc = encodeURIComponent(h);
  return USERNAME_PLATFORMS.map(([label, make, group]) => ({ label, group, url: make(enc) }));
}
export function handleFormatNotes(input) {
  const h = normaliseHandle(input);
  const notes = [];
  if (h.length < 3) notes.push('Very short — taken or invalid on most platforms (GitHub/X need 1-15/4-15 chars).');
  if (h.length > 15) notes.push('Over 15 characters — too long for X/Twitter handles.');
  if (/[^A-Za-z0-9._-]/.test(h)) notes.push('Contains characters many platforms reject (stick to letters, digits, dot, underscore, hyphen).');
  if (h.includes('.')) notes.push('Dots allowed on Instagram/TikTok, not on GitHub/X/Reddit usernames.');
  if (h.includes('-')) notes.push('Hyphens allowed on GitHub, not on X/Instagram/TikTok handles.');
  if (/^\d/.test(h)) notes.push('Starts with a digit — some platforms require a leading letter.');
  return notes;
}

/* ================= IP / ASN (156) ================= */
export function parseIpAddress(input) {
  const s = String(input ?? '').trim().replace(/^\[|\]$/g, '').split('/')[0];
  if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) {
    const octets = s.split('.').map(Number);
    if (octets.some((o) => o > 255)) throw new Error('IPv4 octets must be 0-255.');
    const int = octets.reduce((acc, o) => acc * 256 + o, 0);
    return { version: 4, address: octets.join('.'), octets, int };
  }
  if (s.includes(':')) {
    let addr = s.toLowerCase();
    const zoneAt = addr.indexOf('%'); if (zoneAt >= 0) addr = addr.slice(0, zoneAt);
    let v4tail = null;
    const lastColon = addr.lastIndexOf(':');
    const tail = addr.slice(lastColon + 1);
    if (/^\d+\.\d+\.\d+\.\d+$/.test(tail)) {
      const o = tail.split('.').map(Number);
      if (o.some((n) => n > 255)) throw new Error('Invalid IPv4 tail in IPv6 address.');
      v4tail = o;
      addr = `${addr.slice(0, lastColon)}:${((o[0] << 8) | o[1]).toString(16)}:${((o[2] << 8) | o[3]).toString(16)}`;
    }
    const halves = addr.split('::');
    if (halves.length > 2) throw new Error('Invalid IPv6 address (more than one ::).');
    const left = halves[0] ? halves[0].split(':') : [];
    const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
    if (halves.length === 1 && left.length !== 8) throw new Error('IPv6 without :: needs 8 groups.');
    if (left.length + right.length > 8) throw new Error('Too many IPv6 groups.');
    const groups = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right]
      .map((g) => { const n = parseInt(g || '0', 16); if (!/^[0-9a-f]{1,4}$/.test(g || '0')) throw new Error(`Invalid IPv6 group "${g}".`); return n; });
    return { version: 6, address: s.toLowerCase(), groups, v4tail };
  }
  throw new Error('Enter an IPv4 (192.0.2.1) or IPv6 (2001:db8::1) address.');
}
export function classifyIp(input) {
  const ip = parseIpAddress(input);
  const classes = [];
  if (ip.version === 4) {
    const [a, b, c] = ip.octets;
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) classes.push('private (RFC1918)');
    if (a === 127) classes.push('loopback');
    if (a === 169 && b === 254) classes.push('link-local (APIPA)');
    if (a === 100 && b >= 64 && b <= 127) classes.push('CGNAT shared address space (RFC6598)');
    if (a >= 224 && a <= 239) classes.push('multicast');
    if (a === 0) classes.push('software / unspecified range');
    if (a === 192 && b === 0 && c === 2) classes.push('TEST-NET-1 documentation');
    if (a === 198 && b === 51 && c === 100) classes.push('TEST-NET-2 documentation');
    if (a === 203 && b === 0 && c === 113) classes.push('TEST-NET-3 documentation');
    if (a === 198 && (b === 18 || b === 19)) classes.push('benchmarking (RFC2544)');
    if (a === 240 || a > 240) classes.push(a === 255 && ip.address === '255.255.255.255' ? 'limited broadcast' : 'reserved');
    if (!classes.length) classes.push('public');
    return {
      ...ip, classes, isPublic: classes.includes('public'),
      binary: ip.octets.map((o) => o.toString(2).padStart(8, '0')).join('.'),
      hex: `0x${ip.int.toString(16).padStart(8, '0')}`, decimal: ip.int,
      reverseDns: `${[...ip.octets].reverse().join('.')}.in-addr.arpa`,
    };
  }
  const g = ip.groups;
  const isZero = g.every((n) => n === 0);
  if (isZero) classes.push('unspecified ::');
  if (g.slice(0, 7).every((n) => n === 0) && g[7] === 1) classes.push('loopback ::1');
  if ((g[0] & 0xffc0) === 0xfe80) classes.push('link-local fe80::/10');
  if ((g[0] & 0xfe00) === 0xfc00) classes.push('unique local fc00::/7 (private)');
  if ((g[0] & 0xff00) === 0xff00) classes.push('multicast ff00::/8');
  if (g[0] === 0x2001 && g[1] === 0x0db8) classes.push('documentation 2001:db8::/32');
  if (g[0] === 0x2001 && g[1] === 0x0002) classes.push('benchmarking 2001:2::/48');
  if (g.slice(0, 5).every((n) => n === 0) && g[5] === 0xffff) classes.push('IPv4-mapped');
  if (!classes.length) classes.push('public (global unicast, likely)');
  const hexGroups = g.map((n) => n.toString(16).padStart(4, '0'));
  return {
    ...ip, classes, isPublic: classes.some((c) => c.startsWith('public')),
    expanded: hexGroups.join(':'),
    binary: g.map((n) => n.toString(2).padStart(16, '0')).join(':'),
    hex: `0x${hexGroups.join('')}`,
    reverseDns: `${hexGroups.join('').split('').reverse().join('.')}.ip6.arpa`,
  };
}
export function ipPivots(input) {
  const ip = classifyIp(input);
  const a = encodeURIComponent(ip.address);
  const links = [
    { label: 'BGP.tools', url: `https://bgp.tools/search?q=${a}` },
    { label: 'RIPEstat', url: `https://stat.ripe.net/${a}` },
    { label: 'ipinfo (public page)', url: `https://ipinfo.io/${a}` },
    { label: 'AbuseIPDB check', url: `https://www.abuseipdb.com/check/${a}` },
    { label: 'VirusTotal IP', url: `https://www.virustotal.com/gui/ip-address/${a}` },
    { label: 'Shodan host', url: `https://www.shodan.io/host/${a}` },
    { label: 'Google exact IP', url: `https://www.google.com/search?q=${encodeURIComponent(`"${ip.address}"`)}` },
  ];
  return { ip, links };
}

/* ================= dorks + archive (157/158) ================= */
export function buildDork(opts = {}) {
  const clean = (v) => String(v ?? '').trim();
  const parts = [];
  const explain = [];
  const add = (token, why) => { if (token) { parts.push(token); explain.push(`${token} — ${why}`); } };
  if (clean(opts.terms)) add(clean(opts.terms), 'search terms');
  if (clean(opts.exact)) add(`"${clean(opts.exact).replace(/"/g, '')}"`, 'exact phrase');
  if (clean(opts.site)) add(`site:${clean(opts.site).replace(/^https?:\/\//, '').replace(/\/.*$/, '')}`, 'limit to site/domain');
  if (clean(opts.filetype)) add(`filetype:${clean(opts.filetype).replace(/^\./, '')}`, 'file extension');
  if (clean(opts.ext)) add(`ext:${clean(opts.ext).replace(/^\./, '')}`, 'extension (Google alias)');
  if (clean(opts.intitle)) add(`intitle:${clean(opts.intitle)}`, 'word in page title');
  if (clean(opts.inurl)) add(`inurl:${clean(opts.inurl)}`, 'word in URL');
  if (clean(opts.intext)) add(`intext:${clean(opts.intext)}`, 'word in page body');
  for (const ex of String(opts.exclude ?? '').split(/[\s,]+/).filter(Boolean)) add(`-${ex}`, 'exclude term');
  if (clean(opts.before)) add(`before:${clean(opts.before)}`, 'published before date (YYYY-MM-DD)');
  if (clean(opts.after)) add(`after:${clean(opts.after)}`, 'published after date (YYYY-MM-DD)');
  const query = parts.join(' ');
  if (!query) throw new Error('Add at least one term, site, or operator.');
  const q = encodeURIComponent(query);
  const engine = String(opts.engine || 'google').toLowerCase();
  const links = [
    { label: 'Google', url: `https://www.google.com/search?q=${q}` },
    { label: 'DuckDuckGo', url: `https://duckduckgo.com/?q=${q}` },
    { label: 'Bing', url: `https://www.bing.com/search?q=${q}` },
    { label: 'GitHub code', url: `https://github.com/search?q=${q}&type=code` },
  ];
  const primary = links.find((l) => l.label.toLowerCase().startsWith(engine)) || links[0];
  return { query, explain, links, primary };
}
export const DORK_PRESETS = [
  { label: 'Exposed config files on a domain', opts: { site: 'example.com', filetype: 'env' } },
  { label: 'PDF documents', opts: { terms: 'annual report', filetype: 'pdf' } },
  { label: 'Login pages', opts: { site: 'example.com', inurl: 'login' } },
  { label: 'Directory listings', opts: { intitle: '"index of"', terms: 'backup' } },
  { label: 'GitHub secrets pattern', opts: { engine: 'github', terms: 'filename:.env DB_PASSWORD' } },
];
export function archiveLinks(input) {
  let s = String(input ?? '').trim();
  if (!s) throw new Error('Enter a URL to build archive links for.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let url;
  try { url = new URL(s); } catch { throw new Error(`"${s}" is not a valid URL.`); }
  const full = url.href;
  const noScheme = full.replace(/^https?:\/\//, '');
  const enc = encodeURIComponent(full);
  return {
    url: full,
    links: [
      { label: 'Wayback latest snapshot', url: `https://web.archive.org/web/${full}` },
      { label: 'Wayback calendar (all captures)', url: `https://web.archive.org/web/*/${noScheme}` },
      { label: 'Wayback CDX API (JSON list)', url: `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(noScheme)}&output=json&fl=timestamp,original,statuscode&collapse=digest` },
      { label: 'Wayback timemap', url: `https://web.archive.org/web/timemap/link/${full}` },
      { label: 'Save this page now (Wayback)', url: `https://web.archive.org/save/${full}` },
      { label: 'archive.today search', url: `https://archive.ph/newest/${full}` },
      { label: 'Google cache-style search', url: `https://www.google.com/search?q=${encodeURIComponent(`cache:${full}`)}` },
      { label: 'DuckDuckGo exact URL', url: `https://duckduckgo.com/?q=${encodeURIComponent(`"${full}"`)}` },
      { label: 'urlscan search', url: `https://urlscan.io/search/#${encodeURIComponent(`page.url:"${full}"`)}` },
    ],
    availabilityApi: `https://archive.org/wayback/available?url=${enc}`,
  };
}

/* ================= magic bytes (159) ================= */
export const MAGIC_SIGNATURES = [
  ['JPEG image', 'jpg', [0xff, 0xd8, 0xff]], ['PNG image', 'png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ['GIF image', 'gif', [0x47, 0x49, 0x46, 0x38]], ['WebP image', 'webp', [0x52, 0x49, 0x46, 0x46], 0, 'WEBP@8'],
  ['BMP image', 'bmp', [0x42, 0x4d]], ['TIFF image (LE)', 'tif', [0x49, 0x49, 0x2a, 0x00]],
  ['TIFF image (BE)', 'tif', [0x4d, 0x4d, 0x00, 0x2a]], ['ICO icon', 'ico', [0x00, 0x00, 0x01, 0x00]],
  ['PDF document', 'pdf', [0x25, 0x50, 0x44, 0x46, 0x2d]],
  ['ZIP archive (also DOCX/XLSX/PPTX/JAR/APK/EPUB)', 'zip', [0x50, 0x4b, 0x03, 0x04]],
  ['ZIP empty archive', 'zip', [0x50, 0x4b, 0x05, 0x06]], ['RAR archive', 'rar', [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]],
  ['7-Zip archive', '7z', [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]], ['gzip archive', 'gz', [0x1f, 0x8b]],
  ['bzip2 archive', 'bz2', [0x42, 0x5a, 0x68]], ['XZ archive', 'xz', [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00]],
  ['Zstandard archive', 'zst', [0x28, 0xb5, 0x2f, 0xfd]], ['tar archive', 'tar', [0x75, 0x73, 0x74, 0x61, 0x72], 257],
  ['Windows EXE/DLL (MZ)', 'exe', [0x4d, 0x5a]], ['ELF executable (Linux)', 'elf', [0x7f, 0x45, 0x4c, 0x46]],
  ['Mach-O executable (64-bit)', 'macho', [0xcf, 0xfa, 0xed, 0xfe]], ['Mach-O executable (32-bit)', 'macho', [0xce, 0xfa, 0xed, 0xfe]],
  ['Java class file', 'class', [0xca, 0xfe, 0xba, 0xbe]], ['WebAssembly module', 'wasm', [0x00, 0x61, 0x73, 0x6d]],
  ['MP3 audio (ID3)', 'mp3', [0x49, 0x44, 0x33]], ['MP3 audio (frame sync)', 'mp3', [0xff, 0xfb]],
  ['FLAC audio', 'flac', [0x66, 0x4c, 0x61, 0x43]], ['Ogg container (Opus/Vorbis/WebM-era)', 'ogg', [0x4f, 0x67, 0x67, 0x53]],
  ['WAV audio', 'wav', [0x52, 0x49, 0x46, 0x46], 0, 'WAVE@8'], ['AVI video', 'avi', [0x52, 0x49, 0x46, 0x46], 0, 'AVI @8'],
  ['MP4/MOV video (ftyp)', 'mp4', [0x66, 0x74, 0x79, 0x70], 4], ['WebM/Matroska video', 'webm', [0x1a, 0x45, 0xdf, 0xa3]],
  ['MIDI file', 'mid', [0x4d, 0x54, 0x68, 0x64]], ['SQLite database', 'sqlite', [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65]],
  ['OLE2 document (DOC/XLS/PPT legacy)', 'doc', [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]],
  ['RTF document', 'rtf', [0x7b, 0x5c, 0x72, 0x74, 0x66]], ['PostScript', 'ps', [0x25, 0x21, 0x50, 0x53]],
  ['Parquet data', 'parquet', [0x50, 0x41, 0x52, 0x31]], ['AVIF/HEIC image (ftyp)', 'avif', [0x66, 0x74, 0x79, 0x70], 4, 'avif@8|heic@8|mif1@8'],
];
export function shannonEntropy(bytes) {
  const b = bytesOf(bytes);
  if (!b.length) return 0;
  const counts = new Array(256).fill(0);
  for (const x of b) counts[x] += 1;
  let h = 0;
  for (const c of counts) { if (c) { const p = c / b.length; h -= p * Math.log2(p); } }
  return Math.round(h * 1000) / 1000;
}
export function extractStrings(bytes, { minLength = 4, max = 200 } = {}) {
  const b = bytesOf(bytes);
  const out = [];
  let cur = '';
  const flush = () => { if (cur.length >= minLength && out.length < max) out.push(cur); cur = ''; };
  for (const x of b) {
    if (x >= 32 && x <= 126) cur += String.fromCharCode(x); else flush();
    if (out.length >= max) break;
  }
  flush();
  // UTF-16LE strings
  let cur16 = '';
  const flush16 = () => { if (cur16.length >= minLength && out.length < max) out.push(cur16); cur16 = ''; };
  for (let i = 0; i + 1 < b.length; i += 2) {
    if (b[i] >= 32 && b[i] <= 126 && b[i + 1] === 0) cur16 += String.fromCharCode(b[i]); else flush16();
    if (out.length >= max) break;
  }
  flush16();
  return out;
}
export function hexDump(bytes, { offset = 0, length = 512 } = {}) {
  const b = bytesOf(bytes).slice(offset, offset + length);
  const lines = [];
  for (let i = 0; i < b.length; i += 16) {
    const chunk = b.slice(i, i + 16);
    const hex = [...chunk].map((x) => x.toString(16).padStart(2, '0')).join(' ');
    const ascii = [...chunk].map((x) => (x >= 32 && x <= 126 ? String.fromCharCode(x) : '.')).join('');
    lines.push(`${(offset + i).toString(16).padStart(8, '0')}  ${hex.padEnd(47)}  |${ascii}|`);
  }
  return lines.join('\n');
}
export function inspectMagicBytes(bytes, filename = '') {
  const b = bytesOf(bytes);
  if (!b.length) throw new Error('Empty file — nothing to inspect.');
  const matches = [];
  for (const [name, ext, sig, at = 0, extra] of MAGIC_SIGNATURES) {
    if (b.length < at + sig.length) continue;
    if (!sig.every((v, i) => b[at + i] === v)) continue;
    if (extra) {
      const ok = extra.split('|').some((spec) => {
        const [text, pos] = spec.split('@');
        return [...text].every((ch, i) => b[Number(pos) + i] === ch.charCodeAt(0));
      });
      if (!ok) continue;
    }
    matches.push({ name, ext, offset: at });
  }
  // ftyp brand refinement
  let brand = '';
  if (b.length >= 12 && String.fromCharCode(...b.slice(4, 8)) === 'ftyp') {
    brand = String.fromCharCode(...b.slice(8, 12)).trim();
  }
  const declaredExt = (String(filename).match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
  const zipFamily = ['zip', 'docx', 'xlsx', 'pptx', 'jar', 'apk', 'epub', 'odt', 'ods', 'odp'];
  const mp4Family = ['mp4', 'm4v', 'mov', 'm4a', '3gp', 'avif', 'heic', 'heif'];
  let mismatch = false;
  if (declaredExt && matches.length) {
    mismatch = !matches.some((m) => m.ext === declaredExt
      || (m.ext === 'zip' && zipFamily.includes(declaredExt))
      || (m.ext === 'mp4' && mp4Family.includes(declaredExt))
      || (m.ext === 'jpg' && declaredExt === 'jpeg')
      || (m.ext === 'tif' && declaredExt === 'tiff')
      || (m.ext === 'webm' && declaredExt === 'mkv'));
  }
  const textLike = b.slice(0, 1024).every((x) => x === 9 || x === 10 || x === 13 || (x >= 32 && x <= 126) || x >= 128);
  return {
    size: b.length, matches, brand, declaredExt, mismatch,
    detected: matches[0]?.name || (textLike ? 'Plain text (no binary signature)' : 'Unknown binary format'),
    entropy: shannonEntropy(b.slice(0, 65536)),
    hex: hexDump(b, { length: 512 }),
    strings: extractStrings(b.slice(0, 262144)),
    warnings: [
      ...(mismatch ? [`Extension mismatch: file is named .${declaredExt} but magic bytes say ${matches[0].name}. Treat with suspicion — renamed executables/archives are a classic trick.`] : []),
      ...(matches.some((m) => /EXE|ELF|Mach-O/.test(m.name)) ? ['This is an executable binary. Do not run files from untrusted sources.'] : []),
    ],
  };
}

/* ================= email headers (160) ================= */
export function parseEmailHeaders(raw) {
  const text = String(raw ?? '');
  if (!text.trim()) throw new Error('Paste raw email headers (or a full .eml) to analyse.');
  const headerBlock = text.split(/\r?\n\r?\n/)[0];
  const unfolded = headerBlock.replace(/\r?\n[ \t]+/g, ' ');
  const fields = [];
  for (const line of unfolded.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z0-9-]+):\s?(.*)$/);
    if (m) fields.push({ name: m[1], value: m[2].trim() });
  }
  if (!fields.length) throw new Error('No "Header: value" lines found — paste the raw headers, not the message body.');
  const get = (name) => fields.filter((f) => f.name.toLowerCase() === name.toLowerCase()).map((f) => f.value);
  const first = (name) => get(name)[0] || '';
  const addrOf = (v) => (String(v).match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0] || '').toLowerCase();
  const domainOf = (v) => addrOf(v).split('@')[1] || '';
  const hops = get('Received').map((value, i) => {
    const from = value.match(/\bfrom\s+([^\s(]+)/i)?.[1] || '';
    const by = value.match(/\bby\s+([^\s(]+)/i)?.[1] || '';
    const withProto = value.match(/\bwith\s+([A-Za-z0-9-]+)/i)?.[1] || '';
    const dateText = value.split(';').pop().trim();
    const date = Date.parse(dateText);
    const ips = [...value.matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)].map((m) => m[0]);
    return { index: i, from, by, with: withProto, dateText, timestamp: Number.isFinite(date) ? date : null, ips, raw: value };
  });
  // Received headers are newest-first; timeline oldest-first with delays.
  const timeline = [...hops].reverse().map((hop, i, arr) => ({
    ...hop,
    delaySec: i > 0 && hop.timestamp && arr[i - 1].timestamp
      ? Math.round((hop.timestamp - arr[i - 1].timestamp) / 1000) : null,
  }));
  const authRaw = [...get('Authentication-Results'), ...get('ARC-Authentication-Results')].join(' ; ');
  const auth = {};
  for (const mech of ['spf', 'dkim', 'dmarc', 'arc']) {
    const m = authRaw.match(new RegExp(`\\b${mech}\\s*=\\s*([a-z]+)`, 'i'));
    if (m) auth[mech] = m[1].toLowerCase();
  }
  const from = first('From'); const replyTo = first('Reply-To'); const returnPath = first('Return-Path');
  const flags = [];
  if (replyTo && domainOf(replyTo) && domainOf(replyTo) !== domainOf(from)) {
    flags.push(`Reply-To domain (${domainOf(replyTo)}) differs from From domain (${domainOf(from)}) — classic phishing pattern if unexpected.`);
  }
  if (returnPath && domainOf(returnPath) && domainOf(returnPath) !== domainOf(from)) {
    flags.push(`Return-Path domain (${domainOf(returnPath)}) differs from From domain (${domainOf(from)}) — common for mailing lists, suspicious for direct mail.`);
  }
  for (const [mech, result] of Object.entries(auth)) {
    if (['fail', 'softfail', 'none', 'neutral', 'temperror', 'permerror'].includes(result)) {
      flags.push(`${mech.toUpperCase()} result is "${result}" — sender authentication did not cleanly pass.`);
    }
  }
  if (!authRaw) flags.push('No Authentication-Results header — SPF/DKIM/DMARC verdicts are not recorded in what you pasted.');
  if (timeline.some((h) => h.delaySec != null && h.delaySec < 0)) flags.push('A hop timestamp goes backwards — clock skew or forged Received headers possible.');
  if (timeline.some((h) => h.delaySec != null && h.delaySec > 86400)) flags.push('A hop delay exceeds 24h — greylisting, queueing, or forged timestamps.');
  const allIps = [...new Set(fields.flatMap((f) => [...f.value.matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)].map((m) => m[0])))];
  return {
    fields, from, to: first('To'), replyTo, returnPath,
    subject: first('Subject'), date: first('Date'), messageId: first('Message-ID'),
    messageIdDomain: (first('Message-ID').match(/@([^>\s]+)>?/)?.[1] || '').toLowerCase(),
    hops, timeline, auth, authRaw, flags, ips: allIps,
    originatingIp: timeline.find((h) => h.ips.length)?.ips[0] || '',
  };
}
export const defang = (text) => String(text ?? '')
  .replace(/https:\/\//gi, 'hxxps://').replace(/http:\/\//gi, 'hxxp://')
  .replace(/([a-z0-9])\.(?=[a-z0-9])/gi, '$1[.]')
  .replace(/@/g, '[@]');
export const refang = (text) => String(text ?? '')
  .replace(/hxxps:\/\//gi, 'https://').replace(/hxxp:\/\//gi, 'http://')
  .replace(/\[\.\]/g, '.').replace(/\(\.\)/g, '.').replace(/\[@\]/g, '@').replace(/\[at\]/gi, '@');

/* ================= phone (162) ================= */
export const CALLING_CODES = {
  1: 'USA / Canada / NANP', 7: 'Russia / Kazakhstan', 20: 'Egypt', 27: 'South Africa', 30: 'Greece',
  31: 'Netherlands', 32: 'Belgium', 33: 'France', 34: 'Spain', 36: 'Hungary', 39: 'Italy', 40: 'Romania',
  41: 'Switzerland', 43: 'Austria', 44: 'United Kingdom', 45: 'Denmark', 46: 'Sweden', 47: 'Norway',
  48: 'Poland', 49: 'Germany', 52: 'Mexico', 55: 'Brazil', 61: 'Australia', 64: 'New Zealand',
  65: 'Singapore', 81: 'Japan', 82: 'South Korea', 86: 'China', 90: 'Türkiye', 91: 'India',
  92: 'Pakistan', 94: 'Sri Lanka', 234: 'Nigeria', 254: 'Kenya', 353: 'Ireland', 358: 'Finland',
  380: 'Ukraine', 420: 'Czechia', 852: 'Hong Kong', 880: 'Bangladesh', 971: 'UAE', 972: 'Israel',
  966: 'Saudi Arabia',
};
export function parsePhone(input, { defaultCountry = '44' } = {}) {
  let s = String(input ?? '').trim();
  if (!s) throw new Error('Enter a phone number, e.g. +44 7700 900123 or 07700 900123.');
  s = s.replace(/^(?:tel:|phone:)/i, '');
  const hasPlus = s.trimStart().startsWith('+') || s.trimStart().startsWith('00');
  let digits = s.replace(/\D/g, '');
  if (s.trimStart().startsWith('00')) digits = digits.slice(2);
  if (!hasPlus && digits.startsWith('0')) digits = String(defaultCountry) + digits.slice(1);
  else if (!hasPlus && !Object.keys(CALLING_CODES).some((c) => digits.startsWith(c))) {
    digits = String(defaultCountry) + digits;
  }
  if (digits.length < 7 || digits.length > 15) throw new Error('Phone numbers are 7-15 digits in international format (E.164).');
  let code = '';
  for (const len of [3, 2, 1]) {
    const cand = digits.slice(0, len);
    if (CALLING_CODES[cand]) { code = cand; break; }
  }
  if (!code) { code = digits.slice(0, 1); }
  const national = digits.slice(code.length);
  const country = CALLING_CODES[code] || 'Unknown calling code';
  let typeGuess = 'unknown (pattern guess only)';
  let nationalFormat = national;
  if (code === '44') {
    nationalFormat = `0${national}`;
    if (/^7[1-9]/.test(national)) typeGuess = 'UK mobile (07xxx pattern)';
    else if (/^20/.test(national)) typeGuess = 'UK London landline (020 pattern)';
    else if (/^1/.test(national) || /^2/.test(national)) typeGuess = 'UK landline (01/02 pattern)';
    else if (/^800|^808/.test(national)) typeGuess = 'UK freephone (0800/0808 pattern)';
    else if (/^3/.test(national)) typeGuess = 'UK non-geographic (03 pattern)';
  } else if (code === '1' && national.length === 10) {
    nationalFormat = `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`;
    typeGuess = 'NANP — mobile/landline not distinguishable from number alone';
  } else if (/^[6-9]/.test(national) && ['91', '92', '880'].includes(code)) {
    typeGuess = 'likely mobile (leading digit pattern)';
  }
  const e164 = `+${digits}`;
  return {
    input, e164, callingCode: code, country, nationalNumber: national,
    nationalFormat, rfc3966: `tel:${e164}`, typeGuess,
    whatsapp: `https://wa.me/${digits}`,
    pivots: [
      { label: 'Google exact number', url: `https://www.google.com/search?q=${encodeURIComponent(`"${e164}" OR "${nationalFormat}"`)}` },
      { label: 'DuckDuckGo exact number', url: `https://duckduckgo.com/?q=${encodeURIComponent(`"${e164}"`)}` },
      { label: 'WhatsApp link (only message with consent)', url: `https://wa.me/${digits}` },
    ],
    warnings: ['Carrier/region from number patterns is a guess — numbers are ported between carriers and countries of registration ≠ current location.'],
  };
}

/* ================= payload inspector (163) ================= */
const URL_SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly', 'shorturl.at', 'rb.gy', 'cutt.ly'];
export function inspectPayload(input) {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error('Paste a QR/barcode payload, or upload an image to decode.');
  const warnings = [];
  let type = 'text'; const fields = {};
  if (/^https?:\/\//i.test(raw)) {
    type = 'url';
    try {
      const u = new URL(raw);
      fields.url = raw; fields.host = u.hostname; fields.protocol = u.protocol;
      fields.path = u.pathname; fields.query = u.search;
      if (u.username) warnings.push('URL contains embedded credentials (user@host) — a classic phishing disguise; the real host is after the @.');
      if (/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)) warnings.push('Host is a raw IP address, not a domain — unusual for legitimate links.');
      if (u.hostname.includes('xn--')) warnings.push('Punycode host — possible lookalike/homograph domain.');
      if (URL_SHORTENERS.includes(u.hostname.replace(/^www\./, ''))) warnings.push('URL shortener — destination is hidden until opened. Expand it in a sandbox first.');
      if (u.protocol === 'http:') warnings.push('Plain HTTP — traffic would be unencrypted.');
      if (/[?&](utm_|fbclid|gclid)/.test(u.search)) warnings.push('Contains tracking parameters.');
    } catch { warnings.push('Looks like a URL but does not parse cleanly.'); }
  } else if (/^WIFI:/i.test(raw)) {
    type = 'wifi';
    for (const part of raw.slice(5).split(';')) {
      const m = part.match(/^([A-Z]):(.*)$/i);
      if (m) fields[m[1].toUpperCase()] = m[2].replace(/\\([\\;,:"])/g, '$1');
    }
    fields.ssid = fields.S || ''; fields.security = fields.T || 'nopass';
    if (/nopass|open/i.test(fields.security)) warnings.push('Open Wi-Fi network (no password) — joining exposes your traffic to the operator.');
    if (fields.P) warnings.push('Payload contains the Wi-Fi password in plain text.');
  } else if (/^mailto:/i.test(raw)) {
    type = 'mailto';
    const [addr, query = ''] = raw.slice(7).split('?');
    fields.email = decodeURIComponent(addr);
    const params = new URLSearchParams(query);
    fields.subject = params.get('subject') || ''; fields.body = params.get('body') || '';
  } else if (/^tel:/i.test(raw)) { type = 'tel'; fields.number = raw.slice(4); }
  else if (/^(sms|smsto):/i.test(raw)) {
    type = 'sms';
    const rest = raw.replace(/^(sms|smsto):/i, '');
    const [num, ...restParts] = rest.split(/[:?]/);
    fields.number = num; fields.body = restParts.join(':').replace(/^body=/, '');
    warnings.push('SMS payloads can trigger premium-rate messages — check the number before sending.');
  } else if (/^geo:/i.test(raw)) {
    type = 'geo';
    const p = parseCoordinates(raw);
    fields.lat = p.lat; fields.lon = p.lon;
    Object.assign(fields, formatCoordinates(p.lat, p.lon));
  } else if (/^BEGIN:VCARD/i.test(raw)) {
    type = 'vcard';
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^([A-Z-]+)(?:;[^:]*)?:(.*)$/i);
      if (m && !['BEGIN', 'END', 'VERSION'].includes(m[1].toUpperCase())) fields[m[1].toUpperCase()] = m[2];
    }
  } else if (/^(bitcoin|ethereum|litecoin|dogecoin):/i.test(raw) || /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,}$/.test(raw) || /^0x[0-9a-fA-F]{40}$/.test(raw)) {
    type = 'crypto';
    fields.address = raw.replace(/^[a-z]+:/i, '').split('?')[0];
    warnings.push('Crypto payment payload — verify the full address character-by-character; payments are irreversible.');
  } else if (/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(raw)) {
    type = 'email'; fields.email = raw;
  } else if (/^\d{8}$|^\d{12,14}$/.test(raw.replace(/\s/g, ''))) {
    type = 'barcode-number'; fields.code = raw.replace(/\s/g, '');
    fields.note = 'EAN/UPC-style numeric barcode payload.';
  }
  return { type, raw, fields, warnings, defanged: defang(raw) };
}

/* ================= IOC extractor (164) ================= */
export function extractIocs(text, { defanged = false } = {}) {
  const src = refang(String(text ?? ''));
  const uniq = (arr) => [...new Set(arr)];
  const ipv4 = uniq([...src.matchAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)].map((m) => m[0])
    .filter((ip) => ip.split('.').every((o) => Number(o) <= 255)));
  const ipv6 = uniq([...src.matchAll(/\b(?:[0-9a-f]{1,4}:){2,7}[0-9a-f]{1,4}\b/gi)].map((m) => m[0])
    .filter((ip) => { try { parseIpAddress(ip); return true; } catch { return false; } }));
  const urls = uniq([...src.matchAll(/https?:\/\/[^\s<>"')\]]+/gi)].map((m) => m[0].replace(/[.,;]+$/, '')));
  const emails = uniq([...src.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0].toLowerCase())
    .filter((e) => /\.[a-z]{2,}$/i.test(e)));
  const urlHosts = new Set(urls.map((u) => { try { return new URL(u).hostname; } catch { return ''; } }));
  const emailDomains = new Set(emails.map((e) => e.split('@')[1]));
  const domains = uniq([...src.matchAll(/\b(?:[a-z0-9-]+\.)+[a-z]{2,24}\b/gi)].map((m) => m[0].toLowerCase())
    .filter((d) => !/^\d+\.\d+$/.test(d) && !ipv4.includes(d)
      && !/\.(png|jpg|jpeg|gif|css|js|html|php|exe|dll|txt|log|json|xml)$/i.test(d)
      && !urlHosts.has(d) && !emailDomains.has(d)));
  const hashes = {
    md5: uniq([...src.matchAll(/\b[0-9a-f]{32}\b/gi)].map((m) => m[0].toLowerCase())),
    sha1: uniq([...src.matchAll(/\b[0-9a-f]{40}\b/gi)].map((m) => m[0].toLowerCase())),
    sha256: uniq([...src.matchAll(/\b[0-9a-f]{64}\b/gi)].map((m) => m[0].toLowerCase())),
  };
  // A 64-hex string contains 32/40-hex substrings only at word boundaries — \b guards above prevent most overlap.
  const btc = uniq([...src.matchAll(/\b(?:bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,39})\b/g)].map((m) => m[0]));
  const eth = uniq([...src.matchAll(/\b0x[0-9a-fA-F]{40}\b/g)].map((m) => m[0]));
  const result = { ipv4, ipv6, urls, emails, domains, hashes, btc, eth };
  result.total = ipv4.length + ipv6.length + urls.length + emails.length + domains.length
    + hashes.md5.length + hashes.sha1.length + hashes.sha256.length + btc.length + eth.length;
  if (defanged) {
    const d = (arr) => arr.map(defang);
    return {
      ipv4: d(ipv4), ipv6, urls: d(urls), emails: d(emails), domains: d(domains),
      hashes, btc, eth, total: result.total, defanged: true,
    };
  }
  return result;
}
export function iocsToCsv(iocs) {
  const rows = [['type', 'value']];
  const push = (type, arr) => arr.forEach((v) => rows.push([type, v]));
  push('ipv4', iocs.ipv4); push('ipv6', iocs.ipv6); push('url', iocs.urls);
  push('email', iocs.emails); push('domain', iocs.domains);
  push('md5', iocs.hashes.md5); push('sha1', iocs.hashes.sha1); push('sha256', iocs.hashes.sha256);
  push('btc', iocs.btc); push('eth', iocs.eth);
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
}

/* ================= case notes model (165) ================= */
export const CASE_NOTES_KEY = 'vorhand-tools:osint-cases';
let caseSeq = 0;
const newId = (prefix) => `${prefix}-${Date.now().toString(36)}-${(caseSeq += 1).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export function createCase(title, now = new Date()) {
  return {
    id: newId('case'), title: String(title || 'Untitled case').trim() || 'Untitled case',
    createdAt: now.toISOString(), entries: [], checklist: [],
  };
}
export function addCaseEntry(caseObj, { text, tags = [], kind = 'note' } = {}, now = new Date()) {
  if (!String(text ?? '').trim()) throw new Error('Entry text is empty.');
  const entry = {
    id: newId('entry'), at: now.toISOString(), kind,
    text: String(text).trim(),
    tags: (Array.isArray(tags) ? tags : String(tags).split(',')).map((t) => String(t).trim().toLowerCase()).filter(Boolean),
  };
  return { ...caseObj, entries: [...caseObj.entries, entry] };
}
export function addChecklistItem(caseObj, label) {
  if (!String(label ?? '').trim()) throw new Error('Checklist label is empty.');
  return { ...caseObj, checklist: [...caseObj.checklist, { id: newId('check'), label: String(label).trim(), done: false }] };
}
export function toggleChecklistItem(caseObj, itemId) {
  return {
    ...caseObj,
    checklist: caseObj.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c)),
  };
}
export function searchCases(cases, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return cases;
  return cases.filter((c) => c.title.toLowerCase().includes(q)
    || c.entries.some((e) => e.text.toLowerCase().includes(q) || e.tags.some((t) => t.includes(q)))
    || c.checklist.some((i) => i.label.toLowerCase().includes(q)));
}
export function exportCaseMarkdown(caseObj) {
  const lines = [`# ${caseObj.title}`, '', `Created: ${caseObj.createdAt}`, '', '## Timeline', ''];
  for (const e of [...caseObj.entries].sort((a, b) => a.at.localeCompare(b.at))) {
    lines.push(`- **${e.at}** (${e.kind})${e.tags.length ? ` [${e.tags.join(', ')}]` : ''} — ${e.text}`);
  }
  if (caseObj.checklist.length) {
    lines.push('', '## IOC / lead checklist', '');
    for (const c of caseObj.checklist) lines.push(`- [${c.done ? 'x' : ' '}] ${c.label}`);
  }
  lines.push('', '_Exported from LAZER TOOLS OSINT Case Notes (local-only)._');
  return lines.join('\n');
}
export function parseCasesJson(text) {
  const data = JSON.parse(String(text ?? ''));
  const arr = Array.isArray(data) ? data : data.cases;
  if (!Array.isArray(arr)) throw new Error('Expected a JSON array of cases (or {cases:[...]}).');
  return arr.map((c) => ({
    id: String(c.id || newId('case')), title: String(c.title || 'Untitled case'),
    createdAt: String(c.createdAt || new Date().toISOString()),
    entries: Array.isArray(c.entries) ? c.entries.map((e) => ({
      id: String(e.id || newId('entry')), at: String(e.at || new Date().toISOString()),
      kind: String(e.kind || 'note'), text: String(e.text || ''),
      tags: Array.isArray(e.tags) ? e.tags.map(String) : [],
    })) : [],
    checklist: Array.isArray(c.checklist) ? c.checklist.map((i) => ({
      id: String(i.id || newId('check')), label: String(i.label || ''), done: Boolean(i.done),
    })) : [],
  }));
}

/* ================= image forensics (151/161) ================= */
const JPEG_MARKERS = {
  0xc0: 'SOF0 baseline', 0xc1: 'SOF1', 0xc2: 'SOF2 progressive', 0xc4: 'DHT Huffman tables',
  0xdb: 'DQT quantisation tables', 0xdd: 'DRI restart interval', 0xda: 'SOS scan data',
  0xe0: 'APP0 JFIF', 0xe1: 'APP1 EXIF/XMP', 0xe2: 'APP2 ICC profile', 0xed: 'APP13 Photoshop/IPTC',
  0xee: 'APP14 Adobe', 0xfe: 'COM comment',
};
export function parseJpegStructure(bytes) {
  const b = bytesOf(bytes);
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return { isJpeg: false, segments: [] };
  const segments = [];
  let offset = 2; let width = null; let height = null; let bitDepth = null; let components = null;
  let iccProfile = ''; const comments = [];
  while (offset + 4 <= b.length) {
    if (b[offset] !== 0xff) break;
    const marker = b[offset + 1];
    if (marker === 0xd9) { segments.push({ marker: 'FFD9', name: 'EOI end of image', offset, length: 2 }); break; }
    if (marker === 0xda) {
      segments.push({ marker: 'FFDA', name: JPEG_MARKERS[0xda], offset, length: b.length - offset });
      break;
    }
    const len = (b[offset + 2] << 8) | b[offset + 3];
    if (len < 2 || offset + 2 + len > b.length) break;
    const dataAt = offset + 4;
    const seg = {
      marker: `FF${marker.toString(16).toUpperCase().padStart(2, '0')}`,
      name: JPEG_MARKERS[marker] || `APP${marker - 0xe0} / other`, offset, length: len + 2,
    };
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      bitDepth = b[dataAt];
      height = (b[dataAt + 1] << 8) | b[dataAt + 2];
      width = (b[dataAt + 3] << 8) | b[dataAt + 4];
      components = b[dataAt + 5];
      seg.detail = `${width}x${height}, ${bitDepth}-bit, ${components} components`;
    }
    if (marker === 0xe1) {
      const head = String.fromCharCode(...b.slice(dataAt, Math.min(dataAt + 29, b.length)));
      seg.detail = head.startsWith('Exif') ? 'EXIF' : head.includes('xap/1.0') ? 'XMP' : 'APP1 other';
    }
    if (marker === 0xe2) {
      iccProfile = String.fromCharCode(...b.slice(dataAt, dataAt + 12)).replace(/\0.*$/, '');
      seg.detail = iccProfile;
    }
    if (marker === 0xfe) {
      const comment = new TextDecoder().decode(b.slice(dataAt, offset + 2 + len));
      comments.push(comment); seg.detail = comment.slice(0, 80);
    }
    segments.push(seg);
    offset += 2 + len;
  }
  return { isJpeg: true, segments, width, height, bitDepth, components, iccProfile, comments };
}
export function parsePngStructure(bytes) {
  const b = bytesOf(bytes);
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length < 8 || !sig.every((v, i) => b[i] === v)) return { isPng: false, chunks: [] };
  const chunks = []; const textEntries = {};
  let offset = 8; let width = null; let height = null; let bitDepth = null; let colorType = null;
  let iccProfile = '';
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  while (offset + 12 <= b.length) {
    const len = dv.getUint32(offset);
    const type = String.fromCharCode(...b.slice(offset + 4, offset + 8));
    const dataAt = offset + 8;
    if (dataAt + len > b.length) break;
    const chunk = { type, offset, length: len };
    if (type === 'IHDR' && len >= 13) {
      width = dv.getUint32(dataAt); height = dv.getUint32(dataAt + 4);
      bitDepth = b[dataAt + 8]; colorType = b[dataAt + 9];
      chunk.detail = `${width}x${height}, ${bitDepth}-bit, colour type ${colorType}`;
    }
    if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
      const raw = b.slice(dataAt, dataAt + len);
      const nul = raw.indexOf(0);
      const key = new TextDecoder().decode(raw.slice(0, nul < 0 ? raw.length : nul));
      chunk.detail = key;
      if (type === 'tEXt' && nul >= 0) textEntries[key] = new TextDecoder().decode(raw.slice(nul + 1));
    }
    if (type === 'iCCP') {
      const raw = b.slice(dataAt, dataAt + len);
      const nul = raw.indexOf(0);
      iccProfile = new TextDecoder().decode(raw.slice(0, nul < 0 ? raw.length : nul));
      chunk.detail = iccProfile;
    }
    chunks.push(chunk);
    offset = dataAt + len + 4;
    if (type === 'IEND') break;
  }
  const colorTypes = { 0: 'greyscale', 2: 'RGB', 3: 'palette', 4: 'greyscale+alpha', 6: 'RGBA' };
  return {
    isPng: true, chunks, width, height, bitDepth, colorType,
    colorTypeName: colorTypes[colorType] || '', iccProfile, textEntries,
  };
}
const EXIF_TAG_NAMES = {
  0x0100: 'ImageWidth', 0x0101: 'ImageLength', 0x010f: 'Make', 0x0110: 'Model', 0x0112: 'Orientation',
  0x011a: 'XResolution', 0x011b: 'YResolution', 0x0128: 'ResolutionUnit', 0x0131: 'Software',
  0x0132: 'DateTime', 0x013b: 'Artist', 0x0213: 'YCbCrPositioning', 0x829a: 'ExposureTime',
  0x829d: 'FNumber', 0x8822: 'ExposureProgram', 0x8827: 'ISOSpeedRatings', 0x9000: 'ExifVersion',
  0x9003: 'DateTimeOriginal', 0x9004: 'DateTimeDigitized', 0x9101: 'ComponentsConfiguration',
  0x9201: 'ShutterSpeedValue', 0x9202: 'ApertureValue', 0x9204: 'ExposureBiasValue',
  0x9207: 'MeteringMode', 0x9209: 'Flash', 0x920a: 'FocalLength', 0xa001: 'ColorSpace',
  0xa002: 'PixelXDimension', 0xa003: 'PixelYDimension', 0xa405: 'FocalLengthIn35mmFilm',
  0xa406: 'SceneCaptureType', 0xa433: 'LensMake', 0xa434: 'LensModel', 0xa435: 'LensSerialNumber',
  0x9286: 'UserComment', 0x010e: 'ImageDescription', 0x02bc: 'XMLPacket', 0x83bb: 'IPTC',
  0x0201: 'JPEGInterchangeFormat', 0x0202: 'JPEGInterchangeFormatLength', 0x0103: 'Compression',
};
const GPS_TAG_NAMES = {
  0: 'GPSVersionID', 1: 'GPSLatitudeRef', 2: 'GPSLatitude', 3: 'GPSLongitudeRef', 4: 'GPSLongitude',
  5: 'GPSAltitudeRef', 6: 'GPSAltitude', 7: 'GPSTimeStamp', 11: 'GPSDOP', 16: 'GPSImgDirectionRef',
  17: 'GPSImgDirection', 23: 'GPSDestLatitudeRef', 24: 'GPSDestLatitude',
};
function parseTiffExif(b, tiffStart) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const little = b[tiffStart] === 0x49 && b[tiffStart + 1] === 0x49;
  const big = b[tiffStart] === 0x4d && b[tiffStart + 1] === 0x4d;
  if (!little && !big) return null;
  const u16 = (o) => dv.getUint16(tiffStart + o, little);
  const u32 = (o) => dv.getUint32(tiffStart + o, little);
  if (u16(2) !== 42) return null;
  const TYPE_SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const readValue = (type, count, valueFieldAt) => {
    const size = (TYPE_SIZES[type] || 1) * count;
    const at = size <= 4 ? valueFieldAt : tiffStart + dv.getUint32(valueFieldAt, little);
    if (at < 0 || at >= b.length) return null;
    try {
      if (type === 2) {
        let s = '';
        for (let i = 0; i < count && at + i < b.length; i += 1) {
          if (!b[at + i]) break;
          s += String.fromCharCode(b[at + i]);
        }
        return s.trim();
      }
      const nums = [];
      for (let i = 0; i < count; i += 1) {
        if (type === 1 || type === 7) nums.push(b[at + i]);
        else if (type === 3) nums.push(dv.getUint16(at + i * 2, little));
        else if (type === 4) nums.push(dv.getUint32(at + i * 4, little));
        else if (type === 9) nums.push(dv.getInt32(at + i * 4, little));
        else if (type === 5) { const d = dv.getUint32(at + i * 8 + 4, little); nums.push(d ? Math.round(dv.getUint32(at + i * 8, little) / d * 10000) / 10000 : 0); }
        else if (type === 10) { const d = dv.getInt32(at + i * 8 + 4, little); nums.push(d ? Math.round(dv.getInt32(at + i * 8, little) / d * 10000) / 10000 : 0); }
      }
      return count === 1 ? nums[0] : nums;
    } catch { return null; }
  };
  const readIfd = (ifdOffset, tagMap, out) => {
    const pointers = {};
    if (!ifdOffset || tiffStart + ifdOffset + 2 > b.length) return pointers;
    const entries = u16(ifdOffset);
    for (let i = 0; i < entries; i += 1) {
      const at = tiffStart + ifdOffset + 2 + i * 12;
      if (at + 12 > b.length) break;
      const tag = dv.getUint16(at, little);
      const type = dv.getUint16(at + 2, little);
      const count = dv.getUint32(at + 4, little);
      if (tag === 0x8769) { pointers.exif = dv.getUint32(at + 8, little); continue; }
      if (tag === 0x8825) { pointers.gps = dv.getUint32(at + 8, little); continue; }
      const name = tagMap[tag];
      if (name) out[name] = readValue(type, count, at + 8);
      else out[`Tag0x${tag.toString(16).toUpperCase()}`] = readValue(type, count, at + 8);
    }
    pointers.next = (tiffStart + ifdOffset + 2 + entries * 12 + 4 <= b.length)
      ? u32(ifdOffset + 2 + entries * 12) : 0;
    return pointers;
  };
  const tags = {}; const thumbnailTags = {};
  const p0 = readIfd(u32(4), EXIF_TAG_NAMES, tags);
  if (p0.exif) readIfd(p0.exif, EXIF_TAG_NAMES, tags);
  let gps = null;
  if (p0.gps) {
    const raw = {};
    readIfd(p0.gps, GPS_TAG_NAMES, raw);
    const toDec = (parts, ref) => {
      if (!Array.isArray(parts) || parts.length < 3) return null;
      return dmsToDecimal(parts[0], parts[1], parts[2], ref || 'N');
    };
    gps = {
      ...raw,
      latitude: toDec(raw.GPSLatitude, raw.GPSLatitudeRef),
      longitude: toDec(raw.GPSLongitude, raw.GPSLongitudeRef),
      altitude: typeof raw.GPSAltitude === 'number'
        ? (raw.GPSAltitudeRef === 1 ? -raw.GPSAltitude : raw.GPSAltitude) : null,
    };
  }
  if (p0.next) readIfd(p0.next, EXIF_TAG_NAMES, thumbnailTags);
  let thumbnail = null;
  const thumbAt = thumbnailTags.JPEGInterchangeFormat;
  const thumbLen = thumbnailTags.JPEGInterchangeFormatLength;
  if (typeof thumbAt === 'number' && typeof thumbLen === 'number' && thumbLen > 0
    && tiffStart + thumbAt + thumbLen <= b.length) {
    thumbnail = {
      offset: tiffStart + thumbAt, length: thumbLen,
      width: thumbnailTags.ImageWidth || null, height: thumbnailTags.ImageLength || null,
      bytes: b.slice(tiffStart + thumbAt, tiffStart + thumbAt + thumbLen),
    };
  }
  return { tags, gps, thumbnail, thumbnailTags, littleEndian: little };
}
function parseXmpText(xml) {
  const out = {};
  const grab = (re, key) => { const m = xml.match(re); if (m) out[key] = m[1].trim(); };
  grab(/<dc:title>[\s\S]*?<rdf:li[^>]*>([^<]+)<\/rdf:li>/, 'title');
  grab(/xmp:CreateDate="([^"]+)"/, 'createDate');
  grab(/xmp:ModifyDate="([^"]+)"/, 'modifyDate');
  grab(/xmp:CreatorTool="([^"]+)"/, 'creatorTool');
  grab(/tiff:Make="([^"]+)"/, 'make');
  grab(/tiff:Model="([^"]+)"/, 'model');
  grab(/exif:GPSLatitude="([^"]+)"/, 'gpsLatitude');
  grab(/exif:GPSLongitude="([^"]+)"/, 'gpsLongitude');
  grab(/photoshop:Headline="([^"]+)"/, 'headline');
  grab(/dc:description>[\s\S]*?<rdf:li[^>]*>([^<]+)<\/rdf:li>/, 'description');
  return out;
}
function parseIptcText(b, start, length) {
  // Photoshop IRB / IPTC-IIM: scan for 0x1C 0x02 records.
  const out = {};
  const names = { 5: 'objectName', 25: 'keywords', 55: 'dateCreated', 80: 'byline', 85: 'bylineTitle', 90: 'city', 95: 'state', 101: 'country', 105: 'headline', 110: 'credit', 115: 'source', 120: 'caption' };
  const end = Math.min(b.length, start + length);
  for (let i = start; i + 5 < end; i += 1) {
    if (b[i] === 0x1c && b[i + 1] === 0x02 && names[b[i + 2]]) {
      const len = (b[i + 3] << 8) | b[i + 4];
      if (len > 0 && len < 2000 && i + 5 + len <= end) {
        const value = new TextDecoder().decode(b.slice(i + 5, i + 5 + len));
        const key = names[b[i + 2]];
        out[key] = out[key] ? `${out[key]}; ${value}` : value;
        i += 4 + len;
      }
    }
  }
  return out;
}
export function parseExifForensics(input, filename = '') {
  const b = bytesOf(input);
  const result = {
    filename, size: b.length, format: 'unknown', tags: {}, gps: null,
    xmp: {}, iptc: {}, thumbnail: null, structure: null, warnings: [],
  };
  const jpeg = parseJpegStructure(b);
  const png = parsePngStructure(b);
  if (jpeg.isJpeg) {
    result.format = 'JPEG'; result.structure = jpeg;
    let offset = 2;
    while (offset + 4 <= b.length && b[offset] === 0xff) {
      const marker = b[offset + 1];
      if (marker === 0xda || marker === 0xd9) break;
      const len = (b[offset + 2] << 8) | b[offset + 3];
      if (len < 2 || offset + 2 + len > b.length) break;
      const dataAt = offset + 4; const dataLen = len - 2;
      const head = String.fromCharCode(...b.slice(dataAt, Math.min(dataAt + 29, b.length)));
      if (marker === 0xe1 && head.startsWith('Exif\0\0')) {
        const parsed = parseTiffExif(b, dataAt + 6);
        if (parsed) {
          result.tags = parsed.tags; result.gps = parsed.gps;
          result.thumbnail = parsed.thumbnail
            ? { ...parsed.thumbnail, bytes: undefined, hasBytes: true } : null;
          result._thumbnailBytes = parsed.thumbnail?.bytes || null;
        }
      } else if (marker === 0xe1 && head.includes('xap/1.0')) {
        const xml = new TextDecoder().decode(b.slice(dataAt, dataAt + dataLen));
        result.xmp = parseXmpText(xml);
      } else if (marker === 0xed) {
        result.iptc = parseIptcText(b, dataAt, dataLen);
      }
      offset += 2 + len;
    }
  } else if (png.isPng) {
    result.format = 'PNG'; result.structure = png;
    result.tags = { ...png.textEntries };
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    for (const chunk of png.chunks) {
      if (chunk.type === 'eXIf') {
        const parsed = parseTiffExif(b, chunk.offset + 8);
        if (parsed) { Object.assign(result.tags, parsed.tags); result.gps = parsed.gps; }
      }
      if (chunk.type === 'iTXt') {
        const raw = new TextDecoder().decode(b.slice(chunk.offset + 8, chunk.offset + 8 + chunk.length));
        if (raw.includes('<x:xmpmeta') || raw.includes('rdf:RDF')) result.xmp = parseXmpText(raw);
      }
    }
    void dv;
  } else if ((b[0] === 0x49 && b[1] === 0x49) || (b[0] === 0x4d && b[1] === 0x4d)) {
    result.format = 'TIFF';
    const parsed = parseTiffExif(b, 0);
    if (parsed) { result.tags = parsed.tags; result.gps = parsed.gps; result._thumbnailBytes = parsed.thumbnail?.bytes || null; }
  }
  if (result.gps?.latitude != null && result.gps?.longitude != null) {
    result.coordinates = formatCoordinates(result.gps.latitude, result.gps.longitude);
    result.mapLinks = mapLinks(result.gps.latitude, result.gps.longitude);
    result.warnings.push('This image contains GPS coordinates. Sharing the original file can reveal where it was taken — strip metadata (Tool #017) before posting publicly.');
  }
  if (!Object.keys(result.tags).length && !Object.keys(result.xmp).length) {
    result.warnings.push('No EXIF/XMP metadata found — it may already be stripped, or this format stores none here.');
  }
  return result;
}
export function extractExifThumbnail(input) {
  const parsed = parseExifForensics(input);
  const bytes = parsed._thumbnailBytes || null;
  return {
    found: Boolean(bytes), bytes,
    width: parsed.thumbnail?.width || null, height: parsed.thumbnail?.height || null,
    length: bytes?.length || 0,
    warning: bytes
      ? 'Embedded thumbnails can show an earlier/uncropped version of the image. Compare it with the main image before trusting either.'
      : 'No embedded EXIF thumbnail found in this file.',
  };
}
export function exifReport(parsed) {
  const lines = [
    `File: ${parsed.filename || '(unnamed)'} (${parsed.size} bytes, ${parsed.format})`,
    'Computed locally in the browser. Pivots/leads only — metadata can be edited or spoofed.',
    '',
  ];
  const t = parsed.tags || {};
  const show = (label, value) => { if (value != null && value !== '') lines.push(`${label}: ${Array.isArray(value) ? value.join(', ') : value}`); };
  show('Make', t.Make); show('Model', t.Model); show('Lens', [t.LensMake, t.LensModel].filter(Boolean).join(' '));
  show('Software', t.Software); show('Artist', t.Artist); show('Description', t.ImageDescription);
  show('DateTimeOriginal', t.DateTimeOriginal); show('DateTime', t.DateTime);
  show('Exposure', t.ExposureTime); show('F-number', t.FNumber); show('ISO', t.ISOSpeedRatings);
  show('Focal length', t.FocalLength); show('Dimensions', t.PixelXDimension && t.PixelYDimension ? `${t.PixelXDimension}x${t.PixelYDimension}` : '');
  for (const [k, v] of Object.entries(t)) {
    if (!['Make', 'Model', 'LensMake', 'LensModel', 'Software', 'Artist', 'ImageDescription', 'DateTimeOriginal', 'DateTime', 'ExposureTime', 'FNumber', 'ISOSpeedRatings', 'FocalLength', 'PixelXDimension', 'PixelYDimension'].includes(k)) show(k, v);
  }
  if (parsed.gps?.latitude != null) {
    lines.push('', `GPS: ${parsed.coordinates?.decimal} (${parsed.coordinates?.dms})`);
    lines.push(`Geo URI: ${parsed.coordinates?.geoUri}`);
    lines.push(`UTM: ${parsed.coordinates?.utmText}`);
    if (parsed.gps.altitude != null) lines.push(`Altitude: ${parsed.gps.altitude} m`);
    for (const l of parsed.mapLinks || []) lines.push(`${l.label}: ${l.url}`);
  } else lines.push('', 'GPS: none found');
  if (Object.keys(parsed.xmp || {}).length) {
    lines.push('', 'XMP:');
    for (const [k, v] of Object.entries(parsed.xmp)) lines.push(`  ${k}: ${v}`);
  }
  if (Object.keys(parsed.iptc || {}).length) {
    lines.push('', 'IPTC:');
    for (const [k, v] of Object.entries(parsed.iptc)) lines.push(`  ${k}: ${v}`);
  }
  if (parsed.thumbnail) lines.push('', `Embedded thumbnail: ${parsed.thumbnail.length} bytes (${parsed.thumbnail.width || '?'}x${parsed.thumbnail.height || '?'})`);
  for (const w of parsed.warnings || []) lines.push('', `Warning: ${w}`);
  return lines.join('\n');
}

/* ---------------- UI helpers ---------------- */
let mountSeq = 0;
const q = (root, s) => root.querySelector(s);
const qa = (root, s) => [...root.querySelectorAll(s)];
const val = (root, k) => q(root, `[data-field="${k}"]`)?.value ?? '';
const ethics = () => '<p class="muted small" style="margin:0 0 .75rem;border:1px solid var(--border,#2a3a32);border-radius:12px;padding:.6rem .8rem">'
  + '🕵️ For your own, consented, or genuinely public data. Use responsibly and respect privacy and the law — '
  + 'results are pivots/leads, not proof of identity. Computed locally unless a button clearly says it queries an external service.</p>';
const intro = (t) => `<p class="muted small" style="margin:0 0 .75rem">${esc(t)}</p>`;
function field(uid, key, label, inner) {
  return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>${inner}</div>`;
}
const textIn = (uid, key, label, value = '', extra = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${esc(value)}" ${extra}>`);
const areaIn = (uid, key, label, value = '', rows = 8) => field(uid, key, label,
  `<textarea id="${uid}-${key}" class="textarea" data-field="${key}" rows="${rows}" spellcheck="false">${esc(value)}</textarea>`);
function selectIn(uid, key, label, options, value) {
  const opts = options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return field(uid, key, label, `<select id="${uid}-${key}" class="select" data-field="${key}">${opts}</select>`);
}
const checkIn = (key, label, checked = false) =>
  `<label class="check"><input type="checkbox" data-field="${key}"${checked ? ' checked' : ''}> ${esc(label)}</label>`;
const outputBox = (uid, label = 'Output', rows = 12, filename = '') => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output${filename ? ` data-filename="${esc(filename)}"` : ''} rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const statsBox = () => '<div class="stats" data-stats style="margin:.75rem 0"></div>';
const previewBox = (label = 'Pivot links (open only if you choose)') => `<div class="field"><label>${esc(label)}</label>`
  + '<div data-preview style="border:1px solid var(--border,#2a3a32);border-radius:14px;padding:1rem;overflow:auto"></div></div>';
function setStats(root, items) {
  const box = q(root, '[data-stats]'); if (!box) return;
  box.innerHTML = items.map(([l, v]) => `<div class="stat"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join('');
}
const setOutput = (root, text) => { const out = q(root, '[data-output]'); if (out) out.value = String(text ?? ''); };
const setPreview = (root, html) => { const box = q(root, '[data-preview]'); if (box) box.innerHTML = html; };
const btnRow = (buttons) => `<div class="row" style="display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0">${buttons}</div>`;
const btn = (action, label, primary = false) =>
  `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" data-action="${action}">${esc(label)}</button>`;
const linksHtml = (links) => (links?.length
  ? `<ul style="margin:0;padding-left:1.1rem;display:grid;gap:.35rem">${links.map((l) =>
    `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a> <span class="muted small">${esc(defang(l.url))}</span></li>`).join('')}</ul>`
  : '<p class="muted small">No links yet.</p>');
const grid2 = (left, right) => `<div class="tool-grid" style="align-items:start"><section>${left}</section><section>${right}</section></div>`;
function dropZone(uid, key, label, accept = '') {
  return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>`
    + `<div data-drop="${key}" style="border:2px dashed var(--border,#2a3a32);border-radius:14px;padding:1rem;text-align:center;cursor:pointer" role="button" tabindex="0" aria-label="${esc(label)} — tap or drop a file">`
    + '<span class="muted small" data-drop-label>Tap to choose or drop file here — stays on this device</span>'
    + `<input id="${uid}-${key}" data-file="${key}" type="file" accept="${esc(accept)}" hidden></div></div>`;
}
function wireDrop(root, key, onFile) {
  const zone = q(root, `[data-drop="${key}"]`); const input = q(root, `[data-file="${key}"]`);
  if (!zone || !input) return;
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { if (input.files?.[0]) onFile(input.files[0]); });
  ['dragover', 'dragenter'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.style.borderColor = 'var(--accent,#39ff9a)'; }));
  ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.style.borderColor = ''; }));
  zone.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f) onFile(f); });
}
const setDropLabel = (root, key, text) => {
  const el = q(root, `[data-drop="${key}"] [data-drop-label]`);
  if (el) el.textContent = text;
};
function liveTool(root, helpers, html, compute, actions = {}) {
  root.innerHTML = html;
  const update = () => {
    try {
      const result = compute(root);
      if (typeof result === 'string') setOutput(root, result);
      else if (result) {
        setOutput(root, result.output ?? '');
        if (result.stats) setStats(root, result.stats);
        if (result.preview != null) setPreview(root, result.preview);
        if (result.status) helpers.setStatus(result.status, 'ok');
      }
    } catch (e) {
      setOutput(root, ''); setPreview(root, ''); setStats(root, []);
      helpers.setStatus(e.message, 'error');
    }
  };
  root.addEventListener('input', update);
  root.addEventListener('change', update);
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const action = b.dataset.action;
    try {
      if (action === 'copyOutput') await helpers.copy();
      else if (action === 'downloadOutput') helpers.download();
      else if (actions[action]) await actions[action](root, b, update);
    } catch (err) { helpers.setStatus(err.message, 'error'); }
  });
  update();
  return update;
}
const copyDownloadRow = () => btnRow(btn('copyOutput', 'Copy output', true) + btn('downloadOutput', 'Download output'));
async function sha256Hex(text) {
  if (!globalThis.crypto?.subtle) return '';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function dohSection(uid) {
  return intro('Optional external lookup: clicking Query DNS sends only the domain name to the chosen public DNS-over-HTTPS resolver (Cloudflare or Google). Nothing is sent until you click.')
    + selectIn(uid, 'dohProvider', 'DNS resolver', [['cloudflare', 'Cloudflare DoH'], ['google', 'Google DoH']], 'cloudflare')
    + btnRow(btn('queryDns', 'Query DNS (external lookup)', true));
}

/* ---------------- mounters ---------------- */
const MOUNTERS = {
  'exif-forensics': (root, h, uid) => {
    let parsed = null;
    const update = liveTool(root, h, ethics()
      + intro('Drop a photo to read EXIF/XMP/IPTC and GPS locally. Map links are generated, not loaded. To share safely, strip metadata with Tool #017 afterwards.')
      + dropZone(uid, 'file', 'Photo (JPEG/PNG/TIFF)', 'image/jpeg,image/png,image/tiff,image/heic,image/heif,.jpg,.jpeg,.png,.tif,.tiff,.heic,.heif')
      + statsBox() + outputBox(uid, 'Forensics report', 16, 'exif-report.txt') + previewBox('Map pivot links')
      + btnRow(btn('copyOutput', 'Copy report', true) + btn('downloadOutput', 'Download report')
        + '<a class="btn btn-ghost" href="#exif-metadata-viewer-and-stripper">Open #017 EXIF Stripper</a>'),
    () => parsed ? {
      output: exifReport(parsed),
      stats: [['Format', parsed.format], ['GPS', parsed.gps?.latitude != null ? 'found' : 'none'],
        ['Camera', [parsed.tags.Make, parsed.tags.Model].filter(Boolean).join(' ') || '—'],
        ['Thumbnail', parsed.thumbnail ? `${parsed.thumbnail.length} B` : 'none']],
      preview: linksHtml(parsed.mapLinks || []),
      status: 'Parsed locally — file never left this device.',
    } : { output: '', preview: linksHtml([]) });
    wireDrop(root, 'file', async (file) => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        parsed = parseExifForensics(bytes, file.name);
        setDropLabel(root, 'file', `${file.name} (${bytes.length} bytes)`);
        update();
      } catch (e) { h.setStatus(e.message, 'error'); }
    });
  },

  'reverse-geolocation-and-coordinate-format-converter': (root, h, uid) => {
    liveTool(root, h, ethics()
      + intro('Paste decimal, DMS, geo: URI, or UTM coordinates. Optionally add a second point for distance/bearing. Map links are generated only.')
      + textIn(uid, 'a', 'Point A', '51.5074, -0.1278')
      + textIn(uid, 'b', 'Point B (optional, for distance)', '48.8566, 2.3522')
      + statsBox() + outputBox(uid, 'Conversions', 14) + previewBox('Map / Street View links') + copyDownloadRow(),
    (r) => {
      const a = parseCoordinates(val(r, 'a'));
      const fa = formatCoordinates(a.lat, a.lon);
      const lines = [`Point A (${a.format})`, `Decimal: ${fa.decimal}`, `DMS: ${fa.dms}`,
        `Geo URI: ${fa.geoUri}`, `UTM: ${fa.utmText}`];
      let stats = [['Latitude', fa.lat], ['Longitude', fa.lon], ['UTM zone', fa.utm ? `${fa.utm.zone}${fa.utm.band}` : '—']];
      if (val(r, 'b').trim()) {
        const b = parseCoordinates(val(r, 'b'));
        const fb = formatCoordinates(b.lat, b.lon);
        const d = distanceBearing(a, b);
        lines.push('', `Point B (${b.format})`, `Decimal: ${fb.decimal}`, `DMS: ${fb.dms}`, `UTM: ${fb.utmText}`,
          '', `Distance: ${d.km} km (${d.miles} miles)`, `Initial bearing: ${d.bearing}° (${d.compass})`,
          `Midpoint: ${d.midpoint.lat}, ${d.midpoint.lon}`);
        stats = [['Distance km', d.km], ['Bearing', `${d.bearing}° ${d.compass}`], ['Midpoint', `${d.midpoint.lat}, ${d.midpoint.lon}`]];
      }
      return { output: lines.join('\n'), stats, preview: linksHtml(mapLinks(a.lat, a.lon)) };
    });
  },

  'email-osint-and-domain-gravatar-pivot-tool': (root, h, uid) => {
    let dnsResult = '';
    let gravatarImg = '';
    const update = liveTool(root, h, ethics()
      + intro('Parse an email, check role/disposable patterns, build Gravatar hashes and search pivots locally. Gravatar images and DNS are opt-in external lookups.')
      + textIn(uid, 'email', 'Email address', 'first.last+tag@gmail.com')
      + statsBox() + outputBox(uid, 'Analysis + pivots', 16) + previewBox('Pivot links')
      + btnRow(btn('loadGravatar', 'Load Gravatar avatar (external — reveals your IP to Gravatar)'))
      + '<div data-gravatar style="margin:.5rem 0"></div>'
      + dohSection(uid) + copyDownloadRow(),
    (r) => {
      const a = analyseEmail(val(r, 'email'));
      const g = gravatarUrls(a.email);
      const pivots = emailPivots(a.email);
      const lines = [
        `Email: ${a.email}`, `Local part: ${a.local} (base ${a.baseLocal}${a.tag ? `, tag ${a.tag}` : ''})`,
        `Domain: ${a.domain}`, `Canonical: ${a.canonical}`,
        `Role address: ${a.isRole ? 'yes' : 'no'} · Disposable domain: ${a.isDisposable ? 'yes (small built-in list)' : 'no'} · Free provider: ${a.isFreeProvider ? 'yes' : 'no'}`,
        ...a.issues.map((i) => `Issue: ${i}`), ...a.notes,
        '', `Gravatar MD5: ${g.md5}`, `Gravatar profile: ${g.profileMd5}`,
        'SHA-256 Gravatar hash is computed when you load/check (Web Crypto).',
        '', 'Variants:', ...emailVariants(a.email).map((v) => `  ${v}`),
        '', 'Pivots:', ...pivots.map((p) => `  ${p.label}: ${p.url}`),
        ...(dnsResult ? ['', 'External DNS lookup result:', dnsResult] : []),
      ];
      return {
        output: lines.join('\n'),
        stats: [['Domain', a.domain], ['Role', a.isRole ? 'yes' : 'no'], ['Disposable', a.isDisposable ? 'yes' : 'no']],
        preview: linksHtml(pivots),
      };
    }, {
      loadGravatar: async (r) => {
        const a = analyseEmail(val(r, 'email'));
        const sha = await sha256Hex(a.email.trim().toLowerCase());
        const g = gravatarUrls(a.email, sha);
        const box = q(r, '[data-gravatar]');
        gravatarImg = g.avatarSha256 || g.avatarMd5;
        box.innerHTML = `<img src="${esc(gravatarImg)}" alt="Gravatar avatar if one exists" width="128" height="128" style="border-radius:16px" `
          + 'onerror="this.replaceWith(document.createTextNode(\'No Gravatar avatar found (404) — that itself is a weak signal only.\'))">'
          + `<p class="muted small">Loaded from Gravatar on your click. SHA-256: ${esc(sha || '(Web Crypto unavailable)')}</p>`;
        h.setStatus('Gravatar lookup sent (your IP is visible to Gravatar, as with any image load).', 'ok');
      },
      queryDns: async (r) => {
        const a = analyseEmail(val(r, 'email'));
        const provider = val(r, 'dohProvider');
        h.setStatus(`Querying ${provider} DoH for ${a.domain} MX/TXT…`);
        const [mx, txt, dmarc] = await Promise.all([
          dohQuery(a.domain, 'MX', { provider }), dohQuery(a.domain, 'TXT', { provider }),
          dohQuery(`_dmarc.${a.domain}`, 'TXT', { provider }),
        ]);
        const fmt = (res) => res.answers.length
          ? res.answers.map((x) => `  ${x.data} (TTL ${x.ttl})`).join('\n') : '  (no records)';
        const spfRec = txt.answers.map((x) => x.data).find((d) => /^v=spf1/i.test(d));
        const dmarcRec = dmarc.answers.map((x) => x.data).join(' ');
        dnsResult = [`MX:\n${fmt(mx)}`, `TXT:\n${fmt(txt)}`, `_dmarc TXT:\n${fmt(dmarc)}`,
          spfRec ? `SPF parse: ${JSON.stringify(parseSpf(spfRec))}` : 'SPF: none found',
          dmarcRec ? `DMARC parse: ${JSON.stringify(parseDmarc(dmarcRec))}` : 'DMARC: none found'].join('\n');
        update();
      },
    });
  },

  'username-and-handle-osint-pivot-builder': (root, h, uid) => {
    liveTool(root, h, ethics()
      + intro('Normalise a handle, generate variations, and build profile/search pivot links. Nothing is checked automatically — no scraping; you choose which links to open. A matching handle is not proof it is the same person.')
      + textIn(uid, 'handle', 'Username / handle / profile URL', '@lazer_dev')
      + statsBox() + outputBox(uid, 'Variations + pivots', 16) + previewBox('Profile / search pivots') + copyDownloadRow(),
    (r) => {
      const handle = normaliseHandle(val(r, 'handle'));
      const variations = usernameVariations(handle);
      const pivots = usernamePivots(handle);
      return {
        output: [`Handle: ${handle}`, '', 'Format notes:', ...(handleFormatNotes(handle).length ? handleFormatNotes(handle) : ['No obvious format issues.']),
          '', 'Variations:', ...variations.map((v) => `  ${v}`),
          '', 'Pivots:', ...pivots.map((p) => `  [${p.group}] ${p.label}: ${p.url}`)].join('\n'),
        stats: [['Handle', handle], ['Variations', variations.length], ['Pivots', pivots.length]],
        preview: linksHtml(pivots),
      };
    });
  },

  'domain-subdomain-and-dns-ssl-recon-helper': (root, h, uid) => {
    let dnsResult = '';
    const update = liveTool(root, h, ethics()
      + intro('Analyse domain structure locally, generate crt.sh/WHOIS/search pivots and a subdomain wordlist for domains you own. DNS records load only when you click Query DNS.')
      + textIn(uid, 'domain', 'Domain or URL', 'https://www.example.co.uk/path')
      + statsBox() + outputBox(uid, 'Domain analysis', 18) + previewBox('Recon pivots')
      + dohSection(uid) + copyDownloadRow(),
    (r) => {
      const d = analyseDomain(val(r, 'domain'));
      const pivots = domainPivots(d.hostname);
      const subs = subdomainWordlist(d.hostname);
      return {
        output: [
          `Hostname: ${d.hostname}`, `Registrable domain: ${d.registrableDomain}`,
          `Subdomain: ${d.subdomain || '(none)'}`, `Public suffix: ${d.publicSuffix} · TLD: ${d.tld}`,
          `Labels: ${d.labels.join(' · ')}`, `Punycode: ${d.isPunycode ? 'yes' : 'no'}`,
          ...d.warnings.map((w) => `Warning: ${w}`),
          '', 'Subdomain wordlist (for your own domains):', ...subs.map((s) => `  ${s}`),
          '', 'Pivots:', ...pivots.map((p) => `  ${p.label}: ${p.url}`),
          ...(dnsResult ? ['', 'External DNS lookup result:', dnsResult] : []),
        ].join('\n'),
        stats: [['Registrable', d.registrableDomain], ['Subdomain', d.subdomain || '—'], ['Labels', d.depth]],
        preview: linksHtml(pivots),
      };
    }, {
      queryDns: async (r) => {
        const d = analyseDomain(val(r, 'domain'));
        const provider = val(r, 'dohProvider');
        h.setStatus(`Querying ${provider} DoH for ${d.registrableDomain}…`);
        const types = ['A', 'AAAA', 'MX', 'NS', 'TXT', 'CAA', 'SOA'];
        const results = await Promise.all(types.map((t) => dohQuery(d.registrableDomain, t, { provider })
          .catch((e) => ({ type: t, answers: [], error: e.message }))));
        const dmarc = await dohQuery(`_dmarc.${d.registrableDomain}`, 'TXT', { provider })
          .catch((e) => ({ answers: [], error: e.message }));
        const lines = [];
        for (const res of results) {
          lines.push(`${res.type}:`);
          if (res.error) lines.push(`  error: ${res.error}`);
          else if (!res.answers.length) lines.push('  (no records)');
          else res.answers.forEach((x) => lines.push(`  ${x.data} (TTL ${x.ttl})`));
        }
        lines.push('_dmarc TXT:');
        if (dmarc.answers?.length) dmarc.answers.forEach((x) => lines.push(`  ${x.data}`));
        else lines.push('  (no records)');
        const txt = results.find((x) => x.type === 'TXT')?.answers.map((x) => x.data) || [];
        const spfRec = txt.find((x) => /^v=spf1/i.test(x));
        if (spfRec) lines.push(`SPF parse: ${JSON.stringify(parseSpf(spfRec))}`);
        const dmarcRec = dmarc.answers?.map((x) => x.data).join(' ');
        if (dmarcRec) lines.push(`DMARC parse: ${JSON.stringify(parseDmarc(dmarcRec))}`);
        dnsResult = lines.join('\n');
        update();
      },
    });
  },

  'ip-address-and-asn-osint-pivot-helper': (root, h, uid) => {
    liveTool(root, h, ethics()
      + intro('Validate and classify an IP locally (private/loopback/CGNAT/multicast/reserved/public), convert forms, and build BGP/geo/reputation pivot links.')
      + textIn(uid, 'ip', 'IP address', '100.64.1.2')
      + statsBox() + outputBox(uid, 'Classification', 14) + previewBox('Lookup pivots') + copyDownloadRow(),
    (r) => {
      const { ip, links } = ipPivots(val(r, 'ip'));
      return {
        output: [
          `Address: ${ip.address} (IPv${ip.version})`, `Classification: ${ip.classes.join(', ')}`,
          `Public: ${ip.isPublic ? 'yes' : 'no — pivots will have little/no data for non-public ranges'}`,
          ip.binary ? `Binary: ${ip.binary}` : '', ip.hex ? `Hex: ${ip.hex}` : '',
          ip.decimal != null ? `Decimal: ${ip.decimal}` : '',
          ip.expanded ? `Expanded: ${ip.expanded}` : '',
          `Reverse DNS name: ${ip.reverseDns}`,
          '', 'Pivots:', ...links.map((l) => `  ${l.label}: ${l.url}`),
        ].filter(Boolean).join('\n'),
        stats: [['Version', `IPv${ip.version}`], ['Class', ip.classes[0]], ['Public', ip.isPublic ? 'yes' : 'no']],
        preview: linksHtml(links),
      };
    });
  },

  'search-engine-dork-builder-google-duckduckgo-github': (root, h, uid) => {
    liveTool(root, h, ethics()
      + intro('Build search-operator queries for legitimate research on public pages. Respect site terms and the law — dorks find indexed pages, they do not grant access.')
      + textIn(uid, 'terms', 'Search terms', 'annual report')
      + textIn(uid, 'exact', 'Exact phrase', '')
      + textIn(uid, 'site', 'site: domain', 'example.com')
      + textIn(uid, 'filetype', 'filetype: (pdf, xlsx, env…)', 'pdf')
      + textIn(uid, 'intitle', 'intitle:', '')
      + textIn(uid, 'inurl', 'inurl:', '')
      + textIn(uid, 'intext', 'intext:', '')
      + textIn(uid, 'exclude', 'Exclude terms (space separated)', '')
      + textIn(uid, 'after', 'after: YYYY-MM-DD', '')
      + textIn(uid, 'before', 'before: YYYY-MM-DD', '')
      + selectIn(uid, 'engine', 'Primary engine', [['google', 'Google'], ['duckduckgo', 'DuckDuckGo'], ['bing', 'Bing'], ['github', 'GitHub code']], 'google')
      + statsBox() + outputBox(uid, 'Dork query + explanation', 12) + previewBox('Run search') + copyDownloadRow()
      + intro(`Presets: ${DORK_PRESETS.map((p) => p.label).join(' · ')} — copy the idea into the fields above.`),
    (r) => {
      const d = buildDork({
        terms: val(r, 'terms'), exact: val(r, 'exact'), site: val(r, 'site'),
        filetype: val(r, 'filetype'), intitle: val(r, 'intitle'), inurl: val(r, 'inurl'),
        intext: val(r, 'intext'), exclude: val(r, 'exclude'),
        after: val(r, 'after'), before: val(r, 'before'), engine: val(r, 'engine'),
      });
      return {
        output: [`Query: ${d.query}`, '', 'Operators:', ...d.explain.map((e) => `  ${e}`),
          '', 'Links:', ...d.links.map((l) => `  ${l.label}: ${l.url}`)].join('\n'),
        stats: [['Query length', d.query.length], ['Operators', d.explain.length]],
        preview: linksHtml(d.links),
      };
    });
  },

  'social-and-web-archive-waypoint-link-builder': (root, h, uid) => {
    liveTool(root, h, ethics()
      + intro('Build Wayback Machine, archive.today, CDX/timemap and indexed-search links for a URL. Link-only by design — nothing is fetched until you open a link.')
      + textIn(uid, 'url', 'Target URL', 'https://example.com/page')
      + statsBox() + outputBox(uid, 'Archive links', 14) + previewBox('Archive pivots') + copyDownloadRow(),
    (r) => {
      const a = archiveLinks(val(r, 'url'));
      return {
        output: [`URL: ${a.url}`, '', ...a.links.map((l) => `${l.label}: ${l.url}`),
          '', `Wayback availability API (open manually if wanted): ${a.availabilityApi}`].join('\n'),
        stats: [['Links', a.links.length]],
        preview: linksHtml(a.links),
      };
    });
  },

  'file-magic-bytes-and-header-signature-inspector': (root, h, uid) => {
    let result = null;
    const update = liveTool(root, h, ethics()
      + intro('Inspect a file\'s true type from magic bytes, spot extension spoofing, estimate entropy, dump hex and extract strings — all locally.')
      + dropZone(uid, 'file', 'Any file', '*/*')
      + statsBox() + outputBox(uid, 'Inspection', 22, 'magic-bytes.txt') + copyDownloadRow(),
    () => result ? {
      output: [
        `Detected: ${result.detected}`, `Declared extension: ${result.declaredExt || '(none)'}`,
        `Size: ${result.size} bytes · Entropy (first 64KiB): ${result.entropy} bits/byte`,
        result.brand ? `ftyp brand: ${result.brand}` : '',
        ...result.warnings.map((w) => `Warning: ${w}`),
        '', 'Signature matches:', ...(result.matches.length ? result.matches.map((m) => `  ${m.name} (.${m.ext}) at offset ${m.offset}`) : ['  none']),
        '', 'Hex dump (first 512 bytes):', result.hex,
        '', `Printable strings (first ${result.strings.length}):`, ...result.strings.map((s) => `  ${s}`),
      ].filter(Boolean).join('\n'),
      stats: [['Detected', result.detected], ['Entropy', result.entropy], ['Mismatch', result.mismatch ? 'YES' : 'no']],
      status: 'Inspected locally — file never left this device.',
    } : { output: '' });
    wireDrop(root, 'file', async (file) => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        result = inspectMagicBytes(bytes, file.name);
        setDropLabel(root, 'file', `${file.name} (${bytes.length} bytes)`);
        update();
      } catch (e) { h.setStatus(e.message, 'error'); }
    });
  },

  'email-header-eml-raw-headers-analyzer': (root, h, uid) => {
    liveTool(root, h, ethics()
      + intro('Paste raw headers or a full .eml. Parses Received hops, auth results (SPF/DKIM/DMARC), mismatches and IPs locally. Output is defanged for safe sharing.')
      + areaIn(uid, 'headers', 'Raw headers / .eml', 'From: Alice <alice@example.com>\nReply-To: alice@other.example\nTo: bob@example.org\nSubject: Test\nMessage-ID: <abc123@example.com>\nAuthentication-Results: mx.example.org; spf=pass dkim=fail dmarc=none\nReceived: from mail.example.com (mail.example.com [192.0.2.10]) by mx.example.org with ESMTPS; Tue, 15 Dec 2026 12:00:00 +0000\nReceived: from laptop (unknown [198.51.100.7]) by mail.example.com with ESMTPSA; Tue, 15 Dec 2026 11:59:00 +0000', 10)
      + checkIn('defanged', 'Defang output (hxxp, [.], [@])', true)
      + statsBox() + outputBox(uid, 'Header analysis', 20, 'header-analysis.txt') + copyDownloadRow(),
    (r) => {
      const a = parseEmailHeaders(val(r, 'headers'));
      const lines = [
        `From: ${a.from}`, `To: ${a.to}`, `Reply-To: ${a.replyTo || '(none)'}`,
        `Return-Path: ${a.returnPath || '(none)'}`, `Subject: ${a.subject}`,
        `Date: ${a.date}`, `Message-ID: ${a.messageId} (domain ${a.messageIdDomain || '?'})`,
        `Auth: ${Object.entries(a.auth).map(([k, v]) => `${k}=${v}`).join(' ') || '(no Authentication-Results)'}`,
        `Originating IP (oldest hop): ${a.originatingIp || '(none found)'}`,
        `All IPs: ${a.ips.join(', ') || '(none)'}`,
        '', 'Timeline (oldest first):',
        ...a.timeline.map((hop, i) => `  ${i + 1}. from ${hop.from || '?'} by ${hop.by || '?'} with ${hop.with || '?'} at ${hop.dateText}${hop.delaySec != null ? ` (delay ${hop.delaySec}s)` : ''} IPs: ${hop.ips.join(', ') || '-'}`),
        '', 'Red flags:', ...(a.flags.length ? a.flags.map((f) => `  ⚠ ${f}`) : ['  none spotted — that is not a guarantee of legitimacy']),
      ];
      const out = lines.join('\n');
      return {
        output: q(r, '[data-field="defanged"]')?.checked ? defang(out) : out,
        stats: [['Hops', a.timeline.length], ['Flags', a.flags.length], ['Origin IP', a.originatingIp || '—']],
      };
    });
  },

  'exif-thumbnail-and-document-image-forensics-viewer': (root, h, uid) => {
    let state = null;
    const update = liveTool(root, h, ethics()
      + intro('Extract the embedded EXIF thumbnail and inspect JPEG segments / PNG chunks, dimensions, bit depth and colour profile locally.')
      + dropZone(uid, 'file', 'Image (JPEG/PNG)', 'image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif')
      + statsBox() + outputBox(uid, 'Structure report', 18, 'image-forensics.txt') + previewBox('Embedded thumbnail')
      + btnRow(btn('downloadThumb', 'Download thumbnail JPEG') + btn('copyOutput', 'Copy report') + btn('downloadOutput', 'Download report')),
    () => {
      if (!state) return { output: '', preview: '<p class="muted small">No image yet.</p>' };
      const { parsed, thumb } = state;
      const s = parsed.structure || {};
      const lines = [
        `Format: ${parsed.format} · Size: ${parsed.size} bytes`,
        s.width ? `Dimensions: ${s.width}x${s.height} · Bit depth: ${s.bitDepth}` : '',
        s.components ? `Components: ${s.components}` : '',
        s.colorTypeName ? `Colour type: ${s.colorTypeName}` : '',
        s.iccProfile ? `ICC profile: ${s.iccProfile}` : '',
        '', s.segments ? 'JPEG segments:' : 'PNG chunks:',
        ...(s.segments || s.chunks || []).map((seg) =>
          `  ${seg.marker || seg.type} ${seg.name || ''} @${seg.offset} len ${seg.length}${seg.detail ? ` — ${seg.detail}` : ''}`),
        '', `Embedded thumbnail: ${thumb.found ? `${thumb.length} bytes (${thumb.width || '?'}x${thumb.height || '?'})` : 'not found'}`,
        `Warning: ${thumb.warning}`,
        '', exifReport(parsed),
      ].filter(Boolean);
      return {
        output: lines.join('\n'),
        stats: [['Format', parsed.format], ['Dimensions', s.width ? `${s.width}x${s.height}` : '—'],
          ['Thumbnail', thumb.found ? `${thumb.length} B` : 'none']],
        preview: thumb.found && state.thumbUrl
          ? `<img src="${esc(state.thumbUrl)}" alt="Embedded EXIF thumbnail" style="max-width:100%;border-radius:12px"><p class="muted small">${esc(thumb.warning)}</p>`
          : `<p class="muted small">${esc(thumb.warning)}</p>`,
        status: 'Inspected locally — file never left this device.',
      };
    }, {
      downloadThumb: () => {
        if (!state?.thumb?.found) throw new Error('No embedded thumbnail to download.');
        const blob = new Blob([state.thumb.bytes], { type: 'image/jpeg' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'exif-thumbnail.jpg';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        h.setStatus('Downloaded exif-thumbnail.jpg.', 'ok');
      },
    });
    wireDrop(root, 'file', async (file) => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const parsed = parseExifForensics(bytes, file.name);
        const thumb = extractExifThumbnail(bytes);
        if (state?.thumbUrl) URL.revokeObjectURL(state.thumbUrl);
        state = {
          parsed, thumb,
          thumbUrl: thumb.found ? URL.createObjectURL(new Blob([thumb.bytes], { type: 'image/jpeg' })) : '',
        };
        setDropLabel(root, 'file', `${file.name} (${bytes.length} bytes)`);
        update();
      } catch (e) { h.setStatus(e.message, 'error'); }
    });
  },

  'phone-number-format-and-carrier-region-parser': (root, h, uid) => {
    liveTool(root, h, ethics()
      + intro('Parse a number into E.164/national/RFC-3966 formats with country and type guesses from patterns. Only contact people with consent; carrier guesses are unreliable after porting.')
      + textIn(uid, 'phone', 'Phone number', '07700 900123')
      + selectIn(uid, 'defaultCountry', 'Assumed country for 0… numbers',
        [['44', 'UK +44'], ['1', 'USA/Canada +1'], ['353', 'Ireland +353'], ['61', 'Australia +61'], ['91', 'India +91'], ['49', 'Germany +49'], ['33', 'France +33']], '44')
      + statsBox() + outputBox(uid, 'Parsed number', 12) + previewBox('Search pivots') + copyDownloadRow(),
    (r) => {
      const p = parsePhone(val(r, 'phone'), { defaultCountry: val(r, 'defaultCountry') });
      return {
        output: [
          `E.164: ${p.e164}`, `Country: ${p.country} (+${p.callingCode})`,
          `National: ${p.nationalFormat}`, `RFC 3966: ${p.rfc3966}`,
          `Type guess: ${p.typeGuess}`, ...p.warnings.map((w) => `Note: ${w}`),
          '', 'Pivots:', ...p.pivots.map((x) => `  ${x.label}: ${x.url}`),
        ].join('\n'),
        stats: [['E.164', p.e164], ['Country', p.country], ['Type', p.typeGuess]],
        preview: linksHtml(p.pivots),
      };
    });
  },

  'qr-code-barcode-data-matrix-payload-inspector': (root, h, uid) => {
    const update = liveTool(root, h, ethics()
      + intro('Decode a QR/barcode image locally or paste a payload. Inspect before opening — nothing auto-opens, URLs are shown defanged.')
      + dropZone(uid, 'file', 'QR / barcode image', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
      + areaIn(uid, 'payload', 'Payload (decoded or pasted)', 'https://example.com/path?utm_source=qr', 4)
      + statsBox() + outputBox(uid, 'Payload inspection', 14) + copyDownloadRow(),
    (r) => {
      const p = inspectPayload(val(r, 'payload'));
      return {
        output: [
          `Type: ${p.type}`, `Defanged: ${p.defanged}`, '',
          'Fields:', ...Object.entries(p.fields).map(([k, v]) => `  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`),
          '', 'Safety warnings:', ...(p.warnings.length ? p.warnings.map((w) => `  ⚠ ${w}`) : ['  none spotted — still verify before opening/joining/paying']),
        ].join('\n'),
        stats: [['Type', p.type], ['Warnings', p.warnings.length]],
      };
    });
    wireDrop(root, 'file', async (file) => {
      try {
        h.setStatus('Decoding locally…');
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        let text = null;
        if ('BarcodeDetector' in window) {
          try {
            const detector = new window.BarcodeDetector({ formats: ['qr_code', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'data_matrix'] });
            const codes = await detector.detect(canvas);
            text = codes[0]?.rawValue || null;
          } catch { text = null; }
        }
        if (!text) {
          // Reuse Category G fallback decoder, lazy-loaded only now.
          const mod = await import('./tools-cat-g.js?v=1.73.0');
          text = mod.decodeQrFromImageData(ctx.getImageData(0, 0, canvas.width, canvas.height));
        }
        if (!text) throw new Error('No QR/barcode found in that image. Try a sharper, straighter, higher-contrast image.');
        const input = q(root, '[data-field="payload"]');
        input.value = text;
        setDropLabel(root, 'file', `${file.name} — decoded`);
        update();
        h.setStatus('Decoded locally. Inspect the payload before opening anything.', 'ok');
      } catch (e) { h.setStatus(e.message, 'error'); }
    });
  },

  'text-paste-artifact-and-ioc-extractor': (root, h, uid) => {
    let lastIocs = null;
    liveTool(root, h, ethics()
      + intro('Extract IPs, domains, URLs, emails, hashes and crypto addresses from messy text/logs. Defanged input is refanged for extraction; toggle defanged output for safe sharing.')
      + areaIn(uid, 'text', 'Messy text / log dump', 'Contact a@b.co.uk from 192.168.0.1 see hxxps://evil[.]example.com/x hash aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 8)
      + checkIn('defanged', 'Defang output', true)
      + statsBox() + outputBox(uid, 'Extracted IOCs', 16, 'iocs.txt')
      + btnRow(btn('copyOutput', 'Copy', true) + btn('downloadOutput', 'Download .txt')
        + btn('downloadCsv', 'Download CSV') + btn('downloadJson', 'Download JSON')),
    (r) => {
      const defanged = q(r, '[data-field="defanged"]')?.checked;
      lastIocs = extractIocs(val(r, 'text'), { defanged });
      const i = lastIocs;
      const section = (label, arr) => [`${label} (${arr.length}):`, ...arr.map((v) => `  ${v}`)];
      return {
        output: [
          ...section('IPv4', i.ipv4), ...section('IPv6', i.ipv6), ...section('URLs', i.urls),
          ...section('Emails', i.emails), ...section('Domains', i.domains),
          ...section('MD5', i.hashes.md5), ...section('SHA-1', i.hashes.sha1), ...section('SHA-256', i.hashes.sha256),
          ...section('BTC', i.btc), ...section('ETH', i.eth),
        ].join('\n'),
        stats: [['Total IOCs', i.total], ['URLs', i.urls.length], ['IPs', i.ipv4.length + i.ipv6.length], ['Hashes', i.hashes.md5.length + i.hashes.sha1.length + i.hashes.sha256.length]],
      };
    }, {
      downloadCsv: () => { if (lastIocs) h.download('iocs.csv', iocsToCsv(lastIocs)); },
      downloadJson: () => { if (lastIocs) h.download('iocs.json', JSON.stringify(lastIocs, null, 2)); },
    });
  },

  'osint-case-notes-and-timeline-scratchpad': (root, h, uid) => {
    const load = () => {
      try { return parseCasesJson(localStorage.getItem(CASE_NOTES_KEY) || '[]'); } catch { return []; }
    };
    let cases = load();
    let activeId = cases[0]?.id || '';
    const save = () => {
      try { localStorage.setItem(CASE_NOTES_KEY, JSON.stringify(cases)); }
      catch (e) { h.setStatus(`Could not save to localStorage: ${e.message}`, 'error'); }
    };
    root.innerHTML = ethics()
      + intro('Local-only investigation notes: timestamped entries, tags, IOC checklist, search, Markdown/JSON export-import. Stored only in this browser (localStorage) — export backups; clearing site data deletes them.')
      + textIn(uid, 'search', 'Search cases / entries / tags', '')
      + textIn(uid, 'newTitle', 'New case title', '')
      + btnRow(btn('newCase', 'Create case', true))
      + `<div class="field"><label for="${uid}-case">Active case</label><select id="${uid}-case" class="select" data-field="case"></select></div>`
      + areaIn(uid, 'entry', 'New timeline entry', '', 3)
      + textIn(uid, 'tags', 'Tags (comma separated)', '')
      + selectIn(uid, 'kind', 'Entry kind', [['note', 'Note'], ['lead', 'Lead'], ['ioc', 'IOC'], ['source', 'Source'], ['decision', 'Decision']], 'note')
      + btnRow(btn('addEntry', 'Add entry', true))
      + textIn(uid, 'checkLabel', 'Checklist item (IOC / lead to verify)', '')
      + btnRow(btn('addCheck', 'Add checklist item'))
      + statsBox() + outputBox(uid, 'Case timeline (Markdown)', 16, 'case-notes.md')
      + previewBox('Checklist')
      + btnRow(btn('copyOutput', 'Copy Markdown') + btn('downloadOutput', 'Download Markdown')
        + btn('exportJson', 'Export all JSON') + btn('deleteCase', 'Delete active case'))
      + areaIn(uid, 'importText', 'Import JSON (paste, then Import)', '', 4)
      + btnRow(btn('importJson', 'Import JSON (replaces all cases)'));
    const render = () => {
      const visible = searchCases(cases, val(root, 'search'));
      const select = q(root, '[data-field="case"]');
      select.innerHTML = visible.map((c) =>
        `<option value="${esc(c.id)}"${c.id === activeId ? ' selected' : ''}>${esc(c.title)} (${c.entries.length} entries)</option>`).join('')
        || '<option value="">No cases yet</option>';
      if (!visible.some((c) => c.id === activeId)) activeId = visible[0]?.id || '';
      select.value = activeId;
      const active = cases.find((c) => c.id === activeId);
      const bytes = new Blob([JSON.stringify(cases)]).size;
      setStats(root, [['Cases', cases.length], ['Entries', active?.entries.length || 0],
        ['Checklist done', active ? `${active.checklist.filter((c) => c.done).length}/${active.checklist.length}` : '0/0'],
        ['Storage', `${bytes} B`]]);
      setOutput(root, active ? exportCaseMarkdown(active) : 'Create a case to start your timeline.');
      setPreview(root, active?.checklist.length
        ? active.checklist.map((c) => `<label class="check" style="display:block"><input type="checkbox" data-check-id="${esc(c.id)}"${c.done ? ' checked' : ''}> ${esc(c.label)}</label>`).join('')
        : '<p class="muted small">No checklist items yet.</p>');
    };
    const activeCase = () => cases.find((c) => c.id === activeId);
    const replaceActive = (next) => { cases = cases.map((c) => (c.id === activeId ? next : c)); save(); render(); };
    root.addEventListener('input', (e) => { if (e.target.dataset.field === 'search') render(); });
    root.addEventListener('change', (e) => {
      if (e.target.dataset.field === 'case') { activeId = e.target.value; render(); }
      if (e.target.dataset.checkId && activeCase()) replaceActive(toggleChecklistItem(activeCase(), e.target.dataset.checkId));
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-action]');
      if (!b) return;
      try {
        const action = b.dataset.action;
        if (action === 'copyOutput') await h.copy();
        else if (action === 'downloadOutput') h.download();
        else if (action === 'newCase') {
          const c = createCase(val(root, 'newTitle') || 'Untitled case');
          cases = [c, ...cases]; activeId = c.id; save(); render();
          q(root, '[data-field="newTitle"]').value = '';
          h.setStatus(`Case "${c.title}" created locally.`, 'ok');
        } else if (action === 'addEntry') {
          if (!activeCase()) throw new Error('Create a case first.');
          replaceActive(addCaseEntry(activeCase(), {
            text: val(root, 'entry'), tags: val(root, 'tags'), kind: val(root, 'kind'),
          }));
          q(root, '[data-field="entry"]').value = ''; q(root, '[data-field="tags"]').value = '';
        } else if (action === 'addCheck') {
          if (!activeCase()) throw new Error('Create a case first.');
          replaceActive(addChecklistItem(activeCase(), val(root, 'checkLabel')));
          q(root, '[data-field="checkLabel"]').value = '';
        } else if (action === 'exportJson') {
          h.download('osint-cases.json', JSON.stringify(cases, null, 2));
        } else if (action === 'importJson') {
          cases = parseCasesJson(val(root, 'importText'));
          activeId = cases[0]?.id || ''; save(); render();
          h.setStatus(`Imported ${cases.length} case(s) into localStorage.`, 'ok');
        } else if (action === 'deleteCase') {
          if (!activeCase()) throw new Error('No active case to delete.');
          if (!window.confirm(`Delete case "${activeCase().title}" from this browser? Export first if you need it.`)) return;
          cases = cases.filter((c) => c.id !== activeId);
          activeId = cases[0]?.id || ''; save(); render();
          h.setStatus('Case deleted from localStorage.', 'ok');
        }
      } catch (err) { h.setStatus(err.message, 'error'); }
    });
    render();
  },
};

export function mountCatK(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-k-${mountSeq}`;
  root.dataset.toolId = id;
  mounter(root, h, uid);
  h.setStatus('Ready — local-first OSINT. External lookups only on explicit click.', 'ok');
  return () => { root.innerHTML = ''; };
}
