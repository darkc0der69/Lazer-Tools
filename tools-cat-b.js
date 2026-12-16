// Category B tools (16-30, plus 199 Manual Background Remover) Images, Graphics & Color.
// Vanilla ES module: no imports, no external dependencies, no network requests.
// Pure functions are DOM-free and node-testable; mountCatB builds the UI.
// Everything runs locally: Canvas, FileReader, Blob, Clipboard only.

export const CAT_B_IDS = [
  'image-compressor',
  'exif-metadata-viewer-and-stripper',
  'color-picker-contrast-checker-and-palette-generator',
  'aspect-ratio-and-dpi-ppi-screen-calculator',
  'image-cropper-rotator-and-flipper',
  'image-watermark-and-text-overlay-tool',
  'image-color-palette-extractor',
  'svg-optimizer-and-png-jpg-exporter',
  'css-gradient-box-shadow-and-glassmorphism-generator',
  'favicon-and-app-icon-pack-generator',
  'placeholder-image-generator',
  'base64-image-to-data-uri-converter',
  'image-filters-and-pixelate-blur-redactor',
  'css-border-radius-and-blob-shape-generator',
  'color-blindness-simulator',
  'manual-background-remover-and-cutout',
];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round2 = (n) => Math.round(n * 100) / 100;
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024; let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i += 1; }
  return `${v >= 100 ? Math.round(v) : round2(v)} ${units[i]}`;
}

/* ---------------- colour maths (pure) ---------------- */

export function parseHex(input) {
  let s = String(input || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.split('').map((c) => c + c).join('');
  if (/^[0-9a-f]{4}$/i.test(s)) s = s.split('').map((c) => c + c).join('').slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(s)) return null;
  return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
}
export const rgbToHex = ({ r, g, b }) => '#' + [r, g, b]
  .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();

export function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: round2(l * 100) };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round(h * 60), s: round2(s * 100), l: round2(l * 100) };
}
export function hslToRgb({ h, s, l }) {
  h = ((h % 360) + 360) % 360 / 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
  if (s === 0) { const v = Math.round(l * 255); return { r: v, g: v, b: v }; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s; const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return { r: Math.round(f(h + 1 / 3) * 255), g: Math.round(f(h) * 255), b: Math.round(f(h - 1 / 3) * 255) };
}
export function rgbToHsv({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round(h * 60), s: round2(max ? (d / max) * 100 : 0), v: round2(max * 100) };
}
export function rgbToCmyk({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const k = 1 - Math.max(r, g, b);
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: round2(((1 - r - k) / (1 - k)) * 100), m: round2(((1 - g - k) / (1 - k)) * 100),
    y: round2(((1 - b - k) / (1 - k)) * 100), k: round2(k * 100),
  };
}
export function describeColour(hex) {
  const rgb = parseHex(hex); if (!rgb) return null;
  const hsl = rgbToHsl(rgb); const hsv = rgbToHsv(rgb); const cmyk = rgbToCmyk(rgb);
  return {
    hex: rgbToHex(rgb), rgb, hsl, hsv, cmyk,
    css: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,
    hslCss: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
  };
}
export function paletteHarmonies(hex) {
  const rgb = parseHex(hex); if (!rgb) return null;
  const { h, s, l } = rgbToHsl(rgb);
  const at = (dh, dl = 0, ds = 0) => rgbToHex(hslToRgb({ h: h + dh, s: clamp(s + ds, 0, 100), l: clamp(l + dl, 0, 100) }));
  return {
    complementary: [rgbToHex(rgb), at(180)],
    analogous: [at(-30), rgbToHex(rgb), at(30)],
    triadic: [rgbToHex(rgb), at(120), at(240)],
    splitComplementary: [rgbToHex(rgb), at(150), at(210)],
    tetradic: [rgbToHex(rgb), at(90), at(180), at(270)],
    shades: [at(0, -30), at(0, -15), rgbToHex(rgb), at(0, 15), at(0, 30)],
  };
}
const luminance = ({ r, g, b }) => [r, g, b].map((v) => {
  const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
export function contrastRatio(hexA, hexB) {
  const a = parseHex(hexA); const b = parseHex(hexB);
  if (!a || !b) return null;
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  const ratio = round2((l1 + 0.05) / (l2 + 0.05));
  return {
    ratio, aaNormal: ratio >= 4.5, aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7, aaaLarge: ratio >= 4.5,
  };
}

/* ---------------- aspect / PPI (pure) ---------------- */

export const ASPECT_PRESETS = {
  '16:9': [16, 9], '4:3': [4, 3], '21:9': [21, 9], '1:1': [1, 1], '9:16': [9, 16],
  '4:5': [4, 5], '3:2': [3, 2], '2.39:1': [239, 100],
};
export function aspectDimensions(ratioW, ratioH, { width = null, height = null } = {}) {
  const rw = Number(ratioW); const rh = Number(ratioH);
  if (!(rw > 0 && rh > 0)) return null;
  if (width) return { width: Math.round(width), height: Math.round((width * rh) / rw), ratio: round2(rw / rh) };
  if (height) return { width: Math.round((height * rw) / rh), height: Math.round(height), ratio: round2(rw / rh) };
  return { width: rw * 100, height: rh * 100, ratio: round2(rw / rh) };
}
export function simplifyRatio(w, h) {
  w = Math.round(Math.abs(w)); h = Math.round(Math.abs(h));
  if (!w || !h) return null;
  let a = w; let b = h;
  while (b) { [a, b] = [b, a % b]; }
  return `${w / a}:${h / a}`;
}
export function ppi(widthPx, heightPx, diagonalInches) {
  const d = Number(diagonalInches);
  if (!(widthPx > 0 && heightPx > 0 && d > 0)) return null;
  return round2(Math.hypot(widthPx, heightPx) / d);
}

/* ---------------- CSS generators (pure) ---------------- */

export function gradientCss({ type = 'linear', angle = 90, stops = [] } = {}) {
  const clean = stops.filter((s) => parseHex(s.colour))
    .map((s) => `${rgbToHex(parseHex(s.colour))} ${clamp(Number(s.pos) || 0, 0, 100)}%`);
  if (clean.length < 2) return '';
  return type === 'radial'
    ? `background: radial-gradient(circle, ${clean.join(', ')});`
    : `background: linear-gradient(${Number(angle) || 0}deg, ${clean.join(', ')});`;
}
export function boxShadowCss({ x = 0, y = 12, blur = 32, spread = 0, colour = '#000000', opacity = 35, inset = false } = {}) {
  const rgb = parseHex(colour) || { r: 0, g: 0, b: 0 };
  const a = clamp(Number(opacity) || 0, 0, 100) / 100;
  return `box-shadow: ${inset ? 'inset ' : ''}${x}px ${y}px ${blur}px ${spread}px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a});`;
}
export function glassCss({ blur = 14, opacity = 14, colour = '#FFFFFF', borderOpacity = 25, radius = 20 } = {}) {
  const rgb = parseHex(colour) || { r: 255, g: 255, b: 255 };
  const a = clamp(Number(opacity) || 0, 0, 100) / 100;
  const ba = clamp(Number(borderOpacity) || 0, 0, 100) / 100;
  return [
    `background: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a});`,
    `backdrop-filter: blur(${blur}px);`,
    `-webkit-backdrop-filter: blur(${blur}px);`,
    `border: 1px solid rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${ba});`,
    `border-radius: ${radius}px;`,
  ].join('\n');
}
export function borderRadiusCss(values) {
  // values: 8 percentages [tlH,trH,brH,blH, tlV,trV,brV,blV]
  const v = (values || []).slice(0, 8).map((n) => `${clamp(Math.round(Number(n) || 0), 0, 100)}%`);
  while (v.length < 8) v.push('50%');
  return `border-radius: ${v.slice(0, 4).join(' ')} / ${v.slice(4).join(' ')};`;
}
export function placeholderSvg({ width = 800, height = 450, bg = '#123524', fg = '#B8FFD9', text = '' } = {}) {
  const w = clamp(Math.round(Number(width) || 800), 1, 8000);
  const h = clamp(Math.round(Number(height) || 450), 1, 8000);
  const bgHex = parseHex(bg) ? rgbToHex(parseHex(bg)) : '#123524';
  const fgHex = parseHex(fg) ? rgbToHex(parseHex(fg)) : '#B8FFD9';
  const label = esc(text || `${w} × ${h}`);
  const fontSize = Math.max(12, Math.min(96, Math.round(Math.min(w, h) / 8)));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${bgHex}"/><text x="50%" y="50%" fill="${fgHex}" font-family="Arial, sans-serif" font-size="${fontSize}" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`;
}

/* ---------------- base64 (pure) ---------------- */

export function validateDataUri(input) {
  const s = String(input || '').trim();
  const m = s.match(/^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (m) {
    const b64 = m[2].replace(/\s/g, '');
    return { ok: b64.length % 4 !== 1, mime: m[1].toLowerCase(), base64: b64, bytes: Math.floor((b64.length * 3) / 4) };
  }
  if (/^[A-Za-z0-9+/=\s]+$/.test(s) && s.replace(/\s/g, '').length >= 8) {
    const b64 = s.replace(/\s/g, '');
    // sniff common image magic from base64 prefix
    const mime = b64.startsWith('/9j/') ? 'image/jpeg' : b64.startsWith('iVBOR') ? 'image/png'
      : b64.startsWith('R0lGOD') ? 'image/gif' : b64.startsWith('UklGR') ? 'image/webp' : 'application/octet-stream';
    return { ok: b64.length % 4 !== 1, mime, base64: b64, bytes: Math.floor((b64.length * 3) / 4), raw: true };
  }
  return { ok: false, error: 'Not a valid data URI or base64 string.' };
}

/* ---------------- SVG optimise / sanitise (pure) ---------------- */

export function optimiseSvg(svg) {
  let s = String(svg || '');
  const before = s.length;
  s = s.replace(/<\?xml[^>]*\?>/gi, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son\w+\s*=\s*'[^']*'/gi, '')
    .replace(/(href|xlink:href)\s*=\s*"(javascript:|data:text\/html)[^"]*"/gi, '$1="#"')
    .replace(/\s+xmlns:(sketch|sodipodi|inkscape|illustrator)="[^"]*"/gi, '')
    .replace(/\s+(sketch|sodipodi|inkscape):[\w-]+="[^"]*"/gi, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!/^<svg[\s>]/i.test(s)) {
    const at = s.search(/<svg[\s>]/i);
    if (at > 0) s = s.slice(at);
  }
  return { svg: s, before, after: s.length, savedPct: before ? round2(((before - s.length) / before) * 100) : 0, valid: /^<svg[\s>]/i.test(s) };
}

/* ---------------- colour blindness (pure) ---------------- */

export const COLOUR_BLIND_MATRICES = {
  protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
  deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
  tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
  achromatopsia: [0.299, 0.587, 0.114, 0.299, 0.587, 0.114, 0.299, 0.587, 0.114],
};
export function simulateColourBlind(rgb, type) {
  const m = COLOUR_BLIND_MATRICES[type];
  if (!m || !rgb) return rgb;
  return {
    r: clamp(Math.round(m[0] * rgb.r + m[1] * rgb.g + m[2] * rgb.b), 0, 255),
    g: clamp(Math.round(m[3] * rgb.r + m[4] * rgb.g + m[5] * rgb.b), 0, 255),
    b: clamp(Math.round(m[6] * rgb.r + m[7] * rgb.g + m[8] * rgb.b), 0, 255),
  };
}

/* ---------------- palette extraction (pure, median-cut) ---------------- */

export function extractPalette(pixels, count = 6) {
  // pixels: flat array-like RGBA. Histogram quantization (5 bits/channel),
  // then merge near-identical buckets. Returns [{hex, rgb, share}]
  const buckets = new Map();
  let total = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    total += 1;
    const key = ((pixels[i] >> 3) << 10) | ((pixels[i + 1] >> 3) << 5) | (pixels[i + 2] >> 3);
    const b = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    b.n += 1; b.r += pixels[i]; b.g += pixels[i + 1]; b.b += pixels[i + 2];
    buckets.set(key, b);
  }
  if (!total) return [];
  const sorted = [...buckets.values()].sort((a, b) => b.n - a.n);
  const chosen = [];
  for (const b of sorted) {
    const rgb = { r: Math.round(b.r / b.n), g: Math.round(b.g / b.n), b: Math.round(b.b / b.n) };
    const near = chosen.find((c) => Math.abs(c.rgb.r - rgb.r) + Math.abs(c.rgb.g - rgb.g) + Math.abs(c.rgb.b - rgb.b) < 36);
    if (near) { near.n += b.n; continue; }
    chosen.push({ rgb, n: b.n });
    if (chosen.length >= count) break;
  }
  return chosen.map((c) => ({
    hex: rgbToHex(c.rgb), rgb: c.rgb, share: round2((c.n / total) * 100),
  })).sort((a, b) => b.share - a.share);
}

/* ---------------- ZIP store writer + ICO (pure) ---------------- */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
export function crc32(bytes) {
  let crc = -1;
  for (let i = 0; i < bytes.length; i += 1) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ bytes[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}
export function createZip(files) {
  // files: [{name, data:Uint8Array}] stored uncompressed. Returns Uint8Array.
  const enc = new TextEncoder();
  const chunks = []; const central = []; let offset = 0;
  const u16 = (v) => [v & 255, (v >> 8) & 255];
  const u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
    const crc = crc32(data);
    const local = new Uint8Array([
      ...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
      ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0),
    ]);
    chunks.push(local, name, data);
    central.push({ name, crc, size: data.length, offset });
    offset += local.length + name.length + data.length;
  }
  const centralStart = offset;
  for (const c of central) {
    const head = new Uint8Array([
      ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21),
      ...u32(c.crc), ...u32(c.size), ...u32(c.size), ...u16(c.name.length),
      ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(c.offset),
    ]);
    chunks.push(head, c.name);
    offset += head.length + c.name.length;
  }
  chunks.push(new Uint8Array([
    ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(central.length), ...u16(central.length),
    ...u32(offset - centralStart), ...u32(centralStart), ...u16(0),
  ]));
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total); let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}
export function createIco(pngEntries) {
  // pngEntries: [{size, data:Uint8Array}] PNG-in-ICO
  const count = pngEntries.length;
  const header = 6 + count * 16;
  let offset = header;
  const chunks = [new Uint8Array([0, 0, 1, 0, count & 255, (count >> 8) & 255])];
  for (const e of pngEntries) {
    const dim = e.size >= 256 ? 0 : e.size;
    const entry = new Uint8Array(16);
    const dv = new DataView(entry.buffer);
    entry[0] = dim; entry[1] = dim; entry[2] = 0; entry[3] = 0;
    dv.setUint16(4, 1, true); dv.setUint16(6, 32, true);
    dv.setUint32(8, e.data.length, true); dv.setUint32(12, offset, true);
    chunks.push(entry); offset += e.data.length;
  }
  for (const e of pngEntries) chunks.push(e.data);
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total); let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}

/* ---------------- EXIF parser (pure, JPEG APP1 TIFF/IFD/GPS) ---------------- */

