// LAZER TOOLS v1.73.0 — "Open with" / share-target engine.
//
// Pure, testable logic behind the PWA file handling: given a file (from
// desktop "Open with" via launchQueue (not Android), from the share sheet via the
// service worker, from the in-app "Open a file" button, or dropped on
// the page) or a shared link/text, work out what it is and which of the
// 211 tools can actually do something with it, then inject the file (or
// text) into the mounted tool so it is pre-loaded, not just opened.
//
// Everything stays in memory on this device. Nothing is uploaded, and
// the pending file is cleared after use or when the picker is closed.

/* ---------- relevant-tool mapping (registry numbers, verified) ---------- */

// Completeness audit (v1.30.0): every one of the 199 registry tools was
// checked for what it accepts. A tool appears in a picker if it can take
// that input — directly (file input / paste field), as a secondary input
// (cover image, logo, dub track, subtitle file), or as an any-file tool
// (66 hash, 159 magic bytes, 47 base64-encode a file, 37 bundle into a
// ZIP, 38 file-size maths). "Best matches" do the obvious job for the
// type; "More tools" can also use it. Pinned tools float to the top of
// their group in the picker, and the picker has its own search filter,
// so long lists stay usable. Tool 199 (manual background remover,
// v1.50.0) joined the image/GIF best lists this way.

const ANY_FILE = [66, 159, 47, 37, 38]; // hash, magic bytes, base64 file, zip bundle, size maths
const TEXT_MORE = [4, 5, 6, 7, 9, 10, 11, 12, 13, 15, 36, 39, 40, 45, 52, 57,
  62, 67, 73, 84, 89, 150, 163, 165, 172, 180, 189, 194, 195, 197];

export const KIND_TOOL_GROUPS = {
  image: {
    best: [16, 20, 199, 207, 17, 21, 22, 28, 30, 32, 27, 25, 151, 161, 99, 163], // 20 crop + 199 background remover + 207 grid splitter
    more: [101, 117, 138, ...ANY_FILE], // cover image / video logo / MP3 cover + any-file
  },
  svg: {
    best: [23, 16, 27, 25, 20, 28, 22, 30, 21, 32],
    more: [35, 1, 99, 163, ...ANY_FILE], // SVG is XML text too
  },
  gif: {
    best: [114, 16, 20, 199, 207, 28, 21, 27, 32, 22, 30, 99, 163],
    more: [17, 151, 161, ...ANY_FILE],
  },
  audio: {
    best: [127, 128, 129, 131, 132, 133, 134, 136, 137, 138, 101, 130, 135],
    more: [121, 126, ...ANY_FILE], // dub track for a video; extractor also takes audio
  },
  video: {
    best: [102, 103, 104, 126, 113, 115, 106, 107, 117, 118, 120, 121, 123, 125,
      105, 108, 109, 110, 111, 112, 116, 119, 122, 124],
    // Audio tools accept video files too (they work on the soundtrack).
    more: [127, 128, 129, 131, 132, 133, 134, 135, 136, 137, 130, ...ANY_FILE],
  },
  pdf: {
    best: [31],
    more: [32, 161, 151, ...ANY_FILE], // images-to-PDF + forensics + any-file (incl. size)
  },
  csv: {
    best: [33, 211, 41, 84],
    more: [5, 164, 188, 1, 3, 150, 89, 2, 100, ...ANY_FILE],
  },
  json: {
    best: [43, 44, 33, 34, 144, 188],
    more: [164, 195, 197, 64, 1, 3, 2, 100, ...ANY_FILE],
  },
  xml: {
    best: [35, 188],
    more: [36, 57, 164, 1, 3, 2, 100, ...ANY_FILE],
  },
  yaml: {
    best: [34, 189, 188],
    more: [164, 1, 3, 2, 100, ...ANY_FILE],
  },
  text: {
    best: [1, 208, 211, 200, 3, 14, 100, 188, 164, 2],
    more: [60, ...TEXT_MORE, ...ANY_FILE],
  },
  zip: {
    best: [37],
    more: [66, 159, 47, 38],
  },
  docx: {
    best: [205],
    more: [1, 3, 208, 211, 188, 164, ...ANY_FILE], // extracted text feeds text/TTS/table tools
  },
  xlsx: {
    best: [206],
    more: [33, 211, 84, 188, 164, ...ANY_FILE], // CSV output feeds table/data tools
  },
  ics: {
    best: [164, 188, 1, 3],
    more: [41, 2, 100, ...ANY_FILE], // 41 creates .ics — related, listed honestly as More
  },
  vcf: {
    best: [164, 188, 162, 1, 3],
    more: [42, 153, 2, 100, ...ANY_FILE], // 42 creates .vcf — related, listed as More
  },
  eml: {
    best: [160, 164, 188],
    more: [153, 155, 156, 1, 3, 2, 100, ...ANY_FILE],
  },
  subtitles: {
    best: [124, 1, 3, 164],
    more: [14, 2, 100, 188, ...ANY_FILE],
  },
  other: {
    best: [159, 66],
    more: [47, 37, 38, 195, 194],
  },
};

// Flat view kept for simple callers/tests.
export const KIND_TOOLS = Object.fromEntries(
  Object.entries(KIND_TOOL_GROUPS).map(([kind, g]) => [kind, [...g.best, ...g.more]]));

// Shared link: QR generator and link cleaner lead, then every other tool
// that takes a URL, domain, IP or email found in a link.
export const LINK_TOOL_GROUPS = {
  best: [198, 60, 71, 51, 193, 188, 58, 164],
  more: [155, 156, 153, 158, 157, 163, 47, 52, 62, 197, 10, 1, 3, 152, 162, 165, 100, 42],
};
// Shared plain text (no URL): identify/extract/clean/count/QR first, then
// every paste-accepting tool, including the identifier pivots (email,
// username, domain, IP, phone, coordinates, IBAN, JWT, hash, cron…).
export const TEXT_SHARE_GROUPS = {
  best: [188, 208, 164, 1, 211, 200, 3, 60, 14, 100],
  more: [...TEXT_MORE, 153, 154, 155, 156, 162, 152, 190, 46, 145, 74, 50, 48,
    141, 142, 49, 196, 2, 42, 143],
};
export const LINK_TOOLS = [...LINK_TOOL_GROUPS.best, ...LINK_TOOL_GROUPS.more];
export const TEXT_SHARE_TOOLS = [...TEXT_SHARE_GROUPS.best, ...TEXT_SHARE_GROUPS.more];

export const KIND_LABELS = {
  image: 'image', svg: 'SVG image', gif: 'GIF image', audio: 'audio file',
  video: 'video', pdf: 'PDF', csv: 'CSV table', json: 'JSON data',
  xml: 'XML data', yaml: 'YAML data', text: 'text file', zip: 'ZIP archive',
  ics: 'calendar (.ics) file', vcf: 'contact (.vcf) file',
  eml: 'email (.eml) file', subtitles: 'subtitles file', docx: 'Word (.docx) document',
  xlsx: 'Excel (.xlsx) workbook', other: 'file',
};

// Kinds whose contents are readable text: the picker can also offer to
// paste the contents straight into text tools.
export const TEXT_KINDS = new Set(['csv', 'json', 'xml', 'yaml', 'text', 'ics', 'vcf', 'eml', 'subtitles', 'svg']);

/* ---------- file-type detection: extension + MIME + magic bytes ---------- */

const EXT_KIND = {
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', bmp: 'image',
  avif: 'image', ico: 'image', heic: 'image', heif: 'image', tif: 'image', tiff: 'image',
  svg: 'svg', gif: 'gif',
  mp3: 'audio', wav: 'audio', wave: 'audio', ogg: 'audio', oga: 'audio',
  m4a: 'audio', flac: 'audio', aac: 'audio', opus: 'audio', aiff: 'audio', aif: 'audio',
  mp4: 'video', m4v: 'video', webm: 'video', mov: 'video', mkv: 'video',
  avi: 'video', mpg: 'video', mpeg: 'video', '3gp': 'video',
  pdf: 'pdf', csv: 'csv', tsv: 'csv', json: 'json', xml: 'xml',
  yaml: 'yaml', yml: 'yaml', toml: 'text', txt: 'text', md: 'text',
  markdown: 'text', log: 'text', zip: 'zip', ics: 'ics', vcf: 'vcf',
  eml: 'eml', srt: 'subtitles', vtt: 'subtitles', docx: 'docx', xlsx: 'xlsx',
};