const EXIF_TAGS = {
  0x010f: 'Make', 0x0110: 'Model', 0x0112: 'Orientation', 0x011a: 'XResolution', 0x011b: 'YResolution',
  0x0128: 'ResolutionUnit', 0x0131: 'Software', 0x0132: 'DateTime', 0x013b: 'Artist',
  0x829a: 'ExposureTime', 0x829d: 'FNumber', 0x8822: 'ExposureProgram', 0x8827: 'ISOSpeedRatings',
  0x9003: 'DateTimeOriginal', 0x9004: 'DateTimeDigitized', 0x9209: 'Flash', 0x920a: 'FocalLength',
  0xa002: 'PixelXDimension', 0xa003: 'PixelYDimension', 0xa405: 'FocalLengthIn35mmFilm',
  0xa433: 'LensMake', 0xa434: 'LensModel', 0x9286: 'UserComment', 0x0100: 'ImageWidth', 0x0101: 'ImageLength',
};
const GPS_TAGS = {
  0: 'GPSVersionID', 1: 'GPSLatitudeRef', 2: 'GPSLatitude', 3: 'GPSLongitudeRef', 4: 'GPSLongitude',
  5: 'GPSAltitudeRef', 6: 'GPSAltitude', 7: 'GPSTimeStamp', 16: 'GPSImgDirectionRef', 17: 'GPSImgDirection',
};
export function parseExif(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer || []);
  const result = { isJpeg: false, hasExif: false, tags: {}, gps: null, error: null };
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    result.error = 'Not a JPEG file (EXIF lives in JPEG APP1 segments; PNG/WebP metadata is not parsed here).';
    return result;
  }
  result.isJpeg = true;
  let offset = 2;
  let tiffStart = -1;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
    const len = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (len < 2 || offset + 2 + len > bytes.length + 2) break;
    if (marker === 0xe1 && len >= 8
      && String.fromCharCode(...bytes.slice(offset + 4, offset + 10)) === 'Exif\0\0') {
      tiffStart = offset + 10;
      break;
    }
    offset += 2 + len;
  }
  if (tiffStart < 0) { result.error = 'No EXIF segment found in this JPEG.'; return result; }
  result.hasExif = true;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const little = bytes[tiffStart] === 0x49 && bytes[tiffStart + 1] === 0x49;
  const u16 = (o) => dv.getUint16(tiffStart + o, little);
  const u32 = (o) => dv.getUint32(tiffStart + o, little);
  const i32 = (o) => dv.getInt32(tiffStart + o, little);
  if (u16(2) !== 42) { result.error = 'EXIF TIFF header is invalid.'; result.hasExif = false; return result; }
  const TYPE_SIZES = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const readValue = (type, count, valueOffset) => {
    const size = (TYPE_SIZES[type] || 1) * count;
    const at = size <= 4 ? valueOffset : tiffStart + u32(valueOffset - tiffStart);
    try {
      if (type === 2) { // ASCII
        let s = '';
        for (let i = 0; i < count; i += 1) { const c = bytes[at + i]; if (!c) break; s += String.fromCharCode(c); }
        return s.trim();
      }
      const nums = [];
      for (let i = 0; i < count; i += 1) {
        if (type === 1 || type === 7) nums.push(bytes[at + i]);
        else if (type === 3) nums.push(dv.getUint16(at + i * 2, little));
        else if (type === 4) nums.push(dv.getUint32(at + i * 4, little));
        else if (type === 9) nums.push(dv.getInt32(at + i * 4, little));
        else if (type === 5) { const d = dv.getUint32(at + i * 8 + 4, little); nums.push(d ? round2(dv.getUint32(at + i * 8, little) / d * 10000) / 10000 : 0); }
        else if (type === 10) { const d = dv.getInt32(at + i * 8 + 4, little); nums.push(d ? round2(dv.getInt32(at + i * 8, little) / d * 10000) / 10000 : 0); }
      }
      return count === 1 ? nums[0] : nums;
    } catch { return null; }
  };
  const readIfd = (ifdOffset, tagMap, out) => {
    if (!ifdOffset || tiffStart + ifdOffset + 2 > bytes.length) return {};
    const entries = u16(ifdOffset);
    const pointers = {};
    for (let i = 0; i < entries; i += 1) {
      const at = tiffStart + ifdOffset + 2 + i * 12;
      if (at + 12 > bytes.length) break;
      const tag = dv.getUint16(at, little);
      const type = dv.getUint16(at + 2, little);
      const count = dv.getUint32(at + 4, little);
      if (tag === 0x8769) { pointers.exif = dv.getUint32(at + 8, little); continue; }
      if (tag === 0x8825) { pointers.gps = dv.getUint32(at + 8, little); continue; }
      if (tag === 0xa005) { pointers.interop = dv.getUint32(at + 8, little); continue; }
      const name = tagMap[tag];
      if (name) out[name] = readValue(type, count, at + 8);
    }
    return pointers;
  };
  const p0 = readIfd(u32(4), EXIF_TAGS, result.tags);
  if (p0.exif) readIfd(p0.exif, EXIF_TAGS, result.tags);
  if (p0.gps) {
    const gps = {};
    readIfd(p0.gps, GPS_TAGS, gps);
    const toDecimal = (parts, ref) => {
      if (!Array.isArray(parts) || parts.length < 3) return null;
      let dec = parts[0] + parts[1] / 60 + parts[2] / 3600;
      if (/^[SW]$/i.test(ref || '')) dec = -dec;
      return Math.round(dec * 1e7) / 1e7;
    };
    result.gps = {
      ...gps,
      latitude: toDecimal(gps.GPSLatitude, gps.GPSLatitudeRef),
      longitude: toDecimal(gps.GPSLongitude, gps.GPSLongitudeRef),
    };
  }
  // friendly formatting
  const t = result.tags;
  if (typeof t.ExposureTime === 'number' && t.ExposureTime > 0 && t.ExposureTime < 1) {
    t.ExposureTime = `1/${Math.round(1 / t.ExposureTime)}s`;
  } else if (typeof t.ExposureTime === 'number') t.ExposureTime = `${t.ExposureTime}s`;
  if (typeof t.FNumber === 'number') t.FNumber = `f/${t.FNumber}`;
  if (typeof t.FocalLength === 'number') t.FocalLength = `${t.FocalLength}mm`;
  return result;
}