export function extensionOf(name) {
  const m = String(name || '').toLowerCase().match(/\.([a-z0-9]{1,10})$/);
  return m ? m[1] : '';
}

function kindFromMime(type) {
  const mime = String(type || '').toLowerCase().split(';')[0].trim();
  if (!mime) return null;
  if (mime === 'image/svg+xml') return 'svg';
  if (mime === 'image/gif') return 'gif';
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('video/')) return 'video';
  if (mime === 'application/pdf') return 'pdf';
  if (mime === 'text/csv') return 'csv';
  if (mime === 'application/json' || mime.endsWith('+json')) return 'json';
  if (mime === 'application/xml' || mime === 'text/xml' || mime.endsWith('+xml')) return 'xml';
  if (mime.includes('yaml')) return 'yaml';
  if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
  if (mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') return 'xlsx';
  if (mime === 'application/zip' || mime === 'application/x-zip-compressed') return 'zip';
  if (mime === 'text/calendar') return 'ics';
  if (mime === 'text/vcard' || mime === 'text/x-vcard') return 'vcf';
  if (mime === 'message/rfc822') return 'eml';
  if (mime === 'text/vtt' || mime.includes('subrip')) return 'subtitles';
  if (mime.startsWith('text/')) return 'text';
  return null;
}

// Magic-byte sniffing for the common containers (same idea as tool 159):
// catches files whose name/MIME lie or are missing entirely.
export function kindFromMagic(bytes) {
  if (!bytes || bytes.length < 4) return null;
  const b = bytes;
  const ascii = (from, len) => String.fromCharCode(...b.slice(from, from + len));
  if (b[0] === 0x89 && ascii(1, 3) === 'PNG') return 'image';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image'; // JPEG
  if (ascii(0, 4) === 'GIF8') return 'gif';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') return 'audio';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'AVI ') return 'video';
  if (b[0] === 0x42 && b[1] === 0x4d) return 'image'; // BMP "BM"
  if (ascii(0, 4) === '%PDF') return 'pdf';
  if (b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05 || b[2] === 0x07)) return 'zip';
  if (ascii(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio'; // MP3
  if (ascii(0, 4) === 'fLaC') return 'audio';
  if (ascii(0, 4) === 'OggS') return 'audio'; // OGG (audio in practice here)
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video'; // WebM/MKV
  if (ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4);
    if (/^M4A|^M4B|^mp4a/i.test(brand)) return 'audio';
    if (/avif|avis/i.test(brand)) return 'image';
    return 'video'; // mp4 / mov / m4v / 3gp brands
  }
  return null;
}

// Synchronous detection from name + MIME (+ magic bytes when supplied).
// Extension wins for the text family (a .csv served as text/plain is
// still a CSV); magic bytes win over a missing/generic name+MIME.
export function detectKind({ name = '', type = '', bytes = null } = {}) {
  const ext = extensionOf(name);
  const byExt = EXT_KIND[ext] || null;
  const byMime = kindFromMime(type);
  const byMagic = kindFromMagic(bytes);
  if (byExt && TEXT_KINDS.has(byExt)) return byExt;
  if (byMagic && (!byExt || byExt === 'other')) return byMagic;
  if (byExt) return byExt;
  if (byMime) return byMime;
  if (byMagic) return byMagic;
  return 'other';
}

// Async: sniff the first bytes of a real File/Blob, then detect.
export async function detectFileKind(file) {
  let bytes = null;
  try {
    if (file && typeof file.slice === 'function') {
      const buf = await file.slice(0, 16).arrayBuffer();
      bytes = new Uint8Array(buf);
    }
  } catch { bytes = null; }
  return detectKind({ name: file?.name || '', type: file?.type || '', bytes });
}

export function toolsForKind(kind) {
  return [...(KIND_TOOLS[kind] || KIND_TOOLS.other)];
}

// Union of relevant tools for several files (mixed selection), keeping
// first-seen order so the most relevant tools stay on top.
export function toolsForFiles(entries) {
  const seen = new Set();
  const out = [];
  for (const entry of entries || []) {
    for (const n of toolsForKind(entry.kind)) {
      if (!seen.has(n)) { seen.add(n); out.push(n); }
    }
  }
  return out.length ? out : toolsForKind('other');
}

/* ---------- shared link / text ---------- */

const URL_RE = /https?:\/\/[^\s<>"')\]]+/i;

export function parseShareParams(search) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const title = (params.get('title') || '').slice(0, 500);
  const text = (params.get('text') || '').slice(0, 8000);
  const url = (params.get('url') || '').slice(0, 4000);
  const inText = text.match(URL_RE)?.[0] || '';
  const link = /^https?:\/\//i.test(url) ? url : inText;
  const combined = [title, text, url].filter(Boolean).join('\n').trim();
  return {
    title, text, url, link,
    isLink: Boolean(link),
    // What gets pre-filled into the chosen tool: the bare link for link
    // tools, otherwise everything that was shared.
    payload: link || combined,
    combined,
    hasShare: params.has('share') || Boolean(title || text || url),
  };
}

export function toolsForShare(share) {
  return [...(share?.isLink ? LINK_TOOLS : TEXT_SHARE_TOOLS)];
}

export function groupsForShare(share) {
  const g = share?.isLink ? LINK_TOOL_GROUPS : TEXT_SHARE_GROUPS;
  return { best: [...g.best], more: [...g.more] };
}

// Grouped union for several files: a tool that is a best match for any
// of the files stays in Best matches and never repeats in More tools.
export function groupsForFiles(entries) {
  const best = [];
  const more = [];
  const seen = new Set();
  const kinds = (entries || []).map((e) => e.kind);
  for (const kind of kinds) {
    for (const n of (KIND_TOOL_GROUPS[kind] || KIND_TOOL_GROUPS.other).best) {
      if (!seen.has(n)) { seen.add(n); best.push(n); }
    }
  }
  for (const kind of kinds) {
    for (const n of (KIND_TOOL_GROUPS[kind] || KIND_TOOL_GROUPS.other).more) {
      if (!seen.has(n)) { seen.add(n); more.push(n); }
    }
  }
  if (!best.length && !more.length) return groupsForFiles([{ kind: 'other' }]);
  return { best, more };
}

/* ---------- sizes ---------- */