/* ---------------- UI helpers ---------------- */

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
const textIn = (uid, key, label, value, extra = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${esc(value)}" ${extra}>`);
const numIn = (uid, key, label, value, extra = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`);
const colourIn = (uid, key, label, value) => field(uid, key, label,
  `<span style="display:flex;gap:.5rem;align-items:center"><input id="${uid}-${key}" data-field="${key}" type="color" value="${esc(value)}" style="width:3rem;height:2.6rem;padding:0;border:none;background:none;cursor:pointer"><input class="input" data-field="${key}Hex" type="text" value="${esc(value)}" style="flex:1" aria-label="${esc(label)} hex"></span>`);
function selectIn(uid, key, label, options, value) {
  const opts = options.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return field(uid, key, label, `<select id="${uid}-${key}" class="select" data-field="${key}">${opts}</select>`);
}
function rangeIn(uid, key, label, min, max, value, step = 1, unit = '') {
  return field(uid, key, `${label} `, `<span class="muted" data-range-value="${key}">${esc(value)}${unit}</span>`
    + `<input id="${uid}-${key}" class="range" data-field="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`);
}
const checkIn = (key, label, checked = false) =>
  `<label class="check"><input type="checkbox" data-field="${key}"${checked ? ' checked' : ''}> ${esc(label)}</label>`;
const outputBox = (uid, label = 'Output', rows = 6) => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const statsBox = () => '<div class="stats" data-stats style="margin:.75rem 0"></div>';
function setStats(root, items) {
  const box = q(root, '[data-stats]'); if (!box) return;
  box.innerHTML = items.map(([l, v]) => `<div class="stat"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join('');
}
function setOutput(root, text) {
  const out = q(root, '[data-output]'); if (!out) return;
  if ('value' in out) out.value = String(text ?? ''); else out.textContent = String(text ?? '');
}
const btnRow = (buttons) => `<div class="row" style="display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0">${buttons}</div>`;
const btn = (action, label, primary = false) =>
  `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" data-action="${action}">${esc(label)}</button>`;

function dropZone(uid, key, label, accept) {
  return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>`
    + `<div data-drop="${key}" style="border:2px dashed var(--border,#2a3a32);border-radius:14px;padding:1rem;text-align:center;cursor:pointer" role="button" tabindex="0" aria-label="${esc(label)} — tap or drop a file">`
    + `<span class="muted small" data-drop-label>Tap to choose or drop file here — stays on this device</span>`
    + `<input id="${uid}-${key}" data-file="${key}" type="file" accept="${esc(accept)}" hidden></div></div>`;
}
function wireDrop(root, key, onFile) {
  const zone = q(root, `[data-drop="${key}"]`);
  const input = q(root, `[data-file="${key}"]`);
  if (!zone || !input) return;
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { if (input.files?.[0]) onFile(input.files[0]); });
  ['dragover', 'dragenter'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.style.borderColor = 'var(--accent,#39ff9a)'; }));
  ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.style.borderColor = ''; }));
  zone.addEventListener('drop', (e) => { const f = e.dataTransfer?.files?.[0]; if (f) onFile(f); });
}
function setDropLabel(root, key, text) {
  const el = q(root, `[data-drop="${key}"] [data-drop-label]`);
  if (el) el.textContent = text;
}

const previewBox = (key = 'preview', label = 'Preview') =>
  `<div class="field"><label>${esc(label)}</label><div data-preview-wrap="${key}" style="border:1px solid var(--border,#2a3a32);border-radius:14px;padding:.5rem;text-align:center;overflow:auto;background:repeating-conic-gradient(rgba(128,128,128,.14) 0% 25%, transparent 0% 50%) 0 0/20px 20px">`
  + `<canvas data-canvas="${key}" style="max-width:100%;height:auto;border-radius:8px;touch-action:none"></canvas>`
  + `<p class="muted small" data-preview-empty style="margin:.5rem">No image yet.</p></div></div>`;

function downloadBlob(blob, filename, helpers) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  helpers.setStatus(`Downloaded ${filename} (${formatBytes(blob.size)}).`, 'ok');
}
const canvasBlob = (canvas, type = 'image/png', quality = 0.92) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

async function loadImageFile(file) {
  if (!file) throw new Error('No file chosen.');
  if (!/^image\//.test(file.type) && !/\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name)) {
    throw new Error(`“${file.name}” does not look like an image file.`);
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('Could not decode that image — it may be corrupt or an unsupported format.'));
      img.src = url;
    });
    return { img, url, width: img.naturalWidth, height: img.naturalHeight, name: file.name, size: file.size, type: file.type };
  } catch (e) { URL.revokeObjectURL(url); throw e; }
}
function drawToCanvas(canvas, img, w, h) {
  canvas.width = Math.max(1, Math.round(w)); canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return ctx;
}
function showCanvas(root, key = 'preview') {
  const empty = q(root, `[data-preview-wrap="${key}"] [data-preview-empty]`);
  if (empty) empty.hidden = true;
}
function live(root, update) {
  // Sync colour <-> hex pairs FIRST, so update() (registered after) always
  // reads the just-picked colour, not the previous one (stale-by-one fix).
  qa(root, 'input[type="color"][data-field]').forEach((el) => {
    const hex = q(root, `[data-field="${el.dataset.field}Hex"]`);
    if (!hex) return;
    el.addEventListener('input', () => { hex.value = el.value.toUpperCase(); });
    hex.addEventListener('input', () => { if (parseHex(hex.value)) el.value = rgbToHex(parseHex(hex.value)); });
  });
  qa(root, 'input, select, textarea').forEach((el) => {
    if (el.hasAttribute('data-output') || el.type === 'file') return;
    el.addEventListener('input', () => {
      const rv = q(root, `[data-range-value="${el.dataset.field}"]`);
      if (rv && el.type === 'range') rv.textContent = el.value + (rv.textContent.replace(/^[\d.-]+/, '') || '');
      update();
    });
  });
  update();
}
const colourVal = (root, key, fb = '#39FF9A') => {
  const hex = fieldVal(root, `${key}Hex`);
  if (parseHex(hex)) return rgbToHex(parseHex(hex));
  const v = fieldVal(root, key);
  return parseHex(v) ? rgbToHex(parseHex(v)) : fb;
};
const baseName = (name) => String(name || 'image').replace(/\.[^.]+$/, '') || 'image';

/* --- 16. Image compressor / converter --- */
function mountCompressor(root, helpers, uid) {
  let src = null; let outBlob = null; let outName = 'compressed.jpg';
  root.innerHTML = intro('Resize, compress and convert PNG / JPG / WebP entirely on this device. Nothing is uploaded.')
    + dropZone(uid, 'file', 'Image', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'format', 'Output format', [['image/jpeg', 'JPG'], ['image/webp', 'WebP'], ['image/png', 'PNG']], 'image/jpeg')
    + rangeIn(uid, 'quality', 'Quality', 5, 100, 82, 1, '%')
    + rangeIn(uid, 'scale', 'Resize', 5, 100, 100, 1, '%')
    + numIn(uid, 'maxWidth', 'Max width px (0 = no limit)', 0, 'min="0" max="12000"')
    + btnRow(btn('download', 'Download result', true) + btn('sample', 'Try sample image'))
    + statsBox() + '</section><section>' + previewBox() + '</section></div>';
  const canvas = q(root, '[data-canvas="preview"]');
  async function render() {
    if (!src) return;
    const scale = fieldNum(root, 'scale', 100) / 100;
    let w = Math.round(src.width * scale); let h = Math.round(src.height * scale);
    const maxW = fieldNum(root, 'maxWidth', 0);
    if (maxW > 0 && w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
    const format = fieldVal(root, 'format');
    const ctx = drawToCanvas(canvas, src.img, w, h);
    if (format === 'image/jpeg') { // flatten transparency on white
      const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
      const tctx = tmp.getContext('2d'); tctx.fillStyle = '#fff'; tctx.fillRect(0, 0, w, h);
      tctx.drawImage(canvas, 0, 0); ctx.drawImage(tmp, 0, 0);
    }
    showCanvas(root);
    outBlob = await canvasBlob(canvas, format, fieldNum(root, 'quality', 82) / 100);
    const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
    outName = `${baseName(src.name)}-compressed.${ext}`;
    const saved = src.size ? Math.round((1 - (outBlob?.size || 0) / src.size) * 100) : 0;
    setStats(root, [
      ['original', `${src.width}×${src.height} · ${formatBytes(src.size)}`],
      ['result', `${w}×${h} · ${formatBytes(outBlob?.size || 0)}`],
      ['size change', `${saved >= 0 ? '−' : '+'}${Math.abs(saved)}%`],
    ]);
  }
  async function onFile(file) {
    const startedAt = Date.now();
    const job = helpers.progress?.('Compressing image');
    try {
      if (src?.url) URL.revokeObjectURL(src.url);
      job?.update(0.3, file.name);
      src = await loadImageFile(file);
      setDropLabel(root, 'file', `${src.name} · ${src.width}×${src.height} · ${formatBytes(src.size)}`);
      if (src.width * src.height > 40e6) helpers.setStatus('Very large image — export may be slow on this device.', 'error');
      job?.update(0.7, 'encoding…');
      await render();
      job?.done('Image ready.');
      helpers.notifyJobDone?.('🖼️ Image ready', 'Your compressed image is ready on this device.', startedAt);
      helpers.setStatus('Image loaded locally. Adjust quality/resize, then download.', 'ok');
    } catch (e) { job?.fail(e.message); helpers.setStatus(e.message, 'error'); }
  }
  wireDrop(root, 'file', onFile);
  q(root, '[data-action="download"]').addEventListener('click', () => {
    if (!outBlob) { helpers.setStatus('Load an image first.', 'error'); return; }
    downloadBlob(outBlob, outName, helpers);
  });
  q(root, '[data-action="sample"]').addEventListener('click', async () => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 800;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 1200, 800);
    g.addColorStop(0, '#0a2e1f'); g.addColorStop(0.6, '#0e7490'); g.addColorStop(1, '#7c3aed');
    x.fillStyle = g; x.fillRect(0, 0, 1200, 800);
    x.fillStyle = 'rgba(255,255,255,.9)'; x.font = 'bold 90px Arial'; x.textAlign = 'center';
    x.fillText('LAZER TOOLS', 600, 420);
    const blob = await canvasBlob(c, 'image/png');
    onFile(new File([blob], 'sample.png', { type: 'image/png' }));
  });
  live(root, render);
  return () => { if (src?.url) URL.revokeObjectURL(src.url); };
}

/* --- 17. EXIF viewer & stripper --- */
function mountExif(root, helpers, uid) {
  let src = null;
  root.innerHTML = intro('Read camera, lens, date and GPS metadata from a JPEG locally, then export a clean stripped copy with no metadata. Nothing leaves this device.')
    + dropZone(uid, 'file', 'JPEG photo', 'image/jpeg,.jpg,.jpeg,image/png,image/webp')
    + statsBox() + outputBox(uid, 'Metadata found', 12)
    + btnRow(btn('strip', 'Download stripped image', true) + btn('maps', 'Open GPS in maps'))
    + previewBox();
  const canvas = q(root, '[data-canvas="preview"]');
  let gps = null;
  async function onFile(file) {
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const info = parseExif(buf);
      if (src?.url) URL.revokeObjectURL(src.url);
      src = await loadImageFile(file);
      setDropLabel(root, 'file', `${src.name} · ${formatBytes(src.size)}`);
      const scale = Math.min(1, 900 / src.width);
      drawToCanvas(canvas, src.img, src.width * scale, src.height * scale);
      showCanvas(root);
      gps = info.gps;
      const lines = [];
      if (info.error) lines.push(info.error);
      for (const [k, v] of Object.entries(info.tags)) lines.push(`${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
      if (gps) {
        lines.push('', '— GPS —');
        for (const [k, v] of Object.entries(gps)) lines.push(`${k}: ${Array.isArray(v) ? v.join(', ') : v}`);
        if (gps.latitude != null) lines.push(`Decimal: ${gps.latitude}, ${gps.longitude}`);
      }
      if (!lines.length) lines.push('No EXIF metadata found — this image is already clean.');
      setOutput(root, lines.join('\n'));
      setStats(root, [
        ['dimensions', `${src.width}×${src.height}`],
        ['EXIF tags', Object.keys(info.tags).length],
        ['GPS', gps?.latitude != null ? `${gps.latitude}, ${gps.longitude}` : 'none'],
      ]);
      helpers.setStatus(info.hasExif ? 'Metadata read locally. Download the stripped copy to remove it all.' : 'No EXIF found in that file.', 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  }
  wireDrop(root, 'file', onFile);
  q(root, '[data-action="strip"]').addEventListener('click', async () => {
    if (!src) { helpers.setStatus('Load a photo first.', 'error'); return; }
    const full = document.createElement('canvas');
    drawToCanvas(full, src.img, src.width, src.height);
    const blob = await canvasBlob(full, 'image/jpeg', 0.95);
    downloadBlob(blob, `${baseName(src.name)}-stripped.jpg`, helpers);
  });
  q(root, '[data-action="maps"]').addEventListener('click', () => {
    if (gps?.latitude == null) { helpers.setStatus('No GPS coordinates in this photo.', 'error'); return; }
    window.open(`https://www.openstreetmap.org/?mlat=${gps.latitude}&mlon=${gps.longitude}#map=16/${gps.latitude}/${gps.longitude}`, '_blank', 'noopener');
  });
  return () => { if (src?.url) URL.revokeObjectURL(src.url); };
}

/* --- 18. Colour picker / contrast / palette --- */
function mountColour(root, helpers, uid) {
  root.innerHTML = intro('Convert HEX / RGB / HSL / HSV / CMYK, generate harmonies and check WCAG contrast. Use the picker, type a hex, or sample your screen where supported.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + colourIn(uid, 'fg', 'Colour / text', '#39FF9A')
    + colourIn(uid, 'bg', 'Background (contrast)', '#07130D')
    + btnRow(btn('eyedropper', 'Pick from screen') + btn('swap', 'Swap colours') + btn('random', 'Random colour'))
    + statsBox() + '</section><section>'
    + '<div class="field"><label>Preview</label><div data-swatch style="border-radius:14px;padding:1.4rem;text-align:center;font-weight:700;border:1px solid var(--border,#2a3a32)">Aa — The quick brown fox</div></div>'
    + '<div data-palettes></div></section></div>'
    + outputBox(uid, 'Colour values (copy-ready)', 8);
  function swatches(title, hexes) {
    return `<div class="field"><label>${esc(title)}</label><div style="display:flex;flex-wrap:wrap;gap:.45rem">`
      + hexes.map((h) => `<button type="button" data-swatch-hex="${h}" title="${h}" style="width:3.4rem;height:3.4rem;border-radius:12px;border:1px solid rgba(128,128,128,.4);background:${h};cursor:pointer;color:${contrastRatio(h, '#FFFFFF')?.ratio > 3 ? '#fff' : '#111'};font-size:.58rem;font-weight:700">${h.slice(1)}</button>`).join('')
      + '</div></div>';
  }
  function update() {
    const fg = colourVal(root, 'fg'); const bg = colourVal(root, 'bg', '#07130D');
    const d = describeColour(fg); const c = contrastRatio(fg, bg);
    const sw = q(root, '[data-swatch]');
    sw.style.background = bg; sw.style.color = fg;
    const pal = paletteHarmonies(fg);
    q(root, '[data-palettes]').innerHTML = swatches('Complementary', pal.complementary)
      + swatches('Analogous', pal.analogous) + swatches('Triadic', pal.triadic)
      + swatches('Split-complementary', pal.splitComplementary) + swatches('Shades & tints', pal.shades);
    qa(root, '[data-swatch-hex]').forEach((b) => b.addEventListener('click', () => {
      q(root, '[data-field="fg"]').value = b.dataset.swatchHex;
      q(root, '[data-field="fgHex"]').value = b.dataset.swatchHex;
      update();
    }));
    setStats(root, [
      ['contrast ratio', `${c.ratio}:1`],
      ['AA normal / large', `${c.aaNormal ? '✓' : '✗'} / ${c.aaLarge ? '✓' : '✗'}`],
      ['AAA normal / large', `${c.aaaNormal ? '✓' : '✗'} / ${c.aaaLarge ? '✓' : '✗'}`],
    ]);
    setOutput(root, [
      `HEX: ${d.hex}`, `RGB: ${d.css}`, `HSL: ${d.hslCss}`,
      `HSV: hsv(${d.hsv.h}, ${d.hsv.s}%, ${d.hsv.v}%)`,
      `CMYK: cmyk(${d.cmyk.c}%, ${d.cmyk.m}%, ${d.cmyk.y}%, ${d.cmyk.k}%)`,
      `Background: ${bg}`, `Contrast: ${c.ratio}:1 (AA ${c.aaNormal ? 'pass' : 'fail'}, AAA ${c.aaaNormal ? 'pass' : 'fail'})`,
      '', 'CSS:', `--colour: ${d.hex};`, `color: ${d.hex};`, `background: ${bg};`,
    ].join('\n'));
  }
  q(root, '[data-action="swap"]').addEventListener('click', () => {
    const a = colourVal(root, 'fg'); const b = colourVal(root, 'bg', '#07130D');
    q(root, '[data-field="fg"]').value = b; q(root, '[data-field="fgHex"]').value = b;
    q(root, '[data-field="bg"]').value = a; q(root, '[data-field="bgHex"]').value = a;
    update();
  });
  q(root, '[data-action="random"]').addEventListener('click', () => {
    const hex = rgbToHex({ r: Math.random() * 255, g: Math.random() * 255, b: Math.random() * 255 });
    q(root, '[data-field="fg"]').value = hex; q(root, '[data-field="fgHex"]').value = hex;
    update();
  });
  q(root, '[data-action="eyedropper"]').addEventListener('click', async () => {
    if (!window.EyeDropper) { helpers.setStatus('Screen colour picking (EyeDropper) is not supported in this browser — use the colour picker instead.', 'error'); return; }
    try {
      const res = await new window.EyeDropper().open();
      q(root, '[data-field="fg"]').value = res.sRGBHex;
      q(root, '[data-field="fgHex"]').value = res.sRGBHex.toUpperCase();
      update();
    } catch { /* user cancelled */ }
  });
  live(root, update);
}

/* --- 19. Aspect ratio & PPI --- */
function mountAspect(root, helpers, uid) {
  root.innerHTML = intro('Exact pixel dimensions for video/social ratios, plus screen PPI from resolution and diagonal size.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'preset', 'Ratio preset', [...Object.keys(ASPECT_PRESETS).map((k) => [k, k]), ['custom', 'Custom']], '16:9')
    + numIn(uid, 'ratioW', 'Ratio width', 16, 'min="1" step="any"')
    + numIn(uid, 'ratioH', 'Ratio height', 9, 'min="1" step="any"')
    + numIn(uid, 'width', 'Known width px', 1920, 'min="1"')
    + numIn(uid, 'height', 'Known height px (0 = derive)', 0, 'min="0"')
    + '</section><section>'
    + numIn(uid, 'screenW', 'Screen width px', 2560, 'min="1"')
    + numIn(uid, 'screenH', 'Screen height px', 1440, 'min="1"')
    + numIn(uid, 'diagonal', 'Diagonal inches', 27, 'min="1" step="any"')
    + statsBox() + '</section></div>'
    + '<div class="field"><label>Shape preview</label><div data-shape style="margin:auto;border:2px solid var(--accent,#39ff9a);border-radius:10px;max-width:100%"></div></div>'
    + outputBox(uid, 'Common sizes for this ratio', 8);
  function update() {
    const preset = fieldVal(root, 'preset');
    if (preset !== 'custom' && ASPECT_PRESETS[preset]) {
      q(root, '[data-field="ratioW"]').value = ASPECT_PRESETS[preset][0];
      q(root, '[data-field="ratioH"]').value = ASPECT_PRESETS[preset][1];
    }
    const rw = fieldNum(root, 'ratioW', 16); const rh = fieldNum(root, 'ratioH', 9);
    const knownH = fieldNum(root, 'height', 0);
    const dims = knownH > 0
      ? aspectDimensions(rw, rh, { height: knownH })
      : aspectDimensions(rw, rh, { width: fieldNum(root, 'width', 1920) });
    const p = ppi(fieldNum(root, 'screenW'), fieldNum(root, 'screenH'), fieldNum(root, 'diagonal'));
    const shape = q(root, '[data-shape]');
    const boxW = Math.min(420, root.clientWidth ? root.clientWidth - 40 : 420);
    const ratio = rw / rh;
    shape.style.width = `${ratio >= 1 ? boxW : Math.round(boxW * ratio)}px`;
    shape.style.height = `${ratio >= 1 ? Math.round(boxW / ratio) : boxW}px`;
    setStats(root, [
      ['dimensions', dims ? `${dims.width} × ${dims.height}` : '—'],
      ['simplified', simplifyRatio(dims?.width, dims?.height) || '—'],
      ['megapixels', dims ? round2((dims.width * dims.height) / 1e6) : '—'],
      ['screen PPI', p ?? '—'],
      ['dot pitch mm', p ? round2(25.4 / p) : '—'],
    ]);
    const widths = [3840, 2560, 1920, 1600, 1280, 1080, 720, 640, 480, 320];
    setOutput(root, widths.map((w) => {
      const d = aspectDimensions(rw, rh, { width: w });
      return `${d.width} × ${d.height}`;
    }).join('\n'));
  }
  // Editing ratio fields directly switches to Custom instead of silently
  // reverting to the preset (registered before live()'s update listener).
  ['ratioW', 'ratioH'].forEach((k) => {
    q(root, `[data-field="${k}"]`)?.addEventListener('input', () => {
      q(root, '[data-field="preset"]').value = 'custom';
    });
  });
  live(root, update);
}

/* --- 20. Cropper / rotator / flipper (upgraded v1.27.0) ---
   Freeform drag + 8 resize handles + move, aspect locks, 90°
   rotate, straighten slider, flips, thirds grid, zoom/pan
   (pinch, wheel, buttons), PNG/JPG/WebP export at full res.
   Crop box lives in rotated-image pixels; view = fit x zoom + pan. */
function mountCropper(root, helpers, uid) {
  let src = null; let rotation = 0; let flipH = 1; let flipV = 1;
  let crop = null; // {x,y,w,h} in work-image px
  let view = { scale: 1, ox: 0, oy: 0 };
  const pointers = new Map();
  let drag = null; let pinch = null;
  root.innerHTML = intro('Drag on the image to select a crop area (touch or mouse), drag the handles to resize or inside the box to move it, lock an aspect ratio, straighten a wonky horizon, zoom in for precision, then download.')
    + dropZone(uid, 'file', 'Image', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'lock', 'Lock crop ratio', [
      ['free', 'Freeform'], ['1', '1:1 square'], ['1.7778', '16:9'], ['0.5625', '9:16'],
      ['1.3333', '4:3'], ['0.75', '3:4'], ['1.5', '3:2'], ['0.6667', '2:3'],
      ['0.8', '4:5'], ['1.25', '5:4'], ['2.3333', '21:9'],
    ], 'free')
    + rangeIn(uid, 'straighten', 'Straighten / rotate fine', -45, 45, 0, 0.5, '°')
    + selectIn(uid, 'format', 'Export format', [
      ['image/png', 'PNG'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP'],
    ], 'image/png')
    + rangeIn(uid, 'quality', 'JPG/WebP quality', 30, 100, 92, 1, '%')
    + btnRow(btn('rotL', '⟲ Rotate left') + btn('rotR', '⟳ Rotate right') + btn('flipH', '⇋ Flip horizontal')
      + btn('flipV', '⇵ Flip vertical'))
    + btnRow(btn('zoomOut', '− Zoom') + btn('zoomFit', 'Fit') + btn('zoomIn', '+ Zoom')
      + btn('resetCrop', 'Reset crop') + btn('download', 'Download cropped', true))
    + statsBox()
    + '<p class="muted small">Pinch or scroll to zoom; drag with two fingers (or hold Space / middle-drag) to pan. Export is full resolution in the chosen format; JPG flattens straightened corners onto white.</p>'
    + '</section><section>' + previewBox() + '</section></div>';
  const canvas = q(root, '[data-canvas="preview"]');
  const work = document.createElement('canvas'); // rotated/flipped/straightened full-res source
  const lockRatio = () => {
    const v = fieldVal(root, 'lock');
    return v === 'free' ? 0 : Number(v) || 0;
  };
  function buildWork() {
    if (!src) return;
    const swap = ((rotation % 180) + 180) % 180 !== 0;
    const baseW = swap ? src.height : src.width;
    const baseH = swap ? src.width : src.height;
    const straighten = fieldNum(root, 'straighten', 0);
    const size = straightenSize(baseW, baseH, straighten);
    work.width = size.width; work.height = size.height;
    const x = work.getContext('2d');
    x.clearRect(0, 0, work.width, work.height);
    x.translate(work.width / 2, work.height / 2);
    x.rotate((straighten * Math.PI) / 180);
    x.rotate((rotation * Math.PI) / 180);
    x.scale(flipH, flipV);
    x.drawImage(src.img, -src.width / 2, -src.height / 2);
  }
  function fitView() {
    if (!src) return;
    buildWork();
    const boxW = Math.min(920, Math.max(280, (root.clientWidth || 720) - 24));
    canvas.width = Math.round(boxW);
    canvas.height = Math.round(clamp(boxW * (work.height / work.width), 200, 760));
    view.scale = Math.min(canvas.width / work.width, canvas.height / work.height);
    view.ox = (canvas.width - work.width * view.scale) / 2;
    view.oy = (canvas.height - work.height * view.scale) / 2;
  }
  const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const handlePos = (c, handle) => ({
    x: c.x + (handle.includes('w') ? 0 : handle.includes('e') ? c.w : c.w / 2),
    y: c.y + (handle.includes('n') ? 0 : handle.includes('s') ? c.h : c.h / 2),
  });
  function render() {
    if (!src) return;
    buildWork();
    if (crop) crop = clampCrop(crop, work.width, work.height, 0);
    const x = canvas.getContext('2d');
    x.clearRect(0, 0, canvas.width, canvas.height);
    const s = 14;
    for (let yy = 0; yy < canvas.height / s; yy += 1) for (let xx = 0; xx < canvas.width / s; xx += 1) {
      x.fillStyle = (xx + yy) % 2 ? '#c9ced6' : '#f4f6f8';
      x.fillRect(xx * s, yy * s, s, s);
    }
    x.imageSmoothingEnabled = view.scale < 1;
    x.drawImage(work, view.ox, view.oy, work.width * view.scale, work.height * view.scale);
    if (crop) {
      const cx = view.ox + crop.x * view.scale; const cy = view.oy + crop.y * view.scale;
      const cw = crop.w * view.scale; const ch = crop.h * view.scale;
      x.fillStyle = 'rgba(0,0,0,.45)';
      x.fillRect(view.ox, view.oy, work.width * view.scale, cy - view.oy);
      x.fillRect(view.ox, cy + ch, work.width * view.scale,
        view.oy + work.height * view.scale - cy - ch);
      x.fillRect(view.ox, cy, cx - view.ox, ch);
      x.fillRect(cx + cw, cy, view.ox + work.width * view.scale - cx - cw, ch);
      x.strokeStyle = '#39ff9a'; x.lineWidth = 2;
      x.strokeRect(cx, cy, cw, ch);
      x.strokeStyle = 'rgba(57,255,154,.55)'; x.lineWidth = 1; // rule-of-thirds grid
      for (let i = 1; i < 3; i += 1) {
        x.beginPath(); x.moveTo(cx + (cw * i) / 3, cy); x.lineTo(cx + (cw * i) / 3, cy + ch); x.stroke();
        x.beginPath(); x.moveTo(cx, cy + (ch * i) / 3); x.lineTo(cx + cw, cy + (ch * i) / 3); x.stroke();
      }
      for (const handle of HANDLES) { // drag handles
        const p = handlePos(crop, handle);
        const hx = view.ox + p.x * view.scale; const hy = view.oy + p.y * view.scale;
        x.fillStyle = '#0b1512'; x.strokeStyle = '#39ff9a'; x.lineWidth = 2;
        x.beginPath(); x.rect(hx - 7, hy - 7, 14, 14); x.fill(); x.stroke();
      }
    }
    showCanvas(root);
    setStats(root, [
      ['image', `${work.width}×${work.height}`],
      ['crop', crop ? `${Math.round(crop.w)}×${Math.round(crop.h)}` : 'full image'],
      ['rotation', `${(((rotation % 360) + 360) % 360)}° + ${fieldNum(root, 'straighten', 0)}°`],
      ['zoom', `${Math.round(view.scale * 100)}%`],
    ]);
  }
  const toImage = (e) => {
    const r = canvas.getBoundingClientRect();
    const cx = (e.clientX - r.left) * (canvas.width / Math.max(1, r.width));
    const cy = (e.clientY - r.top) * (canvas.height / Math.max(1, r.height));
    return { cx, cy, x: (cx - view.ox) / view.scale, y: (cy - view.oy) / view.scale };
  };
  function zoomAt(cx, cy, factor) {
    const next = clamp(view.scale * factor, 0.02, 16);
    const k = next / view.scale;
    view.ox = cx - (cx - view.ox) * k;
    view.oy = cy - (cy - view.oy) * k;
    view.scale = next;
    render();
  }
  canvas.addEventListener('wheel', (e) => {
    if (!src) return;
    e.preventDefault();
    const p = toImage(e);
    zoomAt(p.cx, p.cy, e.deltaY < 0 ? 1.12 : 1 / 1.12);
  }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    if (!src) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      drag = null;
      return;
    }
    const p = toImage(e);
    if (e.button === 1) { drag = { kind: 'pan', cx: p.cx, cy: p.cy, ox: view.ox, oy: view.oy }; return; }
    if (crop) {
      const tol = 16 / view.scale; // generous touch target, in image px
      for (const handle of HANDLES) {
        const hp = handlePos(crop, handle);
        if (Math.abs(p.x - hp.x) <= tol && Math.abs(p.y - hp.y) <= tol) {
          drag = { kind: 'handle', handle, start: { ...crop }, x: p.x, y: p.y };
          return;
        }
      }
      if (p.x >= crop.x && p.x <= crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h) {
        drag = { kind: 'handle', handle: 'move', start: { ...crop }, x: p.x, y: p.y };
        return;
      }
    }
    drag = { kind: 'new', x: p.x, y: p.y };
    crop = { x: clamp(p.x, 0, work.width), y: clamp(p.y, 0, work.height), w: 1, h: 1 };
    render();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!src) return;
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2; const my = (a.y + b.y) / 2;
      const r = canvas.getBoundingClientRect();
      const cx = (mx - r.left) * (canvas.width / Math.max(1, r.width));
      const cy = (my - r.top) * (canvas.height / Math.max(1, r.height));
      if (pinch.d > 0) zoomAt(cx, cy, d / pinch.d);
      view.ox += (mx - pinch.mx) * (canvas.width / Math.max(1, r.width));
      view.oy += (my - pinch.my) * (canvas.height / Math.max(1, r.height));
      pinch = { d, mx, my };
      render();
      return;
    }
    if (!drag) return;
    const p = toImage(e);
    if (drag.kind === 'pan') {
      view.ox = drag.ox + (p.cx - drag.cx);
      view.oy = drag.oy + (p.cy - drag.cy);
    } else if (drag.kind === 'handle') {
      crop = moveCropHandle(drag.start, drag.handle, p.x - drag.x, p.y - drag.y,
        work.width, work.height, lockRatio());
    } else {
      let w = Math.abs(p.x - drag.x); let h = Math.abs(p.y - drag.y);
      const ratio = lockRatio();
      if (ratio) { if (w / Math.max(h, 1) > ratio) w = h * ratio; else h = w / ratio; }
      crop = clampCrop({
        x: p.x < drag.x ? drag.x - w : drag.x,
        y: p.y < drag.y ? drag.y - h : drag.y,
        w, h,
      }, work.width, work.height, ratio);
    }
    render();
  });
  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) {
      drag = null;
      if (crop && (crop.w < 8 || crop.h < 8)) crop = null;
      if (src) render();
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  async function onFile(file) {
    const startedAt = Date.now();
    const job = helpers.progress?.('Compressing image');
    try {
      if (src?.url) URL.revokeObjectURL(src.url);
      job?.update(0.3, file.name);
      src = await loadImageFile(file); rotation = 0; flipH = 1; flipV = 1; crop = null;
      const st = q(root, '[data-field="straighten"]'); if (st) st.value = '0';
      setDropLabel(root, 'file', `${src.name} · ${src.width}×${src.height}`);
      fitView(); render();
      helpers.setStatus('Drag on the image to crop; drag handles to resize, inside to move.', 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  }
  wireDrop(root, 'file', onFile);
  qa(root, 'input, select').forEach((el) => {
    if (el.type === 'file') return;
    el.addEventListener('input', () => {
      const rv = q(root, `[data-range-value="${el.dataset.field}"]`);
      if (rv && el.type === 'range') rv.textContent = el.value + (rv.textContent.replace(/^[\d.-]+/, '') || '');
      if (!src) return;
      if (el.dataset.field === 'straighten') { crop = null; fitView(); }
      if (el.dataset.field === 'lock' && crop) {
        crop = clampCrop(crop, work.width, work.height, lockRatio());
      }
      render();
    });
  });
  const act = (name, fn) => q(root, `[data-action="${name}"]`).addEventListener('click', fn);
  act('rotL', () => { rotation -= 90; crop = null; if (src) { fitView(); render(); } });
  act('rotR', () => { rotation += 90; crop = null; if (src) { fitView(); render(); } });
  act('flipH', () => { flipH *= -1; if (src) render(); });
  act('flipV', () => { flipV *= -1; if (src) render(); });
  act('zoomIn', () => { if (src) zoomAt(canvas.width / 2, canvas.height / 2, 1.3); });
  act('zoomOut', () => { if (src) zoomAt(canvas.width / 2, canvas.height / 2, 1 / 1.3); });
  act('zoomFit', () => { if (src) { fitView(); render(); } });
  act('resetCrop', () => {
    crop = null;
    const st = q(root, '[data-field="straighten"]');
    if (st) { st.value = '0'; const rv = q(root, '[data-range-value="straighten"]'); if (rv) rv.textContent = '0°'; }
    if (src) { fitView(); render(); }
  });
  act('download', async () => {
    if (!src) { helpers.setStatus('Load an image first.', 'error'); return; }
    buildWork();
    const format = fieldVal(root, 'format') || 'image/png';
    const out = document.createElement('canvas');
    const region = crop || { x: 0, y: 0, w: work.width, h: work.height };
    out.width = Math.max(1, Math.round(region.w));
    out.height = Math.max(1, Math.round(region.h));
    const x = out.getContext('2d');
    if (format === 'image/jpeg') { x.fillStyle = '#ffffff'; x.fillRect(0, 0, out.width, out.height); }
    x.drawImage(work, region.x, region.y, region.w, region.h, 0, 0, out.width, out.height);
    const ext = format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';
    const blob = await canvasBlob(out, format, fieldNum(root, 'quality', 92) / 100);
    if (!blob) { helpers.setStatus('This browser could not encode that format — try PNG.', 'error'); return; }
    downloadBlob(blob, `${baseName(src.name)}-cropped.${ext}`, helpers);
  });
  return () => { if (src?.url) URL.revokeObjectURL(src.url); };
}

/* --- 21. Watermark / text overlay --- */
function mountWatermark(root, helpers, uid) {
  let src = null; let logo = null;
  root.innerHTML = intro('Stamp text or a logo onto an image — tiled across the whole picture or in a corner — with opacity, size and rotation controls.')
    + dropZone(uid, 'file', 'Image', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + dropZone(uid, 'logo', 'Logo image (optional)', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + textIn(uid, 'text', 'Watermark text', '© LAZER')
    + selectIn(uid, 'mode', 'Placement', [['tile', 'Tiled'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tl', 'Top left'], ['center', 'Centre']], 'tile')
    + rangeIn(uid, 'opacity', 'Opacity', 5, 100, 35, 1, '%')
    + rangeIn(uid, 'size', 'Size', 2, 20, 6, 0.5, '%')
    + rangeIn(uid, 'angle', 'Rotation', -60, 60, -24, 1, '°')
    + colourIn(uid, 'colour', 'Text colour', '#FFFFFF')
    + btnRow(btn('download', 'Download watermarked', true))
    + '</section><section>' + previewBox() + '</section></div>';
  const canvas = q(root, '[data-canvas="preview"]');
  function render(target = canvas, fullRes = false) {
    if (!src) return null;
    const scale = fullRes ? 1 : Math.min(1, 900 / src.width);
    const w = Math.round(src.width * scale); const h = Math.round(src.height * scale);
    const x = drawToCanvas(target, src.img, w, h);
    const mode = fieldVal(root, 'mode');
    const alpha = fieldNum(root, 'opacity', 35) / 100;
    const sizePx = Math.max(10, (fieldNum(root, 'size', 6) / 100) * w);
    const angle = (fieldNum(root, 'angle', -24) * Math.PI) / 180;
    x.save(); x.globalAlpha = alpha;
    const stamp = (cx, cy) => {
      x.save(); x.translate(cx, cy); x.rotate(angle);
      if (logo) {
        const lw = sizePx * 4; const lh = lw * (logo.height / logo.width);
        x.drawImage(logo.img, -lw / 2, -lh / 2, lw, lh);
      } else {
        x.font = `700 ${sizePx}px Arial, sans-serif`;
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillStyle = colourVal(root, 'colour', '#FFFFFF');
        x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = sizePx / 8;
        x.fillText(fieldVal(root, 'text') || '©', 0, 0);
      }
      x.restore();
    };
    if (mode === 'tile') {
      const stepX = sizePx * 7; const stepY = sizePx * 4.5;
      for (let yy = stepY / 2; yy < h + stepY; yy += stepY) {
        for (let xx = stepX / 2; xx < w + stepX; xx += stepX) stamp(xx, yy);
      }
    } else {
      const pad = sizePx * 2.2;
      const spots = { br: [w - pad, h - pad], bl: [pad, h - pad], tr: [w - pad, pad], tl: [pad, pad], center: [w / 2, h / 2] };
      stamp(...(spots[mode] || spots.br));
    }
    x.restore();
    showCanvas(root);
    return target;
  }
  async function onFile(file) {
    const startedAt = Date.now();
    const job = helpers.progress?.('Compressing image');
    try {
      if (src?.url) URL.revokeObjectURL(src.url);
      job?.update(0.3, file.name);
      src = await loadImageFile(file);
      setDropLabel(root, 'file', `${src.name} · ${src.width}×${src.height}`);
      render();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  }
  wireDrop(root, 'file', onFile);
  wireDrop(root, 'logo', async (file) => {
    try {
      if (logo?.url) URL.revokeObjectURL(logo.url);
      logo = await loadImageFile(file);
      setDropLabel(root, 'logo', logo.name);
      render();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="download"]').addEventListener('click', async () => {
    if (!src) { helpers.setStatus('Load an image first.', 'error'); return; }
    const full = render(document.createElement('canvas'), true);
    downloadBlob(await canvasBlob(full, 'image/png'), `${baseName(src.name)}-watermarked.png`, helpers);
  });
  live(root, () => render());
  return () => { if (src?.url) URL.revokeObjectURL(src.url); if (logo?.url) URL.revokeObjectURL(logo.url); };
}

/* --- 22. Palette extractor --- */
function mountPaletteExtractor(root, helpers, uid) {
  let src = null;
  root.innerHTML = intro('Extract the dominant colours from any image using histogram quantization, locally in your browser.')
    + dropZone(uid, 'file', 'Image', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + rangeIn(uid, 'count', 'Colours', 3, 12, 6)
    + '<div data-swatches style="display:flex;flex-wrap:wrap;gap:.6rem;margin:.6rem 0"></div>'
    + statsBox() + previewBox() + outputBox(uid, 'Palette (hex + CSS variables)', 8);
  const canvas = q(root, '[data-canvas="preview"]');
  function render() {
    if (!src) return;
    const scale = Math.min(1, 220 / src.width, 220 / src.height);
    const small = document.createElement('canvas');
    const x = drawToCanvas(small, src.img, Math.max(1, src.width * scale), Math.max(1, src.height * scale));
    const pixels = x.getImageData(0, 0, small.width, small.height).data;
    const palette = extractPalette(pixels, fieldNum(root, 'count', 6));
    q(root, '[data-swatches]').innerHTML = palette.map((p) =>
      `<button type="button" data-copy-hex="${p.hex}" title="Copy ${p.hex}" style="flex:1 1 6.5rem;min-height:6.5rem;border-radius:14px;border:1px solid rgba(128,128,128,.4);background:${p.hex};cursor:pointer;color:${contrastRatio(p.hex, '#FFFFFF')?.ratio > 3 ? '#fff' : '#111'};font-weight:700;padding:.5rem">${p.hex}<br><small>${p.share}%</small></button>`).join('');
    qa(root, '[data-copy-hex]').forEach((b) => b.addEventListener('click', () => helpers.copy(b.dataset.copyHex)));
    const pscale = Math.min(1, 700 / src.width);
    drawToCanvas(canvas, src.img, src.width * pscale, src.height * pscale);
    showCanvas(root);
    setStats(root, [['colours', palette.length], ['image', `${src.width}×${src.height}`]]);
    setOutput(root, palette.map((p) => p.hex).join('\n') + '\n\n:root {\n'
      + palette.map((p, i) => `  --palette-${i + 1}: ${p.hex};`).join('\n') + '\n}');
  }
  wireDrop(root, 'file', async (file) => {
    try {
      if (src?.url) URL.revokeObjectURL(src.url);
      src = await loadImageFile(file);
      setDropLabel(root, 'file', `${src.name} · ${src.width}×${src.height}`);
      render();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  live(root, render);
  return () => { if (src?.url) URL.revokeObjectURL(src.url); };
}

/* --- 23. SVG optimiser & exporter --- */
function mountSvg(root, helpers, uid) {
  const sample = '<?xml version="1.0"?>\n<!-- made in an editor -->\n<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">\n  <metadata>junk</metadata>\n  <rect x="10" y="10" width="220" height="220" rx="36" fill="#07130d"/>\n  <text x="120" y="140" font-family="Arial" font-size="72" font-weight="bold" fill="#39ff9a" text-anchor="middle">&gt;_</text>\n</svg>';
  root.innerHTML = intro('Clean bloated SVG markup (comments, metadata, editor cruft and any scripts are stripped) and export crisp PNG/JPG at 1×, 2× or 4×.')
    + dropZone(uid, 'file', 'SVG file (or paste below)', '.svg,image/svg+xml')
    + `<div class="field"><label for="${uid}-input">SVG markup</label><textarea id="${uid}-input" class="textarea" data-field="input" rows="9" spellcheck="false">${esc(sample)}</textarea></div>`
    + selectIn(uid, 'scale', 'Export scale', [['1', '1×'], ['2', '2×'], ['4', '4×']], '2')
    + btnRow(btn('dlSvg', 'Download optimised SVG', true) + btn('dlPng', 'Download PNG') + btn('dlJpg', 'Download JPG'))
    + statsBox() + previewBox() + outputBox(uid, 'Optimised SVG', 8);
  const canvas = q(root, '[data-canvas="preview"]');
  let current = optimiseSvg(sample);
  async function renderPreview() {
    current = optimiseSvg(fieldVal(root, 'input'));
    setOutput(root, current.valid ? current.svg : 'That does not look like valid SVG markup (no <svg> root found).');
    setStats(root, [
      ['before', formatBytes(current.before)], ['after', formatBytes(current.after)],
      ['saved', `${current.savedPct}%`],
    ]);
    if (!current.valid) return;
    const url = URL.createObjectURL(new Blob([current.svg], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
      const scale = fieldNum(root, 'scale', 2);
      const w = (img.naturalWidth || 512) * scale; const h = (img.naturalHeight || 512) * scale;
      const x = canvas.getContext('2d');
      canvas.width = w; canvas.height = h;
      x.clearRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      showCanvas(root);
    } catch { helpers.setStatus('SVG could not be rendered — check the markup.', 'error'); }
    finally { URL.revokeObjectURL(url); }
  }
  wireDrop(root, 'file', async (file) => {
    try {
      const text = await file.text();
      q(root, '[data-field="input"]').value = text;
      setDropLabel(root, 'file', file.name);
      renderPreview();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  const dl = (name, fn) => q(root, `[data-action="${name}"]`).addEventListener('click', fn);
  dl('dlSvg', () => {
    if (!current.valid) { helpers.setStatus('No valid SVG to download.', 'error'); return; }
    downloadBlob(new Blob([current.svg], { type: 'image/svg+xml' }), 'optimised.svg', helpers);
  });
  dl('dlPng', async () => downloadBlob(await canvasBlob(canvas, 'image/png'), 'svg-export.png', helpers));
  dl('dlJpg', async () => {
    const flat = document.createElement('canvas'); flat.width = canvas.width; flat.height = canvas.height;
    const x = flat.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, flat.width, flat.height);
    x.drawImage(canvas, 0, 0);
    downloadBlob(await canvasBlob(flat, 'image/jpeg', 0.95), 'svg-export.jpg', helpers);
  });
  live(root, renderPreview);
}

/* --- 24. CSS gradient / shadow / glass generator --- */
function mountCssGen(root, helpers, uid) {
  root.innerHTML = intro('Design gradients, layered shadows and glassmorphism cards with sliders, then copy production-ready CSS.')
    + selectIn(uid, 'kind', 'Generator', [['gradient', 'Gradient'], ['shadow', 'Box shadow'], ['glass', 'Glassmorphism']], 'gradient')
    + '<div data-panel="gradient"><div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'gType', 'Gradient type', [['linear', 'Linear'], ['radial', 'Radial']], 'linear')
    + rangeIn(uid, 'angle', 'Angle', 0, 360, 120, 1, '°')
    + colourIn(uid, 'stop1', 'Stop 1', '#39FF9A') + rangeIn(uid, 'pos1', 'Stop 1 position', 0, 100, 0, 1, '%')
    + colourIn(uid, 'stop2', 'Stop 2', '#22D3EE') + rangeIn(uid, 'pos2', 'Stop 2 position', 0, 100, 55, 1, '%')
    + colourIn(uid, 'stop3', 'Stop 3', '#7C3AED') + rangeIn(uid, 'pos3', 'Stop 3 position', 0, 100, 100, 1, '%')
    + checkIn('useStop3', 'Use third stop', true)
    + '</section><section><div class="field"><label>Preview</label><div data-gPreview style="height:14rem;border-radius:18px;border:1px solid var(--border,#2a3a32)"></div></div></section></div></div>'
    + '<div data-panel="shadow" hidden><div class="tool-grid" style="align-items:start"><section>'
    + rangeIn(uid, 'sx', 'Offset X', -60, 60, 0, 1, 'px') + rangeIn(uid, 'sy', 'Offset Y', -60, 60, 18, 1, 'px')
    + rangeIn(uid, 'sBlur', 'Blur', 0, 120, 42, 1, 'px') + rangeIn(uid, 'sSpread', 'Spread', -40, 60, -8, 1, 'px')
    + colourIn(uid, 'sColour', 'Shadow colour', '#000000')
    + rangeIn(uid, 'sOpacity', 'Opacity', 0, 100, 45, 1, '%')
    + checkIn('sInset', 'Inset shadow')
    + '</section><section><div class="field"><label>Preview</label><div style="padding:3rem 1rem;text-align:center"><div data-sPreview style="height:9rem;border-radius:18px;background:var(--surface,#12241a);display:grid;place-items:center;font-weight:700">Shadow card</div></div></div></section></div></div>'
    + '<div data-panel="glass" hidden><div class="tool-grid" style="align-items:start"><section>'
    + rangeIn(uid, 'gBlur', 'Backdrop blur', 0, 40, 14, 1, 'px')
    + rangeIn(uid, 'gOpacity', 'Fill opacity', 0, 80, 14, 1, '%')
    + rangeIn(uid, 'gBorder', 'Border opacity', 0, 100, 28, 1, '%')
    + rangeIn(uid, 'gRadius', 'Corner radius', 0, 48, 20, 1, 'px')
    + colourIn(uid, 'gColour', 'Glass tint', '#FFFFFF')
    + '</section><section><div class="field"><label>Preview</label><div style="border-radius:18px;padding:2.2rem 1rem;background:linear-gradient(120deg,#14532d,#0e7490 55%,#7c3aed)"><div data-glassPreview style="padding:1.6rem;text-align:center;font-weight:700;color:#fff">Glass card</div></div></div></section></div></div>'
    + outputBox(uid, 'CSS (copy-ready)', 7);
  function update() {
    const kind = fieldVal(root, 'kind');
    qa(root, '[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== kind; });
    let css = '';
    if (kind === 'gradient') {
      const stops = [
        { colour: colourVal(root, 'stop1'), pos: fieldNum(root, 'pos1') },
        { colour: colourVal(root, 'stop2'), pos: fieldNum(root, 'pos2') },
      ];
      if (fieldChecked(root, 'useStop3')) stops.push({ colour: colourVal(root, 'stop3'), pos: fieldNum(root, 'pos3') });
      css = gradientCss({ type: fieldVal(root, 'gType'), angle: fieldNum(root, 'angle'), stops });
      q(root, '[data-gPreview]').style.cssText = `height:14rem;border-radius:18px;border:1px solid var(--border,#2a3a32);${css}`;
    } else if (kind === 'shadow') {
      css = boxShadowCss({
        x: fieldNum(root, 'sx'), y: fieldNum(root, 'sy'), blur: fieldNum(root, 'sBlur'),
        spread: fieldNum(root, 'sSpread'), colour: colourVal(root, 'sColour', '#000000'),
        opacity: fieldNum(root, 'sOpacity'), inset: fieldChecked(root, 'sInset'),
      });
      q(root, '[data-sPreview]').style.boxShadow = css.replace('box-shadow: ', '').replace(/;$/, '');
    } else {
      css = glassCss({
        blur: fieldNum(root, 'gBlur'), opacity: fieldNum(root, 'gOpacity'),
        borderOpacity: fieldNum(root, 'gBorder'), radius: fieldNum(root, 'gRadius'),
        colour: colourVal(root, 'gColour', '#FFFFFF'),
      });
      q(root, '[data-glassPreview]').style.cssText = `padding:1.6rem;text-align:center;font-weight:700;color:#fff;${css}`;
    }
    setOutput(root, `.your-element {\n  ${css.split('\n').join('\n  ')}\n}`);
  }
  live(root, update);
}

/* --- 25. Favicon / app icon pack --- */
function mountFavicon(root, helpers, uid) {
  let src = null;
  root.innerHTML = intro('Turn one square image into a full icon pack: favicon.ico plus 16, 32, 180 and 512px PNGs in a ZIP, generated locally.')
    + dropZone(uid, 'file', 'Square image (512×512+ recommended)', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + colourIn(uid, 'bg', 'Background (for transparency)', '#07130D')
    + checkIn('transparent', 'Keep transparency instead of background')
    + btnRow(btn('download', 'Download icon pack ZIP', true))
    + statsBox() + previewBox() + outputBox(uid, 'HTML + manifest snippet', 9);
  const canvas = q(root, '[data-canvas="preview"]');
  function render() {
    if (!src) return;
    const x = canvas.getContext('2d');
    canvas.width = 256; canvas.height = 256;
    if (!fieldChecked(root, 'transparent')) { x.fillStyle = colourVal(root, 'bg', '#07130D'); x.fillRect(0, 0, 256, 256); }
    else x.clearRect(0, 0, 256, 256);
    const side = Math.min(src.width, src.height);
    x.drawImage(src.img, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, 256, 256);
    showCanvas(root);
    setStats(root, [['source', `${src.width}×${src.height}`], ['square crop', `${side}×${side}`]]);
    setOutput(root, [
      '<link rel="icon" href="/favicon.ico" sizes="any">',
      '<link rel="icon" type="image/png" sizes="32x32" href="./favicon-32x32.png">',
      '<link rel="icon" type="image/png" sizes="16x16" href="./favicon-16x16.png">',
      '<link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png">',
      '<link rel="manifest" href="./site.webmanifest">',
      '',
      '{ "name": "My App", "short_name": "App", "icons": [',
      '  { "src": "./icon-512.png", "sizes": "512x512", "type": "image/png" }',
      '], "display": "standalone" }',
    ].join('\n'));
  }
  async function iconPng(size) {
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const x = c.getContext('2d');
    if (!fieldChecked(root, 'transparent')) { x.fillStyle = colourVal(root, 'bg', '#07130D'); x.fillRect(0, 0, size, size); }
    const side = Math.min(src.width, src.height);
    x.imageSmoothingQuality = 'high';
    x.drawImage(src.img, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, size, size);
    const blob = await canvasBlob(c, 'image/png');
    return new Uint8Array(await blob.arrayBuffer());
  }
  wireDrop(root, 'file', async (file) => {
    try {
      if (src?.url) URL.revokeObjectURL(src.url);
      src = await loadImageFile(file);
      setDropLabel(root, 'file', `${src.name} · ${src.width}×${src.height}`);
      if (src.width !== src.height) helpers.setStatus('Image is not square — centre-cropping to square for icons.', 'ok');
      render();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="download"]').addEventListener('click', async () => {
    if (!src) { helpers.setStatus('Load a square image first.', 'error'); return; }
    helpers.setStatus('Building icon pack…');
    const [p16, p32, p180, p512] = await Promise.all([iconPng(16), iconPng(32), iconPng(180), iconPng(512)]);
    const ico = createIco([{ size: 16, data: p16 }, { size: 32, data: p32 }]);
    const manifest = new TextEncoder().encode(JSON.stringify({
      name: 'My App', short_name: 'App', display: 'standalone',
      icons: [{ src: './icon-512.png', sizes: '512x512', type: 'image/png' }],
    }, null, 2));
    const zip = createZip([
      { name: 'favicon.ico', data: ico },
      { name: 'favicon-16x16.png', data: p16 },
      { name: 'favicon-32x32.png', data: p32 },
      { name: 'apple-touch-icon.png', data: p180 },
      { name: 'icon-512.png', data: p512 },
      { name: 'site.webmanifest', data: manifest },
    ]);
    downloadBlob(new Blob([zip], { type: 'application/zip' }), 'favicon-pack.zip', helpers);
  });
  live(root, render);
  return () => { if (src?.url) URL.revokeObjectURL(src.url); };
}

/* --- 26. Placeholder generator --- */
function mountPlaceholder(root, helpers, uid) {
  root.innerHTML = intro('Generate custom placeholder graphics at any size — PNG or SVG — for mockups and layouts.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + numIn(uid, 'width', 'Width px', 1200, 'min="16" max="8000"')
    + numIn(uid, 'height', 'Height px', 630, 'min="16" max="8000"')
    + textIn(uid, 'text', 'Text (blank = dimensions)', 'LAZER_')
    + colourIn(uid, 'bg', 'Background', '#123524')
    + colourIn(uid, 'fg', 'Text colour', '#B8FFD9')
    + selectIn(uid, 'preset', 'Preset', [['custom', 'Custom'], ['1200x630', 'Social 1200×630'], ['1920x1080', '1080p 1920×1080'], ['800x600', '800×600'], ['512x512', 'Square 512×512'], ['1080x1920', 'Story 1080×1920']], 'custom')
    + btnRow(btn('dlPng', 'Download PNG', true) + btn('dlSvg', 'Download SVG'))
    + '</section><section>' + previewBox() + '</section></div>'
    + outputBox(uid, 'SVG markup / data URI', 6);
  const canvas = q(root, '[data-canvas="preview"]');
  function opts() {
    return {
      width: fieldNum(root, 'width', 1200), height: fieldNum(root, 'height', 630),
      bg: colourVal(root, 'bg', '#123524'), fg: colourVal(root, 'fg', '#B8FFD9'),
      text: fieldVal(root, 'text'),
    };
  }
  async function render() {
    const preset = fieldVal(root, 'preset');
    if (preset !== 'custom') {
      const [w, h] = preset.split('x');
      q(root, '[data-field="width"]').value = w;
      q(root, '[data-field="height"]').value = h;
      q(root, '[data-field="preset"]').value = 'custom';
    }
    const o = opts();
    const svg = placeholderSvg(o);
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
      const scale = Math.min(1, 900 / o.width);
      drawToCanvas(canvas, img, o.width * scale, o.height * scale);
      showCanvas(root);
    } finally { URL.revokeObjectURL(url); }
    setOutput(root, `${svg}\n\n<img src="data:image/svg+xml,${encodeURIComponent(svg)}" width="${o.width}" height="${o.height}" alt="placeholder">`);
  }
  q(root, '[data-action="dlSvg"]').addEventListener('click', () => {
    const o = opts();
    downloadBlob(new Blob([placeholderSvg(o)], { type: 'image/svg+xml' }), `placeholder-${o.width}x${o.height}.svg`, helpers);
  });
  q(root, '[data-action="dlPng"]').addEventListener('click', async () => {
    const o = opts();
    const url = URL.createObjectURL(new Blob([placeholderSvg(o)], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
      const full = document.createElement('canvas');
      drawToCanvas(full, img, o.width, o.height);
      downloadBlob(await canvasBlob(full, 'image/png'), `placeholder-${o.width}x${o.height}.png`, helpers);
    } finally { URL.revokeObjectURL(url); }
  });
  live(root, render);
}

/* --- 27. Base64 image <-> data URI --- */
function mountBase64Image(root, helpers, uid) {
  let src = null;
  root.innerHTML = intro('Turn an image into a Base64 data URI for inline CSS/HTML, or paste a data URI back into a downloadable image. All local.')
    + dropZone(uid, 'file', 'Image to encode', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + `<div class="field"><label for="${uid}-input">…or paste a data URI / raw Base64 to decode</label>`
    + `<textarea id="${uid}-input" class="textarea" data-field="input" rows="6" spellcheck="false" placeholder="data:image/png;base64,iVBORw0KGgo…"></textarea></div>`
    + btnRow(btn('download', 'Download decoded image', true))
    + statsBox() + previewBox() + outputBox(uid, 'Data URI + snippets', 8);
  const canvas = q(root, '[data-canvas="preview"]');
  let decoded = null;
  async function showDataUri(dataUri, meta) {
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = dataUri; });
    const scale = Math.min(1, 700 / img.naturalWidth);
    drawToCanvas(canvas, img, img.naturalWidth * scale, img.naturalHeight * scale);
    showCanvas(root);
    setStats(root, [
      ['dimensions', `${img.naturalWidth}×${img.naturalHeight}`],
      ['data URI length', `${dataUri.length.toLocaleString()} chars`],
      ...meta,
    ]);
    setOutput(root, `${dataUri}\n\nCSS:\nbackground-image: url("${dataUri.slice(0, 80)}…");\n\nHTML:\n<img src="${dataUri.slice(0, 80)}…" alt="">`);
    q(root, '[data-output]').dataset.full = dataUri;
  }
  wireDrop(root, 'file', async (file) => {
    try {
      if (src?.url) URL.revokeObjectURL(src.url);
      src = await loadImageFile(file);
      setDropLabel(root, 'file', `${src.name} · ${formatBytes(src.size)}`);
      const dataUri = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      decoded = null;
      q(root, '[data-field="input"]').value = '';
      await showDataUri(dataUri, [['file size', formatBytes(src.size)], ['type', src.type || 'image']]);
      helpers.setStatus('Encoded locally. Copy Result copies the full data URI.', 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  async function decode() {
    const input = fieldVal(root, 'input').trim();
    if (!input) return;
    const v = validateDataUri(input);
    if (!v.ok) { helpers.setStatus(v.error || 'Invalid Base64 — check for missing characters or padding.', 'error'); return; }
    const dataUri = `data:${v.mime};base64,${v.base64}`;
    try {
      await showDataUri(dataUri, [['decoded size', formatBytes(v.bytes)], ['type', v.mime]]);
      decoded = { dataUri, mime: v.mime };
      helpers.setStatus('Decoded locally — preview above.', 'ok');
    } catch { helpers.setStatus('That Base64 decoded, but it is not a displayable image.', 'error'); }
  }
  q(root, '[data-field="input"]').addEventListener('input', decode);
  q(root, '[data-action="download"]').addEventListener('click', async () => {
    const full = q(root, '[data-output]').dataset.full;
    if (!full) { helpers.setStatus('Encode or decode an image first.', 'error'); return; }
    const blob = await (await fetch(full)).blob();
    const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
    downloadBlob(blob, `decoded-image.${ext}`, helpers);
  });
  // Copy Result should give the full URI, not the truncated snippet view.
  const out = q(root, '[data-output]');
  out.addEventListener('focus', () => { if (out.dataset.full) out.value = out.dataset.full; });
  return () => { if (src?.url) URL.revokeObjectURL(src.url); };
}

/* --- 28. Filters & redactor --- */
function mountFilters(root, helpers, uid) {
  let src = null; let boxes = []; let dragStart = null;
  root.innerHTML = intro('Adjust grayscale, sepia, brightness, contrast and saturation — and drag boxes over sensitive areas to blur or pixelate them before sharing a screenshot.')
    + dropZone(uid, 'file', 'Image / screenshot', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + rangeIn(uid, 'brightness', 'Brightness', 20, 200, 100, 1, '%')
    + rangeIn(uid, 'contrast', 'Contrast', 20, 200, 100, 1, '%')
    + rangeIn(uid, 'saturate', 'Saturation', 0, 250, 100, 1, '%')
    + rangeIn(uid, 'grayscale', 'Grayscale', 0, 100, 0, 1, '%')
    + rangeIn(uid, 'sepia', 'Sepia', 0, 100, 0, 1, '%')
    + selectIn(uid, 'redactMode', 'Redaction style', [['pixelate', 'Pixelate'], ['blur', 'Blur'], ['black', 'Black box']], 'pixelate')
    + rangeIn(uid, 'strength', 'Redaction strength', 4, 60, 18)
    + btnRow(btn('undo', 'Undo last box') + btn('clearBoxes', 'Clear boxes') + btn('download', 'Download edited', true))
    + statsBox()
    + '</section><section>' + previewBox('preview', 'Preview — drag to redact') + '</section></div>';
  const canvas = q(root, '[data-canvas="preview"]');
  function filterCss() {
    return `brightness(${fieldNum(root, 'brightness', 100)}%) contrast(${fieldNum(root, 'contrast', 100)}%) `
      + `saturate(${fieldNum(root, 'saturate', 100)}%) grayscale(${fieldNum(root, 'grayscale', 0)}%) sepia(${fieldNum(root, 'sepia', 0)}%)`;
  }
  function render(target = canvas, fullRes = false) {
    if (!src) return null;
    const scale = fullRes ? 1 : Math.min(1, 900 / src.width);
    const w = Math.round(src.width * scale); const h = Math.round(src.height * scale);
    target.width = w; target.height = h;
    const x = target.getContext('2d');
    x.filter = filterCss();
    x.drawImage(src.img, 0, 0, w, h);
    x.filter = 'none';
    const mode = fieldVal(root, 'redactMode');
    const strength = fieldNum(root, 'strength', 18);
    for (const b of boxes) {
      const bx = b.x * w; const by = b.y * h; const bw = b.w * w; const bh = b.h * h;
      if (bw < 2 || bh < 2) continue;
      if (mode === 'black') { x.fillStyle = '#000'; x.fillRect(bx, by, bw, bh); }
      else if (mode === 'blur') {
        x.save(); x.beginPath(); x.rect(bx, by, bw, bh); x.clip();
        x.filter = `blur(${Math.max(2, strength / 2)}px)`;
        x.drawImage(target, 0, 0);
        x.restore(); x.filter = 'none';
      } else {
        const cell = Math.max(4, strength);
        const tw = Math.max(1, Math.round(bw / cell)); const th = Math.max(1, Math.round(bh / cell));
        const tmp = document.createElement('canvas'); tmp.width = tw; tmp.height = th;
        tmp.getContext('2d').drawImage(target, bx, by, bw, bh, 0, 0, tw, th);
        x.imageSmoothingEnabled = false;
        x.drawImage(tmp, 0, 0, tw, th, bx, by, bw, bh);
        x.imageSmoothingEnabled = true;
      }
      if (!fullRes) { x.strokeStyle = 'rgba(255,80,80,.85)'; x.lineWidth = 1.5; x.strokeRect(bx, by, bw, bh); }
    }
    showCanvas(root);
    setStats(root, [['image', `${src.width}×${src.height}`], ['redaction boxes', boxes.length]]);
    return target;
  }
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: clamp((e.clientX - r.left) / r.width, 0, 1),
      y: clamp((e.clientY - r.top) / r.height, 0, 1),
    };
  };
  canvas.addEventListener('pointerdown', (e) => { if (!src) return; dragStart = pos(e); canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragStart) return;
    const p = pos(e);
    const preview = {
      x: Math.min(dragStart.x, p.x), y: Math.min(dragStart.y, p.y),
      w: Math.abs(p.x - dragStart.x), h: Math.abs(p.y - dragStart.y),
    };
    render();
    const x = canvas.getContext('2d');
    x.strokeStyle = '#ff5050'; x.lineWidth = 2;
    x.strokeRect(preview.x * canvas.width, preview.y * canvas.height, preview.w * canvas.width, preview.h * canvas.height);
    canvas.dataset.pending = JSON.stringify(preview);
  });
  canvas.addEventListener('pointerup', () => {
    if (canvas.dataset.pending) {
      const b = JSON.parse(canvas.dataset.pending);
      if (b.w > 0.005 && b.h > 0.005) boxes.push(b);
      delete canvas.dataset.pending;
    }
    dragStart = null; render();
  });
  wireDrop(root, 'file', async (file) => {
    try {
      if (src?.url) URL.revokeObjectURL(src.url);
      src = await loadImageFile(file); boxes = [];
      setDropLabel(root, 'file', `${src.name} · ${src.width}×${src.height}`);
      render();
      helpers.setStatus('Drag over anything sensitive to redact it.', 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="undo"]').addEventListener('click', () => { boxes.pop(); render(); });
  q(root, '[data-action="clearBoxes"]').addEventListener('click', () => { boxes = []; render(); });
  q(root, '[data-action="download"]').addEventListener('click', async () => {
    if (!src) { helpers.setStatus('Load an image first.', 'error'); return; }
    const full = render(document.createElement('canvas'), true);
    downloadBlob(await canvasBlob(full, 'image/png'), `${baseName(src.name)}-edited.png`, helpers);
  });
  live(root, () => render());
  return () => { if (src?.url) URL.revokeObjectURL(src.url); };
}

/* --- 29. Border-radius / blob generator --- */
function mountBlob(root, helpers, uid) {
  const labels = ['Top-left ↔', 'Top-right ↔', 'Bottom-right ↔', 'Bottom-left ↔',
    'Top-left ↕', 'Top-right ↕', 'Bottom-right ↕', 'Bottom-left ↕'];
  const defaults = [62, 38, 46, 54, 58, 42, 64, 36];
  root.innerHTML = intro('Sculpt organic blob shapes with eight border-radius handles. Drag the sliders or randomise, then copy the CSS.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + defaults.map((v, i) => rangeIn(uid, `r${i}`, labels[i], 0, 100, v, 1, '%')).join('')
    + colourIn(uid, 'colour', 'Blob colour', '#14532D')
    + btnRow(btn('random', 'Random blob') + btn('circle', 'Perfect circle') + btn('square', 'Square'))
    + '</section><section><div class="field"><label>Preview</label>'
    + '<div style="display:grid;place-items:center;padding:1rem"><div data-blob style="width:min(17rem,70vw);aspect-ratio:1;display:grid;place-items:center;color:#d9ffe9;font-weight:800;transition:border-radius .25s ease">BLOB</div></div></div></section></div>'
    + outputBox(uid, 'CSS (copy-ready)', 5);
  function values() { return defaults.map((_, i) => fieldNum(root, `r${i}`, 50)); }
  function setValues(vals) {
    vals.forEach((v, i) => {
      const el = q(root, `[data-field="r${i}"]`);
      el.value = v;
      const rv = q(root, `[data-range-value="r${i}"]`);
      if (rv) rv.textContent = `${v}%`;
    });
    update();
  }
  function update() {
    const css = borderRadiusCss(values());
    const blob = q(root, '[data-blob]');
    blob.style.borderRadius = css.replace('border-radius: ', '').replace(/;$/, '');
    blob.style.background = `linear-gradient(135deg, ${colourVal(root, 'colour', '#14532D')}, #0e7490)`;
    setOutput(root, `.blob {\n  ${css}\n  background: linear-gradient(135deg, ${colourVal(root, 'colour', '#14532D')}, #0E7490);\n}`);
  }
  q(root, '[data-action="random"]').addEventListener('click', () =>
    setValues(defaults.map(() => Math.round(25 + Math.random() * 65))));
  q(root, '[data-action="circle"]').addEventListener('click', () => setValues(Array(8).fill(50)));
  q(root, '[data-action="square"]').addEventListener('click', () => setValues(Array(8).fill(0)));
  live(root, update);
}

/* --- 30. Colour blindness simulator --- */
function mountColourBlind(root, helpers, uid) {
  let src = null;
  const types = [['protanopia', 'Protanopia (red-blind)'], ['deuteranopia', 'Deuteranopia (green-blind)'],
    ['tritanopia', 'Tritanopia (blue-blind)'], ['achromatopsia', 'Achromatopsia (no colour)']];
  root.innerHTML = intro('Preview an image or palette through colour-vision-deficiency simulations, side by side with the original.')
    + dropZone(uid, 'file', 'Image (optional)', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + colourIn(uid, 'colour', '…or test a single colour', '#E11D48')
    + selectIn(uid, 'type', 'Simulation', types, 'deuteranopia')
    + btnRow(btn('download', 'Download simulated image', true))
    + '<div class="tool-grid" style="align-items:start">'
    + previewBox('orig', 'Original') + previewBox('sim', 'Simulated') + '</div>'
    + '<div data-paletteRow></div>'
    + outputBox(uid, 'Simulated colours', 7);
  const origCanvas = q(root, '[data-canvas="orig"]');
  const simCanvas = q(root, '[data-canvas="sim"]');
  function simulateCanvas(source, target, type) {
    target.width = source.width; target.height = source.height;
    const x = target.getContext('2d');
    x.drawImage(source, 0, 0);
    const data = x.getImageData(0, 0, target.width, target.height);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const out = simulateColourBlind({ r: px[i], g: px[i + 1], b: px[i + 2] }, type);
      px[i] = out.r; px[i + 1] = out.g; px[i + 2] = out.b;
    }
    x.putImageData(data, 0, 0);
  }
  function render() {
    const type = fieldVal(root, 'type');
    const base = colourVal(root, 'colour', '#E11D48');
    const pal = paletteHarmonies(base);
    const all = [...new Set([base, ...pal.complementary, ...pal.triadic, ...pal.analogous])];
    q(root, '[data-paletteRow]').innerHTML = '<div class="field"><label>Palette: original → simulated</label>'
      + '<div style="display:flex;flex-wrap:wrap;gap:.5rem">'
      + all.map((h) => {
        const sim = rgbToHex(simulateColourBlind(parseHex(h), type));
        return `<span style="text-align:center;font-size:.68rem;font-weight:700"><span style="display:block;width:3.6rem;height:2rem;border-radius:8px 8px 0 0;background:${h};border:1px solid rgba(128,128,128,.4)"></span><span style="display:block;width:3.6rem;height:2rem;border-radius:0 0 8px 8px;background:${sim};border:1px solid rgba(128,128,128,.4)"></span>${h}<br>→ ${sim}</span>`;
      }).join('') + '</div></div>';
    setOutput(root, all.map((h) => `${h} → ${rgbToHex(simulateColourBlind(parseHex(h), type))}`).join('\n')
      + `\n\nSimulation: ${type}`);
    if (!src) {
      // draw colour test chart so the tool works without an upload
      const chart = document.createElement('canvas'); chart.width = 640; chart.height = 400;
      const x = chart.getContext('2d');
      all.forEach((h, i) => {
        x.fillStyle = h;
        x.fillRect((i % 4) * 160, Math.floor(i / 4) * 200, 160, 200);
      });
      drawToCanvas(origCanvas, chart, 640, 400);
      simulateCanvas(origCanvas, simCanvas, type);
    } else {
      const scale = Math.min(1, 640 / src.width);
      drawToCanvas(origCanvas, src.img, src.width * scale, src.height * scale);
      simulateCanvas(origCanvas, simCanvas, type);
    }
    showCanvas(root, 'orig'); showCanvas(root, 'sim');
  }
  wireDrop(root, 'file', async (file) => {
    try {
      if (src?.url) URL.revokeObjectURL(src.url);
      src = await loadImageFile(file);
      setDropLabel(root, 'file', `${src.name} · ${src.width}×${src.height}`);
      render();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="download"]').addEventListener('click', async () => {
    downloadBlob(await canvasBlob(simCanvas, 'image/png'),
      `colour-blind-${fieldVal(root, 'type')}.png`, helpers);
  });
  live(root, render);
  return () => { if (src?.url) URL.revokeObjectURL(src.url); };
}


/* --- 199. Manual Background Remover & Cutout ---
   Clean-room, local-only, NOT AI: a basic corner-colour flood-fill
   first guess plus magic-wand, erase/restore brushes and edge
   feathering for manual refinement. Pure mask logic below is
   DOM-free and unit-tested; the mount builds the canvas editor. */

export function workingSize(w, h, maxDim = 1600) {
  const W = Math.max(1, Math.round(Number(w) || 1));
  const H = Math.max(1, Math.round(Number(h) || 1));
  const scale = Math.min(1, maxDim / Math.max(W, H));
  return {
    width: Math.max(1, Math.round(W * scale)),
    height: Math.max(1, Math.round(H * scale)),
    scale, downscaled: scale < 1,
  };
}
export const exportDimensions = (w, h, maxDim = 1600) => workingSize(w, h, maxDim);

// Flood fill from (x,y): returns Uint8Array(w*h), 1 = in region.
// A pixel joins when every channel is within `tolerance` (0-255)
// of the seed pixel's colour. Iterative stack, no recursion.
export function floodFillMask(pixels, w, h, x, y, tolerance = 32) {
  const out = new Uint8Array(Math.max(0, w * h));
  const sx = Math.floor(x); const sy = Math.floor(y);
  if (!pixels || sx < 0 || sy < 0 || sx >= w || sy >= h) return out;
  const tol = clamp(Number(tolerance) || 0, 0, 255);
  const si = (sy * w + sx) * 4;
  const sr = pixels[si]; const sg = pixels[si + 1]; const sb = pixels[si + 2];
  const stack = [sy * w + sx];
  out[sy * w + sx] = 1;
  while (stack.length) {
    const p = stack.pop();
    const px = p % w; const py = (p - px) / w;
    const neighbours = [];
    if (px > 0) neighbours.push(p - 1);
    if (px < w - 1) neighbours.push(p + 1);
    if (py > 0) neighbours.push(p - w);
    if (py < h - 1) neighbours.push(p + w);
    for (const n of neighbours) {
      if (out[n]) continue;
      const i = n * 4;
      if (Math.abs(pixels[i] - sr) <= tol
        && Math.abs(pixels[i + 1] - sg) <= tol
        && Math.abs(pixels[i + 2] - sb) <= tol) {
        out[n] = 1; stack.push(n);
      }
    }
  }
  return out;
}

// Basic auto first guess: flood-fill in from all four corners
// (the usual background) and return an alpha mask, 255 = keep,
// 0 = removed. Labelled basic/manual-refine in the UI — it is a
// colour flood fill, not AI segmentation, so busy backgrounds and
// subjects touching the edges need brush/wand cleanup.
export function autoBackgroundMask(pixels, w, h, tolerance = 32) {
  const mask = new Uint8ClampedArray(Math.max(0, w * h)).fill(255);
  if (!pixels || w < 1 || h < 1) return mask;
  const corners = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
  const seenSeeds = new Set();
  for (const [cx, cy] of corners) {
    const key = `${pixels[(cy * w + cx) * 4]},${pixels[(cy * w + cx) * 4 + 1]},${pixels[(cy * w + cx) * 4 + 2]}`;
    if (seenSeeds.has(key)) continue;
    seenSeeds.add(key);
    const region = floodFillMask(pixels, w, h, cx, cy, tolerance);
    for (let i = 0; i < region.length; i += 1) if (region[i]) mask[i] = 0;
  }
  return mask;
}

// One brush stamp on an alpha mask (255 keep / 0 removed), in place.
// mode 'erase'/'background' pushes alpha toward 0, 'restore'/
// 'foreground' toward 255. softness 0 (hard edge) .. 1 (fully
// feathered); strength 0..1 opacity of the stamp. Values > 1 are
// read as percents, so sliders can pass 0-100 directly.
export function applyBrush(mask, w, h, x, y, radius, softness = 0.5, strength = 1, mode = 'erase') {
  if (!mask || w < 1 || h < 1) return mask;
  const r = Math.max(0.5, Number(radius) || 0.5);
  let soft = Number(softness); if (!Number.isFinite(soft)) soft = 0.5;
  if (soft > 1) soft /= 100;
  soft = clamp(soft, 0, 1);
  let str = Number(strength); if (!Number.isFinite(str)) str = 1;
  if (str > 1) str /= 100;
  str = clamp(str, 0, 1);
  const erase = mode !== 'restore' && mode !== 'foreground' && mode !== 'fg';
  const hardCore = 1 - soft; // fraction of radius at full strength
  const x0 = Math.max(0, Math.floor(x - r)); const x1 = Math.min(w - 1, Math.ceil(x + r));
  const y0 = Math.max(0, Math.floor(y - r)); const y1 = Math.min(h - 1, Math.ceil(y + r));
  for (let py = y0; py <= y1; py += 1) {
    for (let px = x0; px <= x1; px += 1) {
      const d = Math.hypot(px - x, py - y) / r;
      if (d > 1) continue;
      let fall = 1;
      if (d > hardCore) {
        const t = soft === 0 ? 1 : (d - hardCore) / soft; // 0 at core edge, 1 at rim
        fall = 1 - t * t * (3 - 2 * t); // smoothstep
      }
      const a = fall * str;
      const i = py * w + px;
      mask[i] = erase ? mask[i] * (1 - a) : mask[i] + (255 - mask[i]) * a;
    }
  }
  return mask;
}

// Separable box blur of the alpha mask = edge feather/smooth.
// Returns a new mask; radius 0 returns a copy unchanged.
export function featherMask(mask, w, h, radius = 1) {
  const r = Math.max(0, Math.round(Number(radius) || 0));
  const src = Uint8ClampedArray.from(mask || []);
  if (!r || w < 1 || h < 1 || src.length !== w * h) return src;
  const tmp = new Float32Array(w * h);
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y += 1) {
    let sum = 0;
    for (let x = -r; x <= r; x += 1) sum += src[y * w + clamp(x, 0, w - 1)];
    for (let x = 0; x < w; x += 1) {
      tmp[y * w + x] = sum / (2 * r + 1);
      sum += src[y * w + clamp(x + r + 1, 0, w - 1)] - src[y * w + clamp(x - r, 0, w - 1)];
    }
  }
  for (let x = 0; x < w; x += 1) {
    let sum = 0;
    for (let y = -r; y <= r; y += 1) sum += tmp[clamp(y, 0, h - 1) * w + x];
    for (let y = 0; y < h; y += 1) {
      out[y * w + x] = sum / (2 * r + 1);
      sum += tmp[clamp(y + r + 1, 0, h - 1) * w + x] - tmp[clamp(y - r, 0, h - 1) * w + x];
    }
  }
  return out;
}

// Composite RGBA pixels with an alpha mask. bg null = transparent
// (alpha = mask, colours untouched); bg {r,g,b} = flattened onto
// that colour (alpha 255). Returns a new Uint8ClampedArray.
export function compositePixels(pixels, mask, w, h, bg = null) {
  const out = new Uint8ClampedArray(Math.max(0, w * h * 4));
  if (!pixels || !mask) return out;
  for (let i = 0; i < w * h; i += 1) {
    const o = i * 4;
    const a = (mask[i] ?? 255) / 255;
    if (bg) {
      out[o] = pixels[o] * a + bg.r * (1 - a);
      out[o + 1] = pixels[o + 1] * a + bg.g * (1 - a);
      out[o + 2] = pixels[o + 2] * a + bg.b * (1 - a);
      out[o + 3] = 255;
    } else {
      out[o] = pixels[o]; out[o + 1] = pixels[o + 1]; out[o + 2] = pixels[o + 2];
      out[o + 3] = (pixels[o + 3] ?? 255) * a;
    }
  }
  return out;
}

export function maskCoverage(mask) {
  if (!mask || !mask.length) return { kept: 0, removed: 0, partial: 0, keptPct: 0, removedPct: 0 };
  let kept = 0; let removed = 0; let partial = 0;
  for (const v of mask) { if (v >= 250) kept += 1; else if (v <= 5) removed += 1; else partial += 1; }
  const pct = (n) => Math.round((n / mask.length) * 1000) / 10;
  return { kept, removed, partial, keptPct: pct(kept), removedPct: pct(removed) };
}

/* --- crop geometry (pure, shared by tool 20) --- */
export function clampCrop(crop, w, h, ratio = 0) {
  if (!crop) return null;
  let { x, y, w: cw, h: ch } = crop;
  cw = clamp(cw, 1, w); ch = clamp(ch, 1, h);
  if (ratio > 0) {
    if (cw / ch > ratio) cw = ch * ratio; else ch = cw / ratio;
    if (cw > w) { cw = w; ch = cw / ratio; }
    if (ch > h) { ch = h; cw = ch * ratio; }
  }
  x = clamp(x, 0, Math.max(0, w - cw));
  y = clamp(y, 0, Math.max(0, h - ch));
  return { x, y, w: cw, h: ch };
}
// Drag one of 8 handles ('nw','n','ne','e','se','s','sw','w') or
// 'move' by (dx,dy) in image px, keeping the opposite edge fixed.
export function moveCropHandle(crop, handle, dx, dy, w, h, ratio = 0) {
  if (!crop) return null;
  if (handle === 'move') return clampCrop({ ...crop, x: crop.x + dx, y: crop.y + dy }, w, h, 0);
  let x0 = crop.x; let y0 = crop.y; let x1 = crop.x + crop.w; let y1 = crop.y + crop.h;
  if (handle.includes('w')) x0 += dx;
  if (handle.includes('e')) x1 += dx;
  if (handle.includes('n')) y0 += dy;
  if (handle.includes('s')) y1 += dy;
  if (x1 - x0 < 8) { if (handle.includes('w')) x0 = x1 - 8; else x1 = x0 + 8; }
  if (y1 - y0 < 8) { if (handle.includes('n')) y0 = y1 - 8; else y1 = y0 + 8; }
  let next = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  if (ratio > 0 && handle.length === 2) {
    // Corner drag with a locked ratio: width drives, anchor corner fixed.
    next.h = next.w / ratio;
    if (handle.includes('n')) next.y = y1 - next.h;
  }
  next.x = clamp(next.x, 0, w - 1); next.y = clamp(next.y, 0, h - 1);
  next.w = clamp(next.w, 1, w - next.x); next.h = clamp(next.h, 1, h - next.y);
  return next;
}
// Bounding box of a w x h image rotated by `deg` (straighten).
export function straightenSize(w, h, deg = 0) {
  const rad = (Math.abs(Number(deg) || 0) * Math.PI) / 180;
  const c = Math.cos(rad); const s = Math.sin(rad);
  return { width: Math.max(1, Math.round(w * c + h * s)), height: Math.max(1, Math.round(w * s + h * c)) };
}

function mountBgRemover(root, helpers, uid) {
  let src = null; // loaded image
  let W = 0; let H = 0; // working (preview/edit) resolution
  let pixels = null; // Uint8ClampedArray RGBA at W x H
  let mask = null; // Uint8ClampedArray alpha, 255 keep / 0 removed
  let bgPhoto = null;
  let undoStack = []; let redoStack = [];
  let view = { scale: 1, ox: 0, oy: 0 }; // display transform
  let cursor = null; // brush cursor in image coords
  let showOriginal = false;
  const pointers = new Map();
  let stroke = null; let pinch = null; let panStart = null;

  root.innerHTML = intro('Remove a background by hand — no AI, nothing uploaded. Start with the basic auto guess (it flood-fills the corner colour), then refine with the magic wand and erase/restore brushes. Best on plain backgrounds; busy scenes need manual brush work.')
    + dropZone(uid, 'file', 'Image', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'mode', 'Tool', [
      ['erase', '🧽 Erase brush (background)'], ['restore', '🖌 Restore brush (foreground)'],
      ['wand', '🪄 Magic wand (tap a colour region)'], ['pan', '✋ Pan / move view'],
    ], 'erase')
    + rangeIn(uid, 'brush', 'Brush size', 2, 300, 60, 1, 'px')
    + rangeIn(uid, 'softness', 'Softness / feather', 0, 100, 50, 1, '%')
    + rangeIn(uid, 'hardness', 'Hardness', 0, 100, 50, 1, '%')
    + rangeIn(uid, 'strength', 'Brush opacity / strength', 5, 100, 100, 1, '%')
    + rangeIn(uid, 'tolerance', 'Wand / auto tolerance', 0, 120, 32, 1, '')
    + rangeIn(uid, 'feather', 'Edge feather / smooth', 0, 8, 1, 1, 'px')
    + btnRow(btn('auto', '✨ Basic auto guess (corner colour)', true) + btn('applyFeather', 'Feather edges'))
    + btnRow(btn('undo', '↩ Undo') + btn('redo', '↪ Redo') + btn('reset', 'Reset mask'))
    + selectIn(uid, 'previewBg', 'Preview background', [
      ['checker', 'Checkerboard (transparent)'], ['white', 'White'], ['black', 'Black'],
      ['colour', 'Chosen colour'], ['photo', 'Replacement photo (below)'],
    ], 'checker')
    + colourIn(uid, 'bgColour', 'Background colour', '#FFFFFF')
    + dropZone(uid, 'bgFile', 'Replacement background photo (optional)', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + checkIn('beforeAfter', 'Show original (before / after)')
    + btnRow(btn('zoomOut', '− Zoom') + btn('zoomFit', 'Fit') + btn('zoomIn', '+ Zoom') + btn('zoom100', '100%'))
    + selectIn(uid, 'format', 'Export format', [
      ['image/png', 'PNG (transparent)'], ['image/webp', 'WebP (transparent)'],
      ['image/jpeg', 'JPG (on chosen background colour)'],
    ], 'image/png')
    + btnRow(btn('download', 'Download cutout', true) + btn('sample', 'Try sample image'))
    + statsBox()
    + '<p class="muted small">Large photos are edited at up to 1600px for speed; export upscales the mask back to the original size when the original is bigger. Pinch or scroll to zoom, two-finger drag or Pan tool to move. Ctrl/⌘+Z undo, Ctrl/⌘+Shift+Z redo.</p>'
    + '</section><section>' + previewBox('preview', 'Editor — paint over the background to erase it') + '</section></div>';

  const canvas = q(root, '[data-canvas="preview"]');
  const composite = document.createElement('canvas'); // offscreen cutout at W x H
  const mode = () => fieldVal(root, 'mode') || 'erase';
  const brushR = () => Math.max(1, fieldNum(root, 'brush', 60) / 2);
  // Softness and hardness are two views of one value; whichever the
  // user touched last wins (synced in the input handler below).
  const softness = () => clamp(fieldNum(root, 'softness', 50) / 100, 0, 1);

  function fitView() {
    if (!W) return;
    const boxW = Math.min(920, Math.max(280, (root.clientWidth || 720) - 24));
    canvas.width = Math.round(boxW);
    canvas.height = Math.round(clamp(boxW * (H / W), 200, 760));
    view.scale = Math.min(canvas.width / W, canvas.height / H);
    view.ox = (canvas.width - W * view.scale) / 2;
    view.oy = (canvas.height - H * view.scale) / 2;
  }
  function rebuildComposite(dirty = null) {
    if (!pixels || !mask) return;
    if (composite.width !== W || composite.height !== H) { composite.width = W; composite.height = H; dirty = null; }
    const ctx = composite.getContext('2d');
    if (dirty) {
      const x0 = clamp(Math.floor(dirty.x0), 0, W - 1); const y0 = clamp(Math.floor(dirty.y0), 0, H - 1);
      const x1 = clamp(Math.ceil(dirty.x1), x0 + 1, W); const y1 = clamp(Math.ceil(dirty.y1), y0 + 1, H);
      const img = ctx.createImageData(x1 - x0, y1 - y0);
      for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
        const i = y * W + x; const o = ((y - y0) * (x1 - x0) + (x - x0)) * 4;
        img.data[o] = pixels[i * 4]; img.data[o + 1] = pixels[i * 4 + 1];
        img.data[o + 2] = pixels[i * 4 + 2];
        img.data[o + 3] = (pixels[i * 4 + 3] ?? 255) * (mask[i] / 255);
      }
      ctx.putImageData(img, x0, y0);
    } else {
      const img = ctx.createImageData(W, H);
      img.data.set(compositePixels(pixels, mask, W, H, null));
      ctx.putImageData(img, 0, 0);
    }
  }
  function render() {
    if (!src || !W) return;
    const x = canvas.getContext('2d');
    const bg = fieldVal(root, 'previewBg') || 'checker';
    x.clearRect(0, 0, canvas.width, canvas.height);
    if (bg === 'checker' || showOriginal) {
      const s = 14;
      for (let yy = 0; yy < canvas.height / s; yy += 1) for (let xx = 0; xx < canvas.width / s; xx += 1) {
        x.fillStyle = (xx + yy) % 2 ? '#c9ced6' : '#f4f6f8';
        x.fillRect(xx * s, yy * s, s, s);
      }
    } else if (bg === 'photo' && bgPhoto) {
      const sc = Math.max(canvas.width / bgPhoto.width, canvas.height / bgPhoto.height);
      x.drawImage(bgPhoto.img, (canvas.width - bgPhoto.width * sc) / 2,
        (canvas.height - bgPhoto.height * sc) / 2, bgPhoto.width * sc, bgPhoto.height * sc);
    } else {
      x.fillStyle = bg === 'black' ? '#000000' : bg === 'colour' ? colourVal(root, 'bgColour', '#FFFFFF') : '#ffffff';
      x.fillRect(0, 0, canvas.width, canvas.height);
    }
    x.imageSmoothingEnabled = view.scale < 1;
    if (showOriginal) x.drawImage(src.img, view.ox, view.oy, W * view.scale, H * view.scale);
    else x.drawImage(composite, view.ox, view.oy, W * view.scale, H * view.scale);
    if (cursor && (mode() === 'erase' || mode() === 'restore')) {
      x.strokeStyle = mode() === 'erase' ? '#ff5470' : '#39ff9a';
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(view.ox + cursor.x * view.scale, view.oy + cursor.y * view.scale,
        Math.max(2, brushR() * view.scale), 0, Math.PI * 2);
      x.stroke();
    }
    showCanvas(root);
    const cov = maskCoverage(mask);
    setStats(root, [
      ['original', `${src.width}×${src.height}`],
      ['editing', `${W}×${H}${W < src.width ? ' (export upscales mask)' : ''}`],
      ['removed', `${cov.removedPct}%`],
      ['kept', `${cov.keptPct}%`],
      ['zoom', `${Math.round(view.scale * 100)}%`],
      ['undo', `${undoStack.length}`],
    ]);
  }
  function pushUndo() {
    if (!mask) return;
    undoStack.push(Uint8ClampedArray.from(mask));
    if (undoStack.length > 30) undoStack.shift();
    redoStack = [];
  }
  function setMask(next, label) {
    pushUndo(); mask = next; rebuildComposite(); render();
    if (label) helpers.setStatus(label, 'ok');
  }
  function loadSource(loaded) {
    src = loaded;
    const size = workingSize(src.width, src.height, 1600);
    W = size.width; H = size.height;
    const work = document.createElement('canvas');
    const ctx = drawToCanvas(work, src.img, W, H);
    pixels = Uint8ClampedArray.from(ctx.getImageData(0, 0, W, H).data);
    mask = new Uint8ClampedArray(W * H).fill(255);
    undoStack = []; redoStack = []; showOriginal = false;
    const ba = q(root, '[data-field="beforeAfter"]'); if (ba) ba.checked = false;
    fitView(); rebuildComposite(); render();
    helpers.setStatus(size.downscaled
      ? `Loaded ${src.width}×${src.height}; editing at ${W}×${H} for speed, export upscales the mask. Try the basic auto guess, then refine by hand.`
      : 'Loaded. Try the basic auto guess, then refine with wand and brushes.', 'ok');
  }
  async function onFile(file) {
    try {
      if (src?.url) URL.revokeObjectURL(src.url);
      const loaded = await loadImageFile(file);
      setDropLabel(root, 'file', `${loaded.name} · ${loaded.width}×${loaded.height}`);
      loadSource(loaded);
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  }
  wireDrop(root, 'file', onFile);
  wireDrop(root, 'bgFile', async (file) => {
    try {
      if (bgPhoto?.url) URL.revokeObjectURL(bgPhoto.url);
      bgPhoto = await loadImageFile(file);
      setDropLabel(root, 'bgFile', `${bgPhoto.name} · ${bgPhoto.width}×${bgPhoto.height}`);
      const sel = q(root, '[data-field="previewBg"]'); if (sel) sel.value = 'photo';
      render();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });

  const toImage = (e) => {
    const r = canvas.getBoundingClientRect();
    const cx = (e.clientX - r.left) * (canvas.width / Math.max(1, r.width));
    const cy = (e.clientY - r.top) * (canvas.height / Math.max(1, r.height));
    return { cx, cy, x: (cx - view.ox) / view.scale, y: (cy - view.oy) / view.scale };
  };
  function stamp(x0, y0, x1, y1) {
    const r = brushR();
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist / Math.max(1, r / 3))); // interpolate, no dotted lines
    for (let i = 0; i <= steps; i += 1) {
      applyBrush(mask, W, H, x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps,
        r, softness(), fieldNum(root, 'strength', 100) / 100, mode());
    }
    rebuildComposite({
      x0: Math.min(x0, x1) - r - 2, y0: Math.min(y0, y1) - r - 2,
      x1: Math.max(x0, x1) + r + 2, y1: Math.max(y0, y1) + r + 2,
    });
    render();
  }
  function zoomAt(cx, cy, factor) {
    const next = clamp(view.scale * factor, 0.05, 12);
    const k = next / view.scale;
    view.ox = cx - (cx - view.ox) * k;
    view.oy = cy - (cy - view.oy) * k;
    view.scale = next;
    render();
  }
  canvas.addEventListener('wheel', (e) => {
    if (!src) return;
    e.preventDefault();
    const p = toImage(e);
    zoomAt(p.cx, p.cy, e.deltaY < 0 ? 1.12 : 1 / 1.12);
  }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    if (!src) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      stroke = null; panStart = null;
      return;
    }
    const p = toImage(e);
    cursor = { x: p.x, y: p.y };
    if (mode() === 'pan' || e.button === 1) { panStart = { cx: p.cx, cy: p.cy, ox: view.ox, oy: view.oy }; return; }
    if (mode() === 'wand') {
      const region = floodFillMask(pixels, W, H, p.x, p.y, fieldNum(root, 'tolerance', 32));
      const count = region.reduce((s, v) => s + v, 0);
      if (!count) { helpers.setStatus('Tap inside the image for the magic wand.', 'error'); return; }
      const next = Uint8ClampedArray.from(mask);
      for (let i = 0; i < region.length; i += 1) if (region[i]) next[i] = 0;
      setMask(next, `Magic wand removed ${count.toLocaleString()} similar-colour pixels. Undo if it took too much.`);
      return;
    }
    pushUndo();
    stroke = { x: p.x, y: p.y };
    stamp(p.x, p.y, p.x, p.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!src) return;
    const p = toImage(e);
    cursor = { x: p.x, y: p.y };
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2; const my = (a.y + b.y) / 2;
      const r = canvas.getBoundingClientRect();
      const cx = (mx - r.left) * (canvas.width / Math.max(1, r.width));
      const cy = (my - r.top) * (canvas.height / Math.max(1, r.height));
      if (pinch.d > 0) zoomAt(cx, cy, d / pinch.d);
      view.ox += (mx - pinch.mx) * (canvas.width / Math.max(1, r.width));
      view.oy += (my - pinch.my) * (canvas.height / Math.max(1, r.height));
      pinch = { d, mx, my };
      render();
      return;
    }
    if (panStart) {
      view.ox = panStart.ox + (p.cx - panStart.cx);
      view.oy = panStart.oy + (p.cy - panStart.cy);
      render();
      return;
    }
    if (stroke) { stamp(stroke.x, stroke.y, p.x, p.y); stroke = { x: p.x, y: p.y }; }
    else render();
  });
  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) { stroke = null; panStart = null; }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => { cursor = null; if (src) render(); });

  // Keep softness/hardness mirrored; other controls just re-render.
  qa(root, 'input, select').forEach((el) => {
    if (el.type === 'file') return;
    el.addEventListener('input', () => {
      const rv = q(root, `[data-range-value="${el.dataset.field}"]`);
      if (rv && el.type === 'range') rv.textContent = el.value + (rv.textContent.replace(/^[\d.-]+/, '') || '');
      if (el.dataset.field === 'softness' || el.dataset.field === 'hardness') {
        const otherKey = el.dataset.field === 'softness' ? 'hardness' : 'softness';
        const other = q(root, `[data-field="${otherKey}"]`);
        if (other) {
          other.value = String(100 - Number(el.value || 0));
          const orv = q(root, `[data-range-value="${otherKey}"]`);
          if (orv) orv.textContent = `${other.value}%`;
        }
      }
      if (el.type === 'color') { const hex = q(root, `[data-field="${el.dataset.field}Hex"]`); if (hex) hex.value = el.value.toUpperCase(); }
      if (el.dataset.field === 'beforeAfter') showOriginal = Boolean(el.checked);
      if (src) render();
    });
  });
  root.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
    e.preventDefault();
    q(root, `[data-action="${e.shiftKey ? 'redo' : 'undo'}"]`)?.click();
  });

  const act = (name, fn) => q(root, `[data-action="${name}"]`).addEventListener('click', fn);
  const needImage = () => { if (!src) { helpers.setStatus('Load an image first.', 'error'); return true; } return false; };
  act('auto', () => {
    if (needImage()) return;
    setMask(autoBackgroundMask(pixels, W, H, fieldNum(root, 'tolerance', 32)),
      'Basic auto guess done (corner-colour flood fill, not AI). Refine edges with wand + erase/restore brushes.');
  });
  act('applyFeather', () => {
    if (needImage()) return;
    const r = fieldNum(root, 'feather', 1);
    if (!r) { helpers.setStatus('Set Edge feather above 0 first.', 'error'); return; }
    setMask(featherMask(mask, W, H, r), `Edges feathered by ${r}px.`);
  });
  act('undo', () => {
    if (!undoStack.length) { helpers.setStatus('Nothing to undo.', 'error'); return; }
    redoStack.push(Uint8ClampedArray.from(mask));
    mask = undoStack.pop(); rebuildComposite(); render();
  });
  act('redo', () => {
    if (!redoStack.length) { helpers.setStatus('Nothing to redo.', 'error'); return; }
    undoStack.push(Uint8ClampedArray.from(mask));
    mask = redoStack.pop(); rebuildComposite(); render();
  });
  act('reset', () => {
    if (needImage()) return;
    setMask(new Uint8ClampedArray(W * H).fill(255), 'Mask reset — whole image kept again.');
  });
  act('zoomIn', () => { if (!needImage()) zoomAt(canvas.width / 2, canvas.height / 2, 1.3); });
  act('zoomOut', () => { if (!needImage()) zoomAt(canvas.width / 2, canvas.height / 2, 1 / 1.3); });
  act('zoomFit', () => { if (!needImage()) { fitView(); render(); } });
  act('zoom100', () => {
    if (needImage()) return;
    view.scale = 1; view.ox = (canvas.width - W) / 2; view.oy = (canvas.height - H) / 2; render();
  });
  act('sample', () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 620;
    const x = c.getContext('2d');
    x.fillStyle = '#bfe3ff'; x.fillRect(0, 0, 900, 620);
    x.fillStyle = '#2f9e44'; x.beginPath(); x.arc(450, 330, 170, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffd43b'; x.beginPath(); x.arc(450, 250, 80, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#212529'; x.font = '700 44px Arial, sans-serif'; x.textAlign = 'center';
    x.fillText('CUT ME OUT', 450, 560);
    loadSource({ img: c, url: null, width: 900, height: 620, name: 'sample.png', size: 0, type: 'image/png' });
    setDropLabel(root, 'file', 'Sample image · 900×620');
  });
  act('download', async () => {
    if (needImage()) return;
    const startedAt = Date.now();
    const job = helpers.progress?.('Exporting cutout');
    try {
    job?.update(0.4, 'applying mask…');
    const format = fieldVal(root, 'format') || 'image/png';
    const out = document.createElement('canvas');
    // Export at original resolution: draw the original, then apply
    // the (possibly upscaled, smoothed) mask as its alpha.
    out.width = src.width; out.height = src.height;
    const x = out.getContext('2d');
    if (format === 'image/jpeg') {
      x.fillStyle = colourVal(root, 'bgColour', '#FFFFFF');
      x.fillRect(0, 0, out.width, out.height);
    }
    const cut = document.createElement('canvas');
    cut.width = src.width; cut.height = src.height;
    const cx = cut.getContext('2d');
    cx.drawImage(src.img, 0, 0, src.width, src.height);
    if (W === src.width && H === src.height) {
      const img = cx.getImageData(0, 0, W, H);
      img.data.set(compositePixels(pixels, mask, W, H, null));
      cx.putImageData(img, 0, 0);
    } else {
      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = W; maskCanvas.height = H;
      const mx = maskCanvas.getContext('2d');
      const mimg = mx.createImageData(W, H);
      for (let i = 0; i < W * H; i += 1) {
        mimg.data[i * 4] = 255; mimg.data[i * 4 + 1] = 255;
        mimg.data[i * 4 + 2] = 255; mimg.data[i * 4 + 3] = mask[i];
      }
      mx.putImageData(mimg, 0, 0);
      cx.globalCompositeOperation = 'destination-in';
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
      cx.drawImage(maskCanvas, 0, 0, src.width, src.height);
      cx.globalCompositeOperation = 'source-over';
    }
    x.drawImage(cut, 0, 0);
    const ext = format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';
    job?.update(0.8, 'encoding…');
    const blob = await canvasBlob(out, format, 0.92);
    if (!blob) { job?.fail('Encode failed.'); helpers.setStatus('This browser could not encode that format — try PNG.', 'error'); return; }
    downloadBlob(blob, `${baseName(src.name)}-cutout.${ext}`, helpers);
    job?.done('Cutout ready.');
    helpers.notifyJobDone?.('✂️ Cutout ready', 'Your background-removed image is ready on this device.', startedAt);
    } catch (e) { job?.fail(e.message); helpers.setStatus(e.message, 'error'); }
  });
  return () => {
    if (src?.url) URL.revokeObjectURL(src.url);
    if (bgPhoto?.url) URL.revokeObjectURL(bgPhoto.url);
  };
}


/* ---------------- dispatcher ---------------- */

const MOUNTERS = {
  'image-compressor': mountCompressor,
  'exif-metadata-viewer-and-stripper': mountExif,
  'color-picker-contrast-checker-and-palette-generator': mountColour,
  'aspect-ratio-and-dpi-ppi-screen-calculator': mountAspect,
  'image-cropper-rotator-and-flipper': mountCropper,
  'image-watermark-and-text-overlay-tool': mountWatermark,
  'image-color-palette-extractor': mountPaletteExtractor,
  'svg-optimizer-and-png-jpg-exporter': mountSvg,
  'css-gradient-box-shadow-and-glassmorphism-generator': mountCssGen,
  'favicon-and-app-icon-pack-generator': mountFavicon,
  'placeholder-image-generator': mountPlaceholder,
  'base64-image-to-data-uri-converter': mountBase64Image,
  'image-filters-and-pixelate-blur-redactor': mountFilters,
  'css-border-radius-and-blob-shape-generator': mountBlob,
  'color-blindness-simulator': mountColourBlind,
  'manual-background-remover-and-cutout': mountBgRemover,
};

export function mountCatB(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-b-${mountSeq}`;
  root.dataset.toolId = id;
  const cleanup = mounter(root, h, uid);
  h.setStatus('Ready — runs entirely on this device. Nothing is uploaded.', 'ok');
  return typeof cleanup === 'function' ? cleanup : () => {};
}