export function formatSize(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// Honest heads-up for very large files: browsers hold them in memory.
export function sizeWarning(totalBytes) {
  const mb = (Number(totalBytes) || 0) / (1024 * 1024);
  if (mb > 256) return 'That is a very large file — some tools cap out below this size and the browser may run low on memory. Hash and magic-bytes handle the biggest files.';
  if (mb > 50) return 'Large file — processing happens in memory on this device and may take a while or run low on memory on phones.';
  return '';
}


/* ---------- full file access (v1.50.0) ----------
 * Android chooses the photo picker when accept is image-only (or a
 * narrow media list). The main "Open a file…" input therefore uses
 * the all-files wildcard, so the full Files app shows every type.
 * Tool inputs keep a helpful type filter, broadened with extensions
 * Android sometimes hides (HEIC/TIFF/MKV/FLAC), plus a per-input
 * "Show all files" toggle that swaps accept to the all-files
 * wildcard before the picker opens. */

export const ALL_FILES_ACCEPT = '*/*';

const ACCEPT_EXTENSIONS = {
  'image/*': ['.heic', '.heif', '.avif', '.svg', '.bmp', '.tif', '.tiff', '.ico'],
  'audio/*': ['.mp3', '.wav', '.ogg', '.oga', '.m4a', '.flac', '.aac', '.opus', '.aif', '.aiff'],
  'video/*': ['.mkv', '.avi', '.mov', '.webm', '.mp4', '.m4v', '.mpg', '.mpeg', '.3gp'],
  'text/*': ['.txt', '.md', '.csv', '.json', '.xml', '.yaml', '.yml', '.log'],
};

// Broaden an accept list with extensions for its wildcards. Empty or
// The all-files wildcard already means "all files" and is normalised to */*.
export function broadenAccept(accept) {
  const list = String(accept || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (!list.length || list.includes(ALL_FILES_ACCEPT)) return ALL_FILES_ACCEPT;
  const out = [...list];
  for (const rule of list) {
    for (const ext of ACCEPT_EXTENSIONS[rule] || []) {
      if (!out.includes(ext)) out.push(ext);
    }
  }
  return out.join(',');
}

export function isAllFilesAccept(accept) {
  return broadenAccept(accept) === ALL_FILES_ACCEPT;
}

// Apply / remove the "Show all files" state on one file input. The
// tool's own (broadened) accept is remembered so unticking restores
// the helpful filter. Works with real inputs and test fakes.
export function applyShowAllFiles(input, showAll) {
  if (!input) return null;
  if (input.dataset && input.dataset.originalAccept === undefined) {
    input.dataset.originalAccept = input.getAttribute?.('accept') ?? input.accept ?? '';
  }
  const original = input.dataset?.originalAccept ?? input.getAttribute?.('accept') ?? input.accept ?? '';
  const next = showAll ? ALL_FILES_ACCEPT : broadenAccept(original);
  if (typeof input.setAttribute === 'function') input.setAttribute('accept', next);
  input.accept = next;
  if (input.dataset) input.dataset.showAllFiles = String(Boolean(showAll));
  return next;
}

// File System Access API (desktop Chrome/Edge): a real system picker
// with every file type. Returns File[], [] when the user cancels, or
// null when unsupported/failed so the caller falls back to <input>.
export function supportsFileSystemAccess(win) {
  return typeof win?.showOpenFilePicker === 'function';
}

export async function pickFilesWithFileSystemAccess(win, { multiple = true } = {}) {
  if (!supportsFileSystemAccess(win)) return null;
  try {
    // No `types` filter and the all-files option left enabled: the
    // picker shows the full filesystem, not a media-only view.
    const handles = await win.showOpenFilePicker({ multiple, excludeAcceptAllOption: false });
    const files = [];
    for (const handle of handles || []) {
      try { files.push(await handle.getFile()); } catch { /* skip unreadable handle */ }
    }
    return files;
  } catch (err) {
    if (err?.name === 'AbortError') return []; // user cancelled: no fallback pop-up
    return null;
  }
}

/* ---------- injection into a mounted tool ---------- */

// Does an <input accept="…"> accept this file? (extension, exact MIME,
// or type/* wildcard; empty accept accepts everything.)
export function acceptMatches(accept, file) {
  const list = String(accept || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return true;
  const name = String(file?.name || '').toLowerCase();
  const type = String(file?.type || '').toLowerCase();
  return list.some((rule) => {
    if (rule === '*/*') return true;
    if (rule.startsWith('.')) return name.endsWith(rule);
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

function fire(el, type, EventCtor) {
  try { el.dispatchEvent(new EventCtor(type, { bubbles: true })); } catch { /* tool listener errors must not break the shell */ }
}

// Put files into the mounted tool's best-matching file input and fire
// the same input/change events a manual pick would. Returns
// { mode: 'file', count } or null when the tool has no file input.
export function injectFiles(root, files, { DataTransferCtor, EventCtor } = {}) {
  if (!root || !files?.length) return null;
  const inputs = [...root.querySelectorAll('input[type="file"]')].filter((el) => !el.disabled);
  if (!inputs.length) return null;
  // Best match first: an input whose accept matches the file beats a
  // generic one (e.g. video+audio tools); DOM order breaks ties so the
  // main input wins over an optional logo/second-track input.
  const scored = inputs.map((el, i) => ({
    el, i,
    match: acceptMatches(el.getAttribute?.('accept') ?? el.accept, files[0]) ? 1 : 0,
    specific: String(el.getAttribute?.('accept') ?? el.accept ?? '').trim() ? 1 : 0,
  })).sort((a, b) => (b.match - a.match) || (b.specific - a.specific) || (a.i - b.i));
  const input = scored[0].el;
  const chosen = input.multiple ? files : files.slice(0, 1);
  let assigned = false;
  const DT = DataTransferCtor || (typeof DataTransfer !== 'undefined' ? DataTransfer : null);
  if (DT) {
    try {
      const dt = new DT();
      for (const file of chosen) dt.items.add(file);
      input.files = dt.files;
      assigned = input.files?.length === chosen.length;
    } catch { assigned = false; }
  }
  if (!assigned) {
    // Fallback (older engines / test shims): define the files list.
    try {
      Object.defineProperty(input, 'files', { value: chosen, configurable: true });
      assigned = true;
    } catch { assigned = false; }
  }
  if (!assigned) return null;
  const Ev = EventCtor || (typeof Event !== 'undefined' ? Event : null);
  if (Ev) { fire(input, 'input', Ev); fire(input, 'change', Ev); }
  return { mode: 'file', count: chosen.length, input };
}

// Pre-fill a text/link tool: prefer a textarea, then a url/text/search
// input that looks like it wants a link or pasted text. Never touches
// readonly/output fields, passwords, numbers, or checkboxes.
export function injectText(root, text, { EventCtor } = {}) {
  if (!root || !text) return null;
  const fields = [...root.querySelectorAll('textarea, input')].filter((el) => {
    if (el.disabled || el.readOnly) return false;
    if (el.hasAttribute?.('data-output')) return false;
    const type = String(el.getAttribute?.('type') || el.type || (el.tagName === 'TEXTAREA' ? 'textarea' : 'text')).toLowerCase();
    return ['textarea', 'text', 'url', 'search', 'email', ''].includes(type);
  });
  if (!fields.length) return null;
  const score = (el, i) => {
    const hint = `${el.getAttribute?.('placeholder') || ''} ${el.getAttribute?.('aria-label') || ''} ${el.id || ''} ${el.name || ''}`.toLowerCase();
    let s = -i / 100; // DOM order breaks ties
    if (el.tagName === 'TEXTAREA') s += 3;
    if (/url|link|http|paste|text|input|content|payload|header/.test(hint)) s += 2;
    if (/password|secret|key|token|name|title|label|filename|output/.test(hint)) s -= 4;
    return s;
  };
  const field = fields.map((el, i) => ({ el, s: score(el, i) })).sort((a, b) => b.s - a.s)[0].el;
  field.value = text;
  const Ev = EventCtor || (typeof Event !== 'undefined' ? Event : null);
  if (Ev) { fire(field, 'input', Ev); fire(field, 'change', Ev); }
  return { mode: 'text', field };
}

/* ---------- launchQueue ("Open with": desktop Chrome/Edge/ChromeOS) ---------- */

// Register the File Handling API consumer. Handles arrive as
// FileSystemFileHandle[]; each is read with getFile(). Returns true
// when the API exists (installed desktop PWA; Android uses share_target).
export function installLaunchQueue(win, onFiles) {
  const queue = win?.launchQueue;
  if (!queue || typeof queue.setConsumer !== 'function') return false;
  queue.setConsumer(async (params) => {
    const handles = params?.files || [];
    if (!handles.length) return;
    const files = [];
    for (const handle of handles) {
      try {
        const file = typeof handle.getFile === 'function' ? await handle.getFile() : handle;
        if (file) files.push(file);
      } catch { /* a handle that vanished must not break the rest */ }
    }
    if (files.length) onFiles(files, params?.targetURL || '');
  });
  return true;
}
