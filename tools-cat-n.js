// Category N tools (200-211) Create, Play & Extract for vorhand.co.uk.
// Vanilla ES module, no dependencies, everything computed locally in the
// browser: nothing is uploaded, fetched or tracked. localStorage is used
// only for emoji recents and reaction-time best scores on this device.
//
// Licence note: all code and data here are clean-room originals written
// for this site. The banner font is an original 3x5 block font drawn for
// this tool (no FIGlet font files). The emoji dataset is a curated list
// of Unicode code points with original short names/keywords written here
// (no CLDR data copied). DOCX/XLSX parsing is a basic clean-room
// ZIP+XML reader, not mammoth/SheetJS.

export const CAT_N_IDS = [
  'ascii-banner-generator',
  'emoji-and-symbol-picker',
  'drawing-board-whiteboard',
  'reaction-time-test',
  'og-social-share-image-generator',
  'docx-text-extractor',
  'xlsx-to-csv-extractor',
  'image-grid-splitter',
  'text-to-speech-reader',
  'username-and-name-generator',
  'unit-price-comparison-calculator',
  'markdown-table-builder',
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const escapeHtmlN = esc;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ================= 200. ASCII banner generator ================= */

// Original 3-wide x 5-tall block font. '#' = filled cell.
export const BANNER_FONT = {
  A: [' # ', '# #', '###', '# #', '# #'], B: ['## ', '# #', '## ', '# #', '## '],
  C: [' ##', '#  ', '#  ', '#  ', ' ##'], D: ['## ', '# #', '# #', '# #', '## '],
  E: ['###', '#  ', '## ', '#  ', '###'], F: ['###', '#  ', '## ', '#  ', '#  '],
  G: [' ##', '#  ', '# #', '# #', ' ##'], H: ['# #', '# #', '###', '# #', '# #'],
  I: ['###', ' # ', ' # ', ' # ', '###'], J: ['  #', '  #', '  #', '# #', ' # '],
  K: ['# #', '# #', '## ', '# #', '# #'], L: ['#  ', '#  ', '#  ', '#  ', '###'],
  M: ['# #', '###', '###', '# #', '# #'], N: ['# #', '## #'.slice(0, 3), '# #', '# #', '# #'],
  O: [' # ', '# #', '# #', '# #', ' # '], P: ['## ', '# #', '## ', '#  ', '#  '],
  Q: [' # ', '# #', '# #', '## ', ' ##'], R: ['## ', '# #', '## ', '# #', '# #'],
  S: [' ##', '#  ', ' # ', '  #', '## '], T: ['###', ' # ', ' # ', ' # ', ' # '],
  U: ['# #', '# #', '# #', '# #', ' # '], V: ['# #', '# #', '# #', '# #', ' # '],
  W: ['# #', '# #', '###', '###', '# #'], X: ['# #', '# #', ' # ', '# #', '# #'],
  Y: ['# #', '# #', ' # ', ' # ', ' # '], Z: ['###', '  #', ' # ', '#  ', '###'],
  0: ['###', '# #', '# #', '# #', '###'], 1: [' # ', '## ', ' # ', ' # ', '###'],
  2: ['## ', '  #', ' # ', '#  ', '###'], 3: ['## ', '  #', ' # ', '  #', '## '],
  4: ['# #', '# #', '###', '  #', '  #'], 5: ['###', '#  ', '## ', '  #', '## '],
  6: [' ##', '#  ', '## ', '# #', ' # '], 7: ['###', '  #', ' # ', ' # ', ' # '],
  8: [' # ', '# #', ' # ', '# #', ' # '], 9: [' # ', '# #', ' ##', '  #', '## '],
  ' ': ['   ', '   ', '   ', '   ', '   '], '!': [' # ', ' # ', ' # ', '   ', ' # '],
  '?': ['## ', '  #', ' # ', '   ', ' # '], '.': ['   ', '   ', '   ', '   ', ' # '],
  ',': ['   ', '   ', '   ', ' # ', '#  '], '-': ['   ', '   ', '###', '   ', '   '],
  '_': ['   ', '   ', '   ', '   ', '###'], '+': ['   ', ' # ', '###', ' # ', '   '],
  '=': ['   ', '###', '   ', '###', '   '], ':': ['   ', ' # ', '   ', ' # ', '   '],
  '/': ['  #', '  #', ' # ', '#  ', '#  '], '\\': ['#  ', '#  ', ' # ', '  #', '  #'],
  '(': ['  #', ' # ', ' # ', ' # ', '  #'], ')': ['#  ', ' # ', ' # ', ' # ', '#  '],
  "'": [' # ', ' # ', '   ', '   ', '   '], '"': ['# #', '# #', '   ', '   ', '   '],
  '*': ['# #', ' # ', '# #', '   ', '   '], '#': ['# #', '###', '# #', '###', '# #'],
  '@': [' # ', '# #', '# #', '#  ', ' ##'], '&': [' # ', '# #', ' # ', '# #', ' ##'],
  '%': ['# #', '  #', ' # ', '#  ', '# #'], '<': ['  #', ' # ', '#  ', ' # ', '  #'],
  '>': ['#  ', ' # ', '  #', ' # ', '#  '], '[': [' ##', ' # ', ' # ', ' # ', ' ##'],
  ']': ['## ', ' # ', ' # ', ' # ', '## '], '$': [' ##', '## ', ' # ', ' ##', '## '],
  '£': [' ##', ' # ', '###', ' # ', '###'],
};
export const BANNER_STYLES = {
  blocks: { fill: '██', empty: '  ' },
  hash: { fill: '#', empty: ' ' },
  stars: { fill: '*', empty: ' ' },
  dots: { fill: '●', empty: '○' },
  slashes: { fill: '///', empty: '   ' },
};

export function renderBanner(text, { style = 'blocks', width = 0 } = {}) {
  const st = BANNER_STYLES[style] || BANNER_STYLES.blocks;
  const clean = String(text || '').toUpperCase().replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!clean) return { banner: '', unsupported: [], lines: 0, columns: 0 };
  const unsupported = [...new Set([...clean].filter((c) => !BANNER_FONT[c]))];
  const chars = [...clean].filter((c) => BANNER_FONT[c]);
  if (!chars.length) return { banner: '', unsupported, lines: 0, columns: 0 };
  // Word-wrap by character count so banners fit a chosen column width.
  const perLine = width > 0
    ? Math.max(1, Math.floor((width + st.empty.length) / (3 * st.fill.length + st.empty.length)))
    : chars.length;
  const rows = [];
  for (let start = 0; start < chars.length; start += perLine) {
    const slice = chars.slice(start, start + perLine);
    for (let r = 0; r < 5; r++) {
      rows.push(slice.map((c) => [...BANNER_FONT[c][r]]
        .map((cell) => (cell === '#' ? st.fill : st.empty)).join(''))
        .join(st.empty).replace(/\s+$/, ''));
    }
    if (start + perLine < chars.length) rows.push('');
  }
  return {
    banner: rows.join('\n'), unsupported,
    lines: rows.length, columns: Math.max(...rows.map((r) => [...r].length)),
  };
}

/* ================= 201. Emoji & symbol picker ================= */

// Curated dataset: [emoji, name, keywords, group]. Names/keywords are
// original short descriptions written for this site.
const EMOJI_RAW = [
  // Smileys
  ['😀', 'grinning face', 'happy smile grin', 'Smileys'], ['😁', 'beaming face', 'happy grin teeth', 'Smileys'],
  ['😂', 'face with tears of joy', 'laugh cry funny lol', 'Smileys'], ['🤣', 'rolling on floor laughing', 'rofl laugh funny', 'Smileys'],
  ['😊', 'smiling face', 'happy blush warm', 'Smileys'], ['😍', 'heart eyes', 'love adore crush', 'Smileys'],
  ['😘', 'blowing a kiss', 'kiss love', 'Smileys'], ['😎', 'sunglasses face', 'cool shades', 'Smileys'],
  ['🤔', 'thinking face', 'hmm think wonder', 'Smileys'], ['🤨', 'raised eyebrow', 'suspicious sceptical', 'Smileys'],
  ['😐', 'neutral face', 'meh blank', 'Smileys'], ['🙄', 'eye roll', 'whatever annoyed', 'Smileys'],
  ['😴', 'sleepy face', 'tired sleep zzz', 'Smileys'], ['🤯', 'exploding head', 'mind blown shocked', 'Smileys'],
  ['🥳', 'partying face', 'party birthday celebrate', 'Smileys'], ['😭', 'loudly crying', 'sad tears sob', 'Smileys'],
  ['😡', 'angry face', 'mad rage red', 'Smileys'], ['🥺', 'pleading face', 'puppy eyes please', 'Smileys'],
  ['🤝', 'handshake', 'deal agree shake', 'People'], ['👍', 'thumbs up', 'yes good approve like', 'People'],
  ['👎', 'thumbs down', 'no bad dislike', 'People'], ['👏', 'clapping hands', 'applause bravo', 'People'],
  ['🙏', 'folded hands', 'please thank pray', 'People'], ['💪', 'flexed arm', 'strong muscle gym', 'People'],
  ['👋', 'waving hand', 'hello hi bye wave', 'People'], ['✌️', 'victory hand', 'peace two v', 'People'],
  ['🤞', 'crossed fingers', 'luck hope', 'People'], ['👀', 'eyes', 'look watch see', 'People'],
  ['🧠', 'brain', 'mind smart think', 'People'], ['👤', 'person silhouette', 'user profile account', 'People'],
  ['❤️', 'red heart', 'love heart', 'Hearts'], ['🧡', 'orange heart', 'love orange', 'Hearts'],
  ['💛', 'yellow heart', 'love yellow', 'Hearts'], ['💚', 'green heart', 'love green', 'Hearts'],
  ['💙', 'blue heart', 'love blue', 'Hearts'], ['💜', 'purple heart', 'love purple', 'Hearts'],
  ['🖤', 'black heart', 'love black dark', 'Hearts'], ['💔', 'broken heart', 'sad breakup', 'Hearts'],
  ['💯', 'hundred points', 'perfect score 100', 'Symbols'], ['🔥', 'fire', 'hot flame lit', 'Nature'],
  ['⭐', 'star', 'favourite rating', 'Nature'], ['✨', 'sparkles', 'magic shine new', 'Nature'],
  ['🌙', 'crescent moon', 'night moon sleep', 'Nature'], ['☀️', 'sun', 'sunny day weather', 'Nature'],
  ['🌧️', 'rain cloud', 'rain weather wet', 'Nature'], ['❄️', 'snowflake', 'snow cold winter', 'Nature'],
  ['🌈', 'rainbow', 'colour pride weather', 'Nature'], ['🌊', 'wave', 'sea ocean water', 'Nature'],
  ['🌳', 'tree', 'nature park green', 'Nature'], ['🌸', 'cherry blossom', 'flower spring pink', 'Nature'],
  ['🐶', 'dog face', 'dog puppy pet', 'Animals'], ['🐱', 'cat face', 'cat kitten pet', 'Animals'],
  ['🦁', 'lion', 'lion king animal', 'Animals'], ['🐸', 'frog', 'frog green animal', 'Animals'],
  ['🦋', 'butterfly', 'butterfly insect', 'Animals'], ['🐢', 'turtle', 'turtle slow animal', 'Animals'],
  ['🍕', 'pizza', 'pizza food cheese', 'Food'], ['🍔', 'burger', 'burger food fast', 'Food'],
  ['🍟', 'chips', 'fries chips food', 'Food'], ['🌮', 'taco', 'taco mexican food', 'Food'],
  ['🍣', 'sushi', 'sushi japanese food', 'Food'], ['🍰', 'cake slice', 'cake birthday sweet', 'Food'],
  ['☕', 'coffee', 'coffee tea hot drink', 'Food'], ['🍺', 'beer mug', 'beer drink pub', 'Food'],
  ['🍎', 'red apple', 'apple fruit', 'Food'], ['🍌', 'banana', 'banana fruit', 'Food'],
  ['⚽', 'football', 'football soccer sport ball', 'Sport'], ['🏀', 'basketball', 'basketball sport ball', 'Sport'],
  ['🎾', 'tennis', 'tennis sport ball', 'Sport'], ['🏆', 'trophy', 'win champion prize', 'Sport'],
  ['🥇', 'gold medal', 'first gold winner', 'Sport'], ['🚴', 'cyclist', 'bike cycling ride', 'Sport'],
  ['🏋️', 'weight lifter', 'gym weights lift', 'Sport'], ['🎮', 'game controller', 'gaming games play', 'Fun'],
  ['🎲', 'dice', 'dice random game', 'Fun'], ['🎸', 'guitar', 'guitar music rock', 'Fun'],
  ['🎧', 'headphones', 'music listen audio', 'Fun'], ['🎬', 'clapper board', 'film movie video', 'Fun'],
  ['📷', 'camera', 'photo picture camera', 'Tech'], ['📱', 'mobile phone', 'phone mobile smartphone', 'Tech'],
  ['💻', 'laptop', 'computer laptop code', 'Tech'], ['⌨️', 'keyboard', 'keyboard typing keys', 'Tech'],
  ['🖱️', 'computer mouse', 'mouse click cursor', 'Tech'], ['🔋', 'battery', 'battery power charge', 'Tech'],
  ['📶', 'signal bars', 'signal network reception', 'Tech'], ['🛰️', 'satellite', 'satellite space gps', 'Tech'],
  ['🚗', 'car', 'car drive vehicle', 'Travel'], ['✈️', 'aeroplane', 'plane flight travel', 'Travel'],
  ['🚀', 'rocket', 'rocket space launch', 'Travel'], ['🚲', 'bicycle', 'bike cycle ride', 'Travel'],
  ['🏠', 'house', 'home house building', 'Places'], ['🕯️', 'candle', 'candle shabbat light', 'Places'],
  ['📖', 'open book', 'book read siddur learn', 'Objects'], ['✏️', 'pencil', 'pencil write draw', 'Objects'],
  ['✂️', 'scissors', 'scissors cut', 'Objects'], ['🔑', 'key', 'key lock password', 'Objects'],
  ['🔒', 'locked', 'lock secure private', 'Objects'], ['💡', 'light bulb', 'idea light bright', 'Objects'],
  ['🧲', 'magnet', 'magnet attract', 'Objects'], ['⏰', 'alarm clock', 'alarm time wake', 'Objects'],
  ['📅', 'calendar', 'calendar date schedule', 'Objects'], ['📌', 'pushpin', 'pin note mark', 'Objects'],
  ['✅', 'check mark button', 'yes done correct tick', 'Symbols'], ['❌', 'cross mark', 'no wrong cancel x', 'Symbols'],
  ['⚠️', 'warning', 'warning caution alert', 'Symbols'], ['❓', 'question mark', 'question help what', 'Symbols'],
  ['❗', 'exclamation mark', 'important attention', 'Symbols'], ['➡️', 'right arrow', 'arrow right next', 'Symbols'],
  ['⬅️', 'left arrow', 'arrow left back', 'Symbols'], ['⬆️', 'up arrow', 'arrow up', 'Symbols'],
  ['⬇️', 'down arrow', 'arrow down', 'Symbols'], ['♻️', 'recycling symbol', 'recycle green reuse', 'Symbols'],
  ['©️', 'copyright', 'copyright c', 'Symbols'], ['®️', 'registered', 'registered trademark', 'Symbols'],
  ['™️', 'trade mark', 'trademark tm', 'Symbols'], ['£', 'pound sign', 'pound money gbp', 'Symbols'],
  ['€', 'euro sign', 'euro money eur', 'Symbols'], ['$', 'dollar sign', 'dollar money usd', 'Symbols'],
  ['¥', 'yen sign', 'yen money jpy', 'Symbols'], ['°', 'degree sign', 'degree temperature angle', 'Symbols'],
  ['±', 'plus minus', 'plus minus maths', 'Symbols'], ['×', 'multiplication sign', 'times multiply maths', 'Symbols'],
  ['÷', 'division sign', 'divide maths', 'Symbols'], ['≈', 'approximately equal', 'approx about maths', 'Symbols'],
  ['≠', 'not equal', 'not equal maths', 'Symbols'], ['≤', 'less than or equal', 'less equal maths', 'Symbols'],
  ['≥', 'greater than or equal', 'greater equal maths', 'Symbols'], ['∞', 'infinity', 'infinity forever maths', 'Symbols'],
  ['π', 'pi', 'pi maths circle', 'Symbols'], ['√', 'square root', 'root maths', 'Symbols'],
  ['✡️', 'star of david', 'jewish star magen david', 'Symbols'], ['🕎', 'menorah', 'menorah chanukah jewish', 'Symbols'],
  ['☮️', 'peace symbol', 'peace symbol', 'Symbols'], ['☯️', 'yin yang', 'yin yang balance', 'Symbols'],
  ['🎉', 'party popper', 'party celebrate confetti', 'Fun'], ['🎂', 'birthday cake', 'birthday cake candles', 'Fun'],
  ['🎁', 'wrapped gift', 'gift present birthday', 'Fun'], ['🎈', 'balloon', 'balloon party', 'Fun'],
  ['💰', 'money bag', 'money cash rich', 'Money'], ['💳', 'credit card', 'card payment bank', 'Money'],
  ['📈', 'chart increasing', 'growth up stocks chart', 'Money'], ['📉', 'chart decreasing', 'down loss stocks chart', 'Money'],
];
export const EMOJIS = EMOJI_RAW.map(([char, name, keywords, group]) => ({ char, name, keywords, group }));
export const EMOJI_GROUPS = [...new Set(EMOJIS.map((e) => e.group))];
// Bases that accept a Fitzpatrick skin-tone modifier in this dataset.
const SKIN_TONE_BASES = new Set(['👍', '👎', '👏', '🙏', '💪', '👋', '✌️', '🤞', '🤝', '🏋️', '🚴']);
export const SKIN_TONES = ['', '\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}'];

export function applySkinTone(char, toneIndex) {
  const tone = SKIN_TONES[clamp(Math.round(Number(toneIndex) || 0), 0, 5)];
  if (!tone || !SKIN_TONE_BASES.has(char)) return char;
  // Insert the modifier after the base code point, dropping any VS16.
  const base = [...char].filter((c) => c !== '\uFE0F').join('');
  return base + tone;
}
export function searchEmojis(query, group = 'all') {
  const q = String(query || '').trim().toLowerCase();
  return EMOJIS.filter((e) => (group === 'all' || e.group === group)
    && (!q || e.name.includes(q) || e.keywords.split(' ').some((k) => k.startsWith(q))
      || e.char === q));
}
export function emojiCodePoints(char) {
  return [...String(char)].map((c) => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' ');
}

/* ================= 202. Drawing board model ================= */

export function createDrawing() {
  return { shapes: [], undone: [] };
}
export function addShape(drawing, shape) {
  if (!shape || !shape.type) throw new Error('A shape needs a type.');
  drawing.shapes.push(shape);
  drawing.undone.length = 0;
  return drawing.shapes.length;
}
export function undoShape(drawing) {
  const shape = drawing.shapes.pop();
  if (shape) drawing.undone.push(shape);
  return shape || null;
}
export function redoShape(drawing) {
  const shape = drawing.undone.pop();
  if (shape) drawing.shapes.push(shape);
  return shape || null;
}
export function clearDrawing(drawing) {
  drawing.undone.push(...drawing.shapes.splice(0).reverse());
  return drawing.shapes.length;
}

/* ================= 203. Reaction time ================= */

export function reactionStats(times) {
  const clean = (times || []).map(Number).filter((t) => Number.isFinite(t) && t > 0);
  if (!clean.length) return { count: 0, best: null, average: null, median: null, last: null };
  const sorted = [...clean].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return {
    count: clean.length,
    best: Math.round(sorted[0]),
    average: Math.round(clean.reduce((s, t) => s + t, 0) / clean.length),
    median: Math.round(sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2),
    last: Math.round(clean[clean.length - 1]),
  };
}
export function reactionVerdict(ms) {
  const t = Number(ms);
  if (!Number.isFinite(t) || t <= 0) return 'Tap Start, wait for green, then tap as fast as you can.';
  if (t < 180) return 'Lightning — pro-gamer territory.';
  if (t < 230) return 'Very fast — quicker than most people.';
  if (t < 300) return 'Solid — around the typical human average.';
  if (t < 400) return 'A bit sleepy — try again, eyes on the box.';
  return 'Were you making tea? One more go.';
}

/* ================= 204. OG / social share image ================= */

export const OG_TEMPLATES = {
  midnight: { bg: '#050a07', fg: '#e8fff2', accent: '#39ff88', label: 'Midnight terminal' },
  ocean: { bg: '#06222e', fg: '#e6fbff', accent: '#35c4ff', label: 'Deep ocean' },
  sunset: { bg: '#2b0f1e', fg: '#fff1e6', accent: '#ff9a3d', label: 'Sunset' },
  paper: { bg: '#f4f1e8', fg: '#17201a', accent: '#0a7a43', label: 'Paper light' },
  grape: { bg: '#1c1033', fg: '#f3ecff', accent: '#b78bff', label: 'Grape' },
};

// Greedy word wrap using a measurer: measure(text) -> pixel width.
export function wrapTextLines(text, maxWidth, measure) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (line && measure(trial) > maxWidth) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}
export function ogLayout({ title = '', subtitle = '', footer = '' } = {}, measureTitle, measureSub) {
  const W = 1200; const H = 630; const margin = 80;
  const titleLines = wrapTextLines(title || 'Your title here', W - margin * 2, measureTitle).slice(0, 4);
  const subLines = wrapTextLines(subtitle, W - margin * 2, measureSub).slice(0, 3);
  return { width: W, height: H, margin, titleLines, subLines, footer: String(footer || '').slice(0, 80) };
}

/* ================= ZIP reader/writer (clean-room, minimal) ================= */

// CRC-32 (IEEE) table, generated from the polynomial.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
export function crc32N(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function parseZipN(bytesInput) {
  const bytes = bytesInput instanceof Uint8Array ? bytesInput : new Uint8Array(bytesInput || []);
  if (bytes.length < 22) throw new Error('That file is too small to be a ZIP-based document (.docx/.xlsx).');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Find the End Of Central Directory record by scanning backwards.
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65536); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('No ZIP directory found — is this really a .docx/.xlsx file?');
  const count = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder('utf-8');
  const entries = [];
  for (let i = 0; i < count; i++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error('The ZIP directory is damaged.');
    }
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const size = view.getUint32(offset + 24, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    entries.push({ name, method, compressedSize, size, localOffset });
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function inflateRawN(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot decompress ZIP entries (no DecompressionStream). Try a current Chrome, Edge, Firefox or Safari.');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function extractZipEntryN(bytesInput, entry) {
  const bytes = bytesInput instanceof Uint8Array ? bytesInput : new Uint8Array(bytesInput || []);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const off = entry.localOffset;
  if (off + 30 > bytes.length || view.getUint32(off, true) !== 0x04034b50) {
    throw new Error(`ZIP entry "${entry.name}" is damaged.`);
  }
  const nameLen = view.getUint16(off + 26, true);
  const extraLen = view.getUint16(off + 28, true);
  const start = off + 30 + nameLen + extraLen;
  const compressed = bytes.subarray(start, start + entry.compressedSize);
  if (entry.method === 0) return new Uint8Array(compressed);
  if (entry.method === 8) return inflateRawN(compressed);
  throw new Error(`ZIP entry "${entry.name}" uses unsupported compression method ${entry.method}.`);
}

// Store-only ZIP writer (no compression): perfect for PNG tiles, which
// are already compressed. files: [{name, bytes:Uint8Array}]
export function createZipStored(files) {
  const encoder = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;
  const push = (u8) => { chunks.push(u8); offset += u8.length; };
  for (const file of files) {
    const nameBytes = encoder.encode(String(file.name || 'file').replace(/\\/g, '/'));
    const data = file.bytes instanceof Uint8Array ? file.bytes : new Uint8Array(file.bytes || []);
    const crc = crc32N(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    const localOffset = offset;
    push(new Uint8Array(local.buffer)); push(nameBytes); push(data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, data.length, true);
    cen.setUint32(24, data.length, true);
    cen.setUint16(28, nameBytes.length, true);
    cen.setUint32(42, localOffset, true);
    central.push(new Uint8Array(cen.buffer), nameBytes);
  }
  const centralStart = offset;
  for (const chunk of central) push(chunk);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, offset - centralStart, true);
  end.setUint32(16, centralStart, true);
  push(new Uint8Array(end.buffer));
  const out = new Uint8Array(offset);
  let at = 0;
  for (const chunk of chunks) { out.set(chunk, at); at += chunk.length; }
  return out;
}

/* ================= 205. DOCX text extractor ================= */

export function decodeXmlEntities(text) {
  return String(text || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, '&');
}

// Basic clean-room DOCX -> text: paragraphs, headings (by style name),
// list-ish lines, tabs and line breaks. Tables become tab-separated rows.
// Images, footnotes, tracked changes and exact layout are NOT kept —
// this is a text extractor, not a Word renderer.
export function docxXmlToText(xml) {
  const paragraphs = [];
  const paraRe = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g;
  let m;
  while ((m = paraRe.exec(String(xml || ''))) !== null) {
    const body = m[1];
    const style = (body.match(/<w:pStyle[^>]*w:val="([^"]*)"/) || [])[1] || '';
    let line = '';
    const tokenRe = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br(?:\s[^>]*)?\/>|<w:cr\s*\/>/g;
    let t;
    while ((t = tokenRe.exec(body)) !== null) {
      if (t[1] !== undefined) line += decodeXmlEntities(t[1]);
      else if (t[0].startsWith('<w:tab')) line += '\t';
      else line += '\n';
    }
    line = line.replace(/[ \t]+\n/g, '\n').trim();
    const heading = style.match(/heading\s*([1-6])/i);
    if (heading && line) line = '#'.repeat(Number(heading[1])) + ' ' + line;
    else if (/list|bullet/i.test(style) && line) line = '- ' + line;
    paragraphs.push(line);
  }
  return paragraphs.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function extractDocxText(bytes) {
  const entries = parseZipN(bytes);
  const doc = entries.find((e) => e.name === 'word/document.xml');
  if (!doc) {
    throw new Error('No word/document.xml inside — this is not a .docx (old .doc files are a different format and are not supported).');
  }
  const xml = new TextDecoder('utf-8').decode(await extractZipEntryN(bytes, doc));
  const text = docxXmlToText(xml);
  const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
  return { text, words, entries: entries.length };
}

/* ================= 206. XLSX to CSV extractor ================= */

export function columnLettersToIndex(letters) {
  let n = 0;
  for (const ch of String(letters || '').toUpperCase()) {
    if (ch < 'A' || ch > 'Z') return -1;
    n = n * 26 + (ch.charCodeAt(0) - 64);
  }
  return n - 1;
}
export function parseSharedStrings(xml) {
  const strings = [];
  const siRe = /<si>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = siRe.exec(String(xml || ''))) !== null) {
    const parts = [...m[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
      .map((t) => decodeXmlEntities(t[1]));
    strings.push(parts.join(''));
  }
  return strings;
}
// Excel serial date -> ISO date. Excel's day 1 is 1900-01-01 with the
// famous fake 1900-02-29; serials above 59 shift by one day.
export function excelSerialToIso(serial) {
  const days = Math.floor(Number(serial));
  if (!Number.isFinite(days) || days < 1) return null;
  const epoch = Date.UTC(1899, 11, 31);
  const adjusted = days > 59 ? days - 1 : days;
  return new Date(epoch + adjusted * 86400000).toISOString().slice(0, 10);
}
export function sheetXmlToRows(xml, sharedStrings = []) {
  const rows = [];
  const rowRe = /<row(?:\s[^>]*)?>([\s\S]*?)<\/row>|<row(?:\s[^>]*)?\/>/g;
  let m;
  while ((m = rowRe.exec(String(xml || ''))) !== null) {
    const body = m[1] || '';
    const cells = [];
    const cellRe = /<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let c;
    while ((c = cellRe.exec(body)) !== null) {
      const attrs = c[1] || '';
      const inner = c[2] || '';
      const ref = (attrs.match(/\br="([A-Z]+)\d+"/) || [])[1] || '';
      const type = (attrs.match(/\bt="([^"]*)"/) || [])[1] || '';
      const formula = (inner.match(/<f(?:\s[^>]*)?>([\s\S]*?)<\/f>/) || [])[1];
      const rawValue = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
      const inline = [...inner.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)]
        .map((t) => decodeXmlEntities(t[1])).join('');
      let value = '';
      if (type === 's' && rawValue !== undefined) value = sharedStrings[Number(rawValue)] ?? '';
      else if (type === 'inlineStr') value = inline;
      else if (type === 'b') value = rawValue === '1' ? 'TRUE' : 'FALSE';
      else if (rawValue !== undefined) value = decodeXmlEntities(rawValue);
      else if (formula !== undefined) value = '=' + decodeXmlEntities(formula);
      const col = ref ? columnLettersToIndex(ref) : cells.length;
      while (cells.length < col) cells.push('');
      cells[col] = value;
    }
    rows.push(cells);
  }
  return rows;
}
export function rowsToCsvN(rows) {
  const width = Math.max(0, ...rows.map((r) => r.length));
  const quote = (v) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return rows.map((r) => Array.from({ length: width }, (_, i) => quote(r[i] ?? '')).join(',')).join('\n');
}

export async function extractXlsxSheets(bytes) {
  const entries = parseZipN(bytes);
  const byName = new Map(entries.map((e) => [e.name, e]));
  if (![...byName.keys()].some((n) => n.startsWith('xl/worksheets/'))) {
    throw new Error('No xl/worksheets inside — this is not a .xlsx (old .xls files are a different format and are not supported).');
  }
  const readText = async (name) => new TextDecoder('utf-8')
    .decode(await extractZipEntryN(bytes, byName.get(name)));
  let shared = [];
  if (byName.has('xl/sharedStrings.xml')) shared = parseSharedStrings(await readText('xl/sharedStrings.xml'));
  // Sheet display names from workbook.xml, in order.
  let names = [];
  if (byName.has('xl/workbook.xml')) {
    const wb = await readText('xl/workbook.xml');
    names = [...wb.matchAll(/<sheet[^>]*\bname="([^"]*)"/g)].map((s) => decodeXmlEntities(s[1]));
  }
  const sheetEntries = entries
    .filter((e) => /^xl\/worksheets\/sheet\d+\.xml$/.test(e.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const sheets = [];
  for (let i = 0; i < sheetEntries.length; i++) {
    const rows = sheetXmlToRows(await readText(sheetEntries[i].name), shared);
    sheets.push({
      name: names[i] || `Sheet ${i + 1}`,
      rows, csv: rowsToCsvN(rows),
      rowCount: rows.length,
      colCount: Math.max(0, ...rows.map((r) => r.length)),
    });
  }
  return { sheets, sharedStrings: shared.length };
}

/* ================= 207. Image grid splitter ================= */

export function gridTiles(width, height, rows, cols) {
  const w = Math.floor(Number(width)); const h = Math.floor(Number(height));
  const r = clamp(Math.floor(Number(rows)) || 1, 1, 20);
  const c = clamp(Math.floor(Number(cols)) || 1, 1, 20);
  if (!(w > 0) || !(h > 0)) throw new Error('Image size must be positive.');
  if (r > h || c > w) throw new Error('More rows/columns than pixels — reduce the grid.');
  const tiles = [];
  for (let row = 0; row < r; row++) {
    for (let col = 0; col < c; col++) {
      const x = Math.round((col * w) / c);
      const y = Math.round((row * h) / r);
      tiles.push({
        row: row + 1, col: col + 1, x, y,
        width: Math.round(((col + 1) * w) / c) - x,
        height: Math.round(((row + 1) * h) / r) - y,
        name: `tile-r${row + 1}c${col + 1}.png`,
      });
    }
  }
  return tiles;
}

/* ================= 208. Text-to-speech reader ================= */

export function chunkSpeechText(text, maxLength = 220) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) || [clean];
  const chunks = [];
  let current = '';
  const pushLong = (piece) => {
    let rest = piece.trim();
    while (rest.length > maxLength) {
      let cut = rest.lastIndexOf(' ', maxLength);
      if (cut < 40) cut = maxLength;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) current = rest;
  };
  for (const sentence of sentences) {
    const s = sentence.trim();
    if (!s) continue;
    if (current && (current + ' ' + s).length > maxLength) { chunks.push(current); current = ''; }
    if (s.length > maxLength) pushLong(s);
    else current = current ? current + ' ' + s : s;
  }
  if (current) chunks.push(current);
  return chunks.filter(Boolean);
}

/* ================= 209. Username & name generator ================= */

const NAME_ADJECTIVES = ['swift', 'quiet', 'brave', 'lucky', 'cosmic', 'velvet', 'rapid', 'gentle',
  'solar', 'lunar', 'amber', 'crimson', 'silent', 'electric', 'golden', 'misty', 'noble', 'vivid',
  'frosty', 'mellow', 'zesty', 'orbit', 'pixel', 'turbo', 'hidden', 'royal', 'wild', 'calm'];
const NAME_NOUNS = ['falcon', 'otter', 'comet', 'willow', 'harbour', 'ember', 'voyager', 'badger',
  'cipher', 'meadow', 'rocket', 'lantern', 'voyage', 'quartz', 'sparrow', 'tempest', 'anchor',
  'beacon', 'cinder', 'drift', 'echo', 'fjord', 'glacier', 'haven', 'inkwell', 'juniper'];
const FIRST_NAMES = ['Alex', 'Amara', 'Ben', 'Chana', 'Dev', 'Elena', 'Felix', 'Grace', 'Hana',
  'Idris', 'Jade', 'Kofi', 'Lena', 'Marcus', 'Nina', 'Omar', 'Priya', 'Quinn', 'Rosa', 'Sam',
  'Talia', 'Uri', 'Vera', 'Wren', 'Yael', 'Zane'];
const LAST_NAMES = ['Ashford', 'Bennett', 'Cohen', 'Davies', 'Ellis', 'Frost', 'Garcia', 'Haddad',
  'Iversen', 'Johnson', 'Kaur', 'Levi', 'Mensah', 'Novak', 'Owens', 'Patel', 'Quinn', 'Rossi',
  'Sharma', 'Taylor', 'Urbano', 'Vidal', 'Walker', 'Young', 'Zhang'];

function pick(list, rand) { return list[Math.floor(rand() * list.length) % list.length]; }
export function generateUsernames({ style = 'adjective-noun', count = 12, numbers = true, separator = '' } = {}, rand = Math.random) {
  const n = clamp(Math.floor(Number(count)) || 12, 1, 100);
  const out = new Set();
  let guard = 0;
  while (out.size < n && guard++ < n * 60) {
    let name;
    if (style === 'name') {
      name = pick(FIRST_NAMES, rand) + separator + pick(LAST_NAMES, rand);
    } else if (style === 'gamer') {
      name = pick(NAME_ADJECTIVES, rand) + pick(NAME_NOUNS, rand).replace(/^./, (c) => c.toUpperCase());
    } else {
      name = pick(NAME_ADJECTIVES, rand) + separator + pick(NAME_NOUNS, rand);
    }
    if (numbers) name += String(Math.floor(rand() * 900) + 10);
    out.add(name);
  }
  return [...out];
}
export function generatePeopleNames(count = 8, rand = Math.random) {
  const n = clamp(Math.floor(Number(count)) || 8, 1, 50);
  return Array.from({ length: n }, () => `${pick(FIRST_NAMES, rand)} ${pick(LAST_NAMES, rand)}`);
}

/* ================= 210. Unit price comparison ================= */

export const UNIT_FAMILIES = {
  g: { family: 'weight', toBase: 1, base: 'g' }, kg: { family: 'weight', toBase: 1000, base: 'g' },
  oz: { family: 'weight', toBase: 28.349523125, base: 'g' }, lb: { family: 'weight', toBase: 453.59237, base: 'g' },
  ml: { family: 'volume', toBase: 1, base: 'ml' }, l: { family: 'volume', toBase: 1000, base: 'ml' },
  item: { family: 'count', toBase: 1, base: 'item' },
};
export function compareUnitPrices(items) {
  const rows = (items || []).map((item, i) => {
    const price = Number(item.price);
    const qty = Number(item.qty);
    const unit = UNIT_FAMILIES[String(item.unit || 'item').toLowerCase()];
    if (!unit) throw new Error(`Unknown unit "${item.unit}" (use g, kg, oz, lb, ml, l or item).`);
    if (!(price >= 0) || !(qty > 0)) throw new Error('Each item needs a price of 0 or more and a quantity above 0.');
    const baseQty = qty * unit.toBase;
    return {
      index: i, label: String(item.label || `Item ${i + 1}`), price, qty,
      unit: String(item.unit).toLowerCase(), family: unit.family, base: unit.base,
      perBase: price / baseQty,
      per100: unit.family === 'count' ? price / baseQty : (price / baseQty) * 100,
    };
  });
  if (!rows.length) return { rows: [], bestIndex: -1, family: null };
  const families = new Set(rows.map((r) => r.family));
  if (families.size > 1) throw new Error('Compare like with like: all items must be weight, all volume, or all count.');
  const sorted = [...rows].sort((a, b) => a.perBase - b.perBase);
  const best = sorted[0];
  for (const row of rows) {
    row.isBest = row === best;
    row.percentMore = best.perBase > 0 ? ((row.perBase / best.perBase) - 1) * 100 : 0;
  }
  return { rows, bestIndex: best.index, family: best.family, base: best.base };
}
export function parseUnitPriceLines(text) {
  return String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).map((line) => {
    // "Rice, 2.50, 1000, g" or "Rice 2.50 1kg"
    const parts = line.split(',').map((p) => p.trim());
    if (parts.length >= 4) return { label: parts[0], price: parts[1], qty: parts[2], unit: parts[3] };
    const m = line.match(/^(.*?)\s+£?(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*(kg|g|oz|lb|ml|l|items?)$/i);
    if (m) return { label: m[1], price: m[2], qty: m[3], unit: m[4].toLowerCase().replace('items', 'item') };
    throw new Error(`Could not read line "${line}" — use: Name, price, quantity, unit`);
  });
}

/* ================= 211. Markdown table builder ================= */

export function buildMarkdownTable(headers, rows, aligns = []) {
  const cols = Math.max(headers?.length || 0, ...rows.map((r) => r.length), 1);
  const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\n/g, '<br>').trim();
  const head = Array.from({ length: cols }, (_, i) => cell(headers?.[i]) || `Column ${i + 1}`);
  const sep = Array.from({ length: cols }, (_, i) => {
    const a = aligns[i];
    return a === 'center' ? ':---:' : a === 'right' ? '---:' : '---';
  });
  const body = rows.map((r) => '| ' + Array.from({ length: cols }, (_, i) => cell(r[i])).join(' | ') + ' |');
  return ['| ' + head.join(' | ') + ' |', '| ' + sep.join(' | ') + ' |', ...body].join('\n');
}
export function parseTableInput(text, delimiter = 'auto') {
  const lines = String(text || '').split('\n').filter((l) => l.trim() !== '');
  if (!lines.length) return { headers: [], rows: [] };
  const delim = delimiter === 'auto'
    ? (lines[0].includes('\t') ? '\t' : lines[0].includes('|') ? '|' : ',')
    : delimiter;
  const split = (line) => { const cells = line.split(delim).map((c) => c.trim()); if (delim === '|') { if (cells[0] === '') cells.shift(); if (cells[cells.length - 1] === '') cells.pop(); } return cells; };
  const all = lines.map(split).filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
  return { headers: all[0] || [], rows: all.slice(1) };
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
const btn = (action, label, primary = false) =>
  `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" data-action="${action}">${esc(label)}</button>`;
const btnRow = (buttons) => `<div class="row catn-btn-row">${buttons}</div>`;
const outputBox = (uid, label = 'Output (copy / download)', rows = 8, filename = '') => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output${filename ? ` data-filename="${esc(filename)}"` : ''} rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const previewBox = (label) => `<div class="field"><label>${esc(label)}</label><div class="catn-preview" data-preview aria-live="polite"></div></div>`;
const intro = (text) => `<p class="catn-note">${esc(text)}</p>`;
const setOutput = (root, text) => { const out = q(root, '[data-output]'); if (out) out.value = String(text ?? ''); };
const setPreview = (root, html) => { const box = q(root, '[data-preview]'); if (box) box.innerHTML = html; };
const fileIn = (uid, key, label, accept, hint = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="file" accept="${esc(accept)}">`, hint);

function makeCtx() {
  const timers = new Set();
  return {
    cancelled: false,
    every(ms, fn) { const id = setInterval(fn, ms); timers.add(id); return id; },
    after(ms, fn) { const id = setTimeout(fn, ms); timers.add(id); return id; },
    stop(id) { clearInterval(id); clearTimeout(id); timers.delete(id); },
    cleanup() { this.cancelled = true; timers.forEach((id) => { clearInterval(id); clearTimeout(id); }); timers.clear(); },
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
function downloadBlob(blob, filename, h) {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    h.setStatus(`Downloaded ${filename}.`, 'ok');
  } catch (err) { h.setStatus('Download failed: ' + (err?.message || err), 'error'); }
}
const canvasBlob = (canvas, type = 'image/png', quality = 0.92) =>
  new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') canvas.toBlob(resolve, type, quality);
    else resolve(null);
  });
function loadImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) { reject(new Error('No file chosen.')); return; }
    if (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(file.name || '')) {
      reject(new Error(`"${file.name}" does not look like an image file.`)); return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url, width: img.naturalWidth, height: img.naturalHeight, name: file.name });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not decode that image — it may be corrupt or unsupported.')); };
    img.src = url;
  });
}
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } },
};

/* ---------- 200 banner UI ---------- */
function mountBanner(root, h, uid) {
  root.innerHTML = intro('Big block-letter banners for READMEs, terminal splash screens and comments. Original built-in font — nothing is fetched.')
    + textIn(uid, 'input', 'Banner text', 'LAZER', 'maxlength="60" spellcheck="false"')
    + `<div class="catn-grid-2">`
    + selectIn(uid, 'style', 'Style', [['blocks', 'Blocks ██'], ['hash', 'Hash #'], ['stars', 'Stars *'], ['dots', 'Dots ●○'], ['slashes', 'Slashes ///']], 'blocks')
    + numIn(uid, 'width', 'Wrap at columns (0 = one line)', 0, 'min="0" max="200" step="1"')
    + '</div>'
    + previewBox('Preview')
    + outputBox(uid, 'Banner (copy / download)', 8, 'banner.txt');
  const run = () => {
    const result = renderBanner(val(root, 'input'), {
      style: val(root, 'style'), width: Number(val(root, 'width')) || 0,
    });
    setOutput(root, result.banner);
    setPreview(root, result.banner
      ? `<pre class="catn-banner">${esc(result.banner)}</pre><p class="muted small">${result.columns} columns × ${result.lines} lines`
        + (result.unsupported.length ? ` · skipped unsupported: ${esc(result.unsupported.join(' '))}` : '') + '</p>'
      : '<p class="muted">Type some text above (A–Z, 0–9 and basic punctuation).</p>');
  };
  onInput(root, run);
  run();
}

/* ---------- 201 emoji UI ---------- */
function mountEmoji(root, h, uid) {
  root.innerHTML = intro('Search, tap to copy. Recents are remembered only on this device.')
    + textIn(uid, 'input', 'Search emoji and symbols', '', 'placeholder="try fire, heart, arrow, pound…" spellcheck="false"')
    + `<div class="catn-grid-2">`
    + selectIn(uid, 'group', 'Group', [['all', 'All groups'], ...EMOJI_GROUPS.map((g) => [g, g])], 'all')
    + selectIn(uid, 'tone', 'Skin tone (hands/people)', [['0', 'Default'], ['1', 'Light'], ['2', 'Medium-light'], ['3', 'Medium'], ['4', 'Medium-dark'], ['5', 'Dark']], '0')
    + '</div>'
    + previewBox('Tap one to copy it')
    + outputBox(uid, 'Last copied (copy / download)', 2);
  const render = () => {
    const tone = Number(val(root, 'tone')) || 0;
    const results = searchEmojis(val(root, 'input'), val(root, 'group'));
    const recents = store.get('vorhand-tools:emoji-recents', []);
    const grid = (list) => `<div class="catn-emoji-grid">${list.map((e) => {
      const shown = applySkinTone(e.char, tone);
      return `<button type="button" class="catn-emoji" data-emoji="${esc(shown)}" title="${esc(e.name)}" aria-label="Copy ${esc(e.name)}">${esc(shown)}<span>${esc(e.name)}</span></button>`;
    }).join('')}</div>`;
    setPreview(root,
      (recents.length && !val(root, 'input')
        ? `<p class="muted small">Recent</p><div class="catn-emoji-grid">${recents.map((c) =>
          `<button type="button" class="catn-emoji" data-emoji="${esc(c)}" aria-label="Copy ${esc(c)}">${esc(c)}</button>`).join('')}</div>`
        : '')
      + (results.length ? grid(results) : '<p class="muted">No matches — try a shorter word.</p>'));
    qa(root, '[data-emoji]').forEach((b) => b.addEventListener('click', () => {
      const char = b.dataset.emoji;
      setOutput(root, char);
      h.copy(char);
      const next = [char, ...store.get('vorhand-tools:emoji-recents', []).filter((c) => c !== char)].slice(0, 16);
      store.set('vorhand-tools:emoji-recents', next);
      h.setStatus(`Copied ${char} (${emojiCodePoints(char)}).`, 'ok');
    }));
  };
  onInput(root, render);
  render();
}

/* ---------- 202 drawing board UI ---------- */
function mountDrawing(root, h, uid) {
  root.innerHTML = intro('Draw with mouse or finger. Pen, line, rectangle, circle and text, with undo/redo and PNG export. Nothing leaves this device.')
    + `<div class="catn-grid-2">`
    + selectIn(uid, 'tool', 'Tool', [['pen', '✏️ Pen'], ['line', '📏 Line'], ['rect', '▭ Rectangle'], ['circle', '◯ Circle'], ['text', '🔤 Text']], 'pen')
    + field(uid, 'colour', 'Colour', `<input id="${uid}-colour" class="input" data-field="colour" type="color" value="#39ff88">`)
    + '</div>'
    + `<div class="catn-grid-2">`
    + numIn(uid, 'size', 'Brush size', 4, 'min="1" max="40" step="1"')
    + textIn(uid, 'text', 'Text to stamp (Text tool)', 'LAZER')
    + '</div>'
    + `<div class="field"><label>Canvas</label><div class="catn-canvas-wrap"><canvas data-canvas width="960" height="600" aria-label="Drawing canvas"></canvas></div></div>`
    + btnRow(btn('undo', '↩ Undo') + btn('redo', '↪ Redo') + btn('clear', '🧹 Clear') + btn('download', '⬇ Download PNG', true))
    + previewBox('Status')
    + outputBox(uid, 'Drawing summary (copy / download)', 2);
  const canvas = q(root, '[data-canvas]');
  const drawing = createDrawing();
  const drawShape = (ctx2, shape) => {
    ctx2.strokeStyle = shape.colour; ctx2.fillStyle = shape.colour;
    ctx2.lineWidth = shape.size; ctx2.lineCap = 'round'; ctx2.lineJoin = 'round';
    if (shape.type === 'pen' && shape.points.length) {
      ctx2.beginPath();
      ctx2.moveTo(shape.points[0].x, shape.points[0].y);
      for (const p of shape.points.slice(1)) ctx2.lineTo(p.x, p.y);
      if (shape.points.length === 1) ctx2.lineTo(shape.points[0].x + 0.1, shape.points[0].y + 0.1);
      ctx2.stroke();
    } else if (shape.type === 'line') {
      ctx2.beginPath(); ctx2.moveTo(shape.x1, shape.y1); ctx2.lineTo(shape.x2, shape.y2); ctx2.stroke();
    } else if (shape.type === 'rect') {
      ctx2.strokeRect(Math.min(shape.x1, shape.x2), Math.min(shape.y1, shape.y2),
        Math.abs(shape.x2 - shape.x1), Math.abs(shape.y2 - shape.y1));
    } else if (shape.type === 'circle') {
      ctx2.beginPath();
      ctx2.ellipse((shape.x1 + shape.x2) / 2, (shape.y1 + shape.y2) / 2,
        Math.abs(shape.x2 - shape.x1) / 2, Math.abs(shape.y2 - shape.y1) / 2, 0, 0, Math.PI * 2);
      ctx2.stroke();
    } else if (shape.type === 'text') {
      ctx2.font = `700 ${Math.max(16, shape.size * 8)}px system-ui, sans-serif`;
      ctx2.fillText(shape.text, shape.x1, shape.y1);
    }
  };
  const redraw = (previewShape = null) => {
    const ctx2 = canvas.getContext?.('2d');
    if (!ctx2) return;
    ctx2.fillStyle = '#0b100d';
    ctx2.fillRect(0, 0, canvas.width, canvas.height);
    for (const shape of drawing.shapes) drawShape(ctx2, shape);
    if (previewShape) drawShape(ctx2, previewShape);
    setPreview(root, `<p>${drawing.shapes.length} shape${drawing.shapes.length === 1 ? '' : 's'} on the board`
      + `${drawing.undone.length ? ` · ${drawing.undone.length} undone (Redo brings them back)` : ''}.</p>`);
    setOutput(root, `Drawing: ${drawing.shapes.length} shapes, ${canvas.width}×${canvas.height} canvas.`);
  };
  const pos = (ev) => {
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0, width: canvas.width, height: canvas.height };
    const cx = ev.clientX ?? ev.touches?.[0]?.clientX ?? 0;
    const cy = ev.clientY ?? ev.touches?.[0]?.clientY ?? 0;
    return {
      x: ((cx - rect.left) / (rect.width || canvas.width)) * canvas.width,
      y: ((cy - rect.top) / (rect.height || canvas.height)) * canvas.height,
    };
  };
  let current = null;
  const start = (ev) => {
    ev.preventDefault?.();
    const p = pos(ev);
    const base = { type: val(root, 'tool'), colour: val(root, 'colour') || '#39ff88', size: clamp(Number(val(root, 'size')) || 4, 1, 40) };
    if (base.type === 'text') {
      addShape(drawing, { ...base, x1: p.x, y1: p.y, text: val(root, 'text') || 'Text' });
      redraw();
      return;
    }
    current = base.type === 'pen'
      ? { ...base, points: [p] }
      : { ...base, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    redraw(current);
  };
  const move = (ev) => {
    if (!current) return;
    ev.preventDefault?.();
    const p = pos(ev);
    if (current.type === 'pen') current.points.push(p);
    else { current.x2 = p.x; current.y2 = p.y; }
    redraw(current);
  };
  const end = () => {
    if (!current) return;
    addShape(drawing, current);
    current = null;
    redraw();
  };
  canvas.addEventListener('pointerdown', start);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', end);
  onAction(root, 'undo', () => { undoShape(drawing); redraw(); });
  onAction(root, 'redo', () => { redoShape(drawing); redraw(); });
  onAction(root, 'clear', () => { clearDrawing(drawing); redraw(); h.setStatus('Board cleared (Undo can bring it back).', 'ok'); });
  onAction(root, 'download', async () => {
    const blob = await canvasBlob(canvas, 'image/png');
    if (blob) downloadBlob(blob, 'drawing.png', h);
    else h.setStatus('PNG export is not available in this browser.', 'error');
  });
  redraw();
}

/* ---------- 203 reaction UI ---------- */
function mountReaction(root, h, uid, ctx) {
  root.innerHTML = intro('Tap Start, wait for the box to turn green, then tap it as fast as you can. Tapping early restarts the round. Best score is kept only on this device.')
    + `<button type="button" class="catn-reaction" data-reaction aria-live="polite">Tap Start</button>`
    + btnRow(btn('start', '▶ Start round', true) + btn('reset', '↺ Reset scores'))
    + previewBox('Your scores')
    + outputBox(uid, 'Summary (copy / download)', 3);
  const box = q(root, '[data-reaction]');
  const times = [];
  let state = 'idle'; // idle | waiting | ready
  let timer = null;
  let readyAt = 0;
  const render = (message) => {
    const stats = reactionStats(times);
    const bestEver = store.get('vorhand-tools:reaction-best', null);
    setPreview(root, stats.count
      ? `<p><strong>Last:</strong> ${stats.last} ms · <strong>Best this session:</strong> ${stats.best} ms · `
        + `<strong>Average:</strong> ${stats.average} ms · <strong>Median:</strong> ${stats.median} ms · `
        + `<strong>Rounds:</strong> ${stats.count}${bestEver ? ` · <strong>Best ever (this device):</strong> ${bestEver} ms` : ''}</p>`
        + `<p class="muted">${esc(reactionVerdict(stats.last))}</p>`
      : '<p class="muted">No rounds yet.</p>');
    setOutput(root, stats.count
      ? `Reaction time: last ${stats.last} ms, best ${stats.best} ms, average ${stats.average} ms over ${stats.count} rounds.`
      : '');
    if (message) box.textContent = message;
  };
  const startRound = () => {
    if (timer) ctx.stop(timer);
    state = 'waiting';
    box.className = 'catn-reaction is-waiting';
    box.textContent = 'Wait for green…';
    timer = ctx.after(900 + Math.random() * 2600, () => {
      state = 'ready';
      readyAt = performance.now();
      box.className = 'catn-reaction is-ready';
      box.textContent = 'TAP!';
    });
  };
  box.addEventListener('click', () => {
    if (state === 'waiting') {
      if (timer) ctx.stop(timer);
      state = 'idle';
      box.className = 'catn-reaction is-early';
      render('Too soon! Tap Start and wait for green.');
      h.setStatus('Too soon — that round does not count.', 'error');
    } else if (state === 'ready') {
      const ms = Math.round(performance.now() - readyAt);
      times.push(ms);
      const bestEver = store.get('vorhand-tools:reaction-best', null);
      if (!bestEver || ms < bestEver) store.set('vorhand-tools:reaction-best', ms);
      state = 'idle';
      box.className = 'catn-reaction';
      render(`${ms} ms — tap Start for another round`);
      h.setStatus(`${ms} ms. ${reactionVerdict(ms)}`, 'ok');
    }
  });
  onAction(root, 'start', startRound);
  onAction(root, 'reset', () => {
    times.length = 0;
    store.set('vorhand-tools:reaction-best', null);
    state = 'idle';
    box.className = 'catn-reaction';
    render('Tap Start');
  });
  render();
}

/* ---------- 204 OG image UI ---------- */
function mountOg(root, h, uid) {
  root.innerHTML = intro('Make a 1200×630 share image for links (Open Graph / Twitter card size) and download it as PNG. Pair it with the Meta & OG Tag Generator (tool 58).')
    + textIn(uid, 'title', 'Title', 'LAZER Tools', 'maxlength="120"')
    + textIn(uid, 'subtitle', 'Subtitle', '211 free tools that run entirely in your browser', 'maxlength="160"')
    + textIn(uid, 'footer', 'Footer (site / handle)', 'vorhand.co.uk./', 'maxlength="80"')
    + `<div class="catn-grid-2">`
    + selectIn(uid, 'template', 'Template', Object.entries(OG_TEMPLATES).map(([v, t]) => [v, t.label]), 'midnight')
    + field(uid, 'accent', 'Accent colour', `<input id="${uid}-accent" class="input" data-field="accent" type="color" value="#39ff88">`)
    + '</div>'
    + `<div class="field"><label>Preview (1200×630)</label><div class="catn-canvas-wrap" data-preview><canvas data-canvas width="1200" height="630" aria-label="Share image preview"></canvas></div></div>`
    + btnRow(btn('download', '⬇ Download PNG (1200×630)', true))
    + outputBox(uid, 'Image details (copy / download)', 2);
  const canvas = q(root, '[data-canvas]');
  canvas.width = 1200; canvas.height = 630;
  const draw = () => {
    const ctx2 = canvas.getContext?.('2d');
    if (!ctx2) return;
    const tpl = OG_TEMPLATES[val(root, 'template')] || OG_TEMPLATES.midnight;
    const accent = val(root, 'accent') || tpl.accent;
    ctx2.fillStyle = tpl.bg;
    ctx2.fillRect(0, 0, 1200, 630);
    ctx2.fillStyle = accent;
    ctx2.fillRect(0, 0, 1200, 14);
    ctx2.fillRect(80, 96, 72, 10);
    const measure = (font) => (text) => { ctx2.font = font; return ctx2.measureText(text).width; };
    const titleFont = '800 76px system-ui, sans-serif';
    const subFont = '400 38px system-ui, sans-serif';
    const layout = ogLayout(
      { title: val(root, 'title'), subtitle: val(root, 'subtitle'), footer: val(root, 'footer') },
      measure(titleFont), measure(subFont));
    ctx2.fillStyle = tpl.fg;
    ctx2.font = titleFont;
    layout.titleLines.forEach((line, i) => ctx2.fillText(line, layout.margin, 210 + i * 92));
    ctx2.font = subFont;
    ctx2.globalAlpha = 0.85;
    const subY = 210 + layout.titleLines.length * 92 + 26;
    layout.subLines.forEach((line, i) => ctx2.fillText(line, layout.margin, subY + i * 52));
    ctx2.globalAlpha = 1;
    if (layout.footer) {
      ctx2.font = '600 30px system-ui, sans-serif';
      ctx2.fillStyle = accent;
      ctx2.fillText(layout.footer, layout.margin, 560);
    }
    setOutput(root, `Share image: 1200×630 PNG, template "${tpl.label}", title "${val(root, 'title')}".`);
  };
  onInput(root, draw);
  onAction(root, 'download', async () => {
    draw();
    const blob = await canvasBlob(canvas, 'image/png');
    if (blob) downloadBlob(blob, 'og-image-1200x630.png', h);
    else h.setStatus('PNG export is not available in this browser.', 'error');
  });
  draw();
}

/* ---------- 205 DOCX UI ---------- */
function mountDocx(root, h, uid) {
  root.innerHTML = intro('Pull the plain text out of a Word .docx, locally. Headings keep their # levels and table rows become tab-separated lines. Images, footnotes and exact layout are not kept — and old .doc files are a different format.')
    + fileIn(uid, 'file', 'Word document (.docx)', '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    + previewBox('Document')
    + outputBox(uid, 'Extracted text (copy / download)', 14, 'document.txt');
  setPreview(root, '<p class="muted">Choose a .docx file above — it is read on this device only.</p>');
  const input = q(root, '[data-field="file"]');
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    const startedAt = Date.now();
    const job = h.progress?.('Extracting DOCX text');
    try {
      const bytes = new Uint8Array(h.readFileWithProgress
        ? await h.readFileWithProgress(file, (frac) => job?.update(frac * 0.7, file.name))
        : await file.arrayBuffer());
      job?.setIndeterminate('reading document…');
      const { text, words } = await extractDocxText(bytes);
      job?.done('Text extracted.');
      h.notifyJobDone?.('📝 DOCX extracted', `${words} words pulled out on this device.`, startedAt);
      setOutput(root, text);
      setPreview(root, `<p><strong>${esc(file.name)}</strong> · ${words} words · ${text.length} characters extracted.</p>`);
      h.setStatus(`Extracted ${words} words from ${file.name}.`, 'ok');
    } catch (err) {
      job?.fail(err.message);
      setOutput(root, '');
      setPreview(root, `<p class="error">${esc(err.message)}</p>`);
      h.setStatus(err.message, 'error');
    }
  });
}

/* ---------- 206 XLSX UI ---------- */
function mountXlsx(root, h, uid) {
  root.innerHTML = intro('Turn an Excel .xlsx sheet into CSV, locally. Stored cell values are used (formulas show their last calculated value; a formula with no stored value shows as =FORMULA). Dates stay as Excel serial numbers unless they were stored as text — old .xls is not supported.')
    + fileIn(uid, 'file', 'Excel workbook (.xlsx)', '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    + selectIn(uid, 'sheet', 'Sheet', [['0', 'Choose a file first']], '0')
    + previewBox('Workbook')
    + outputBox(uid, 'CSV (copy / download)', 12, 'sheet.csv');
  setPreview(root, '<p class="muted">Choose a .xlsx file above — it is read on this device only.</p>');
  let sheets = [];
  const showSheet = () => {
    const sheet = sheets[Number(val(root, 'sheet')) || 0];
    if (!sheet) return;
    setOutput(root, sheet.csv);
    const previewRows = sheet.rows.slice(0, 8);
    setPreview(root, `<p><strong>${esc(sheet.name)}</strong> · ${sheet.rowCount} rows × ${sheet.colCount} columns.</p>`
      + (previewRows.length
        ? `<div class="catn-table-wrap"><table class="catn-table"><tbody>${previewRows.map((r) =>
          `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
          + (sheet.rowCount > 8 ? '<p class="muted small">First 8 rows previewed; the CSV below has everything.</p>' : '')
        : '<p class="muted">This sheet is empty.</p>'));
  };
  const input = q(root, '[data-field="file"]');
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    const startedAt = Date.now();
    const job = h.progress?.('Extracting XLSX sheets');
    try {
      const bytes = new Uint8Array(h.readFileWithProgress
        ? await h.readFileWithProgress(file, (frac) => job?.update(frac * 0.7, file.name))
        : await file.arrayBuffer());
      job?.setIndeterminate('reading workbook…');
      ({ sheets } = await extractXlsxSheets(bytes));
      job?.done('Sheets extracted.');
      h.notifyJobDone?.('📗 XLSX extracted', `${sheets.length} sheet(s) read on this device.`, startedAt);
      const select = q(root, '[data-field="sheet"]');
      select.innerHTML = sheets.map((s, i) =>
        `<option value="${i}">${esc(s.name)} (${s.rowCount}×${s.colCount})</option>`).join('');
      select.value = '0';
      showSheet();
      h.setStatus(`Read ${sheets.length} sheet${sheets.length === 1 ? '' : 's'} from ${file.name}.`, 'ok');
    } catch (err) {
      job?.fail(err.message);
      sheets = [];
      setOutput(root, '');
      setPreview(root, `<p class="error">${esc(err.message)}</p>`);
      h.setStatus(err.message, 'error');
    }
  });
  q(root, '[data-field="sheet"]').addEventListener('change', showSheet);
}

/* ---------- 207 grid splitter UI ---------- */
function mountGrid(root, h, uid) {
  root.innerHTML = intro('Split one image into a grid of tiles (for Instagram carousels, puzzles and print-and-assemble posters) and download them as a ZIP of PNGs.')
    + fileIn(uid, 'file', 'Image to split', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico')
    + `<div class="catn-grid-2">`
    + numIn(uid, 'rows', 'Rows', 3, 'min="1" max="20" step="1"')
    + numIn(uid, 'cols', 'Columns', 3, 'min="1" max="20" step="1"')
    + '</div>'
    + previewBox('Image')
    + btnRow(btn('download', '⬇ Download tiles ZIP', true))
    + outputBox(uid, 'Tile list (copy / download)', 4);
  setPreview(root, '<p class="muted">Choose an image above — it is processed on this device only.</p>');
  let loaded = null;
  const describe = () => {
    if (!loaded) { setOutput(root, ''); return; }
    try {
      const tiles = gridTiles(loaded.width, loaded.height, val(root, 'rows'), val(root, 'cols'));
      setOutput(root, tiles.map((t) => `${t.name} — ${t.width}×${t.height} at (${t.x}, ${t.y})`).join('\n'));
      setPreview(root, `<p><strong>${esc(loaded.name)}</strong> · ${loaded.width}×${loaded.height} → `
        + `${tiles.length} tiles (${val(root, 'rows')} rows × ${val(root, 'cols')} columns).</p>`);
    } catch (err) {
      setOutput(root, '');
      setPreview(root, `<p class="error">${esc(err.message)}</p>`);
    }
  };
  const input = q(root, '[data-field="file"]');
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      loaded = await loadImage(file);
      describe();
      h.setStatus(`Loaded ${loaded.name} (${loaded.width}×${loaded.height}).`, 'ok');
    } catch (err) { h.setStatus(err.message, 'error'); }
  });
  onInput(root, describe);
  onAction(root, 'download', async () => {
    if (!loaded) { h.setStatus('Choose an image first.', 'error'); return; }
    const startedAt = Date.now();
    let cancelled = false;
    const job = h.progress?.('Splitting image grid', { onCancel: () => { cancelled = true; } });
    try {
      const tiles = gridTiles(loaded.width, loaded.height, val(root, 'rows'), val(root, 'cols'));
      const files = [];
      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        if (cancelled) throw new Error('Cancelled.');
        job?.update(i / tiles.length, `tile ${i + 1} of ${tiles.length}`);
        const canvas = document.createElement('canvas');
        canvas.width = tile.width; canvas.height = tile.height;
        canvas.getContext('2d').drawImage(loaded.img, tile.x, tile.y, tile.width, tile.height, 0, 0, tile.width, tile.height);
        const blob = await canvasBlob(canvas, 'image/png');
        if (!blob) throw new Error('PNG export is not available in this browser.');
        files.push({ name: tile.name, bytes: new Uint8Array(await blob.arrayBuffer()) });
      }
      downloadBlob(new Blob([createZipStored(files)], { type: 'application/zip' }), 'image-tiles.zip', h);
      job?.done('Tiles ZIP ready.');
      h.notifyJobDone?.('🪟 Grid tiles ready', `${files.length} tiles zipped on this device.`, startedAt);
    } catch (err) { job?.fail(err.message); h.setStatus(err.message, 'error'); }
  });
}

/* ---------- 208 text-to-speech UI ---------- */
function mountTts(root, h, uid, ctx) {
  root.innerHTML = intro('Hear text read aloud by your device voice. Voices come from your browser/operating system — some browsers use a network voice, so check your browser settings if that matters to you. Nothing is typed into this site\'s servers; there are none.')
    + areaIn(uid, 'input', 'Text to read aloud', 'Hello from LAZER Tools. Paste any text here and press Read aloud.', 6)
    + `<div class="catn-grid-2">`
    + selectIn(uid, 'voice', 'Voice', [['', 'Default voice']], '')
    + numIn(uid, 'rate', 'Speed (0.5 slow – 2 fast)', 1, 'min="0.5" max="2" step="0.1"')
    + '</div>'
    + `<div class="catn-grid-2">`
    + numIn(uid, 'pitch', 'Pitch (0 low – 2 high)', 1, 'min="0" max="2" step="0.1"')
    + selectIn(uid, 'lang', 'Language hint', [['en-GB', 'English (UK)'], ['en-US', 'English (US)'], ['he-IL', 'Hebrew'], ['fr-FR', 'French'], ['es-ES', 'Spanish'], ['de-DE', 'German']], 'en-GB')
    + '</div>'
    + btnRow(btn('speak', '🔊 Read aloud', true) + btn('pause', '⏸ Pause / resume') + btn('stop', '⏹ Stop'))
    + previewBox('Reading')
    + outputBox(uid, 'Chunks that will be spoken (copy / download)', 4);
  const synth = globalThis.speechSynthesis;
  const fillVoices = () => {
    if (!synth?.getVoices) return;
    const voices = synth.getVoices();
    if (!voices.length) return;
    const select = q(root, '[data-field="voice"]');
    const current = select.value;
    select.innerHTML = '<option value="">Default voice</option>' + voices.map((v, i) =>
      `<option value="${i}">${esc(v.name)} (${esc(v.lang)})${v.localService ? ' · on-device' : ' · network voice'}</option>`).join('');
    select.value = current;
  };
  if (synth) {
    fillVoices();
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', fillVoices);
  } else {
    setPreview(root, '<p class="error">Speech synthesis is not available in this browser, so reading aloud will not work here. The chunk preview below still works.</p>');
  }
  const refreshChunks = () => {
    const chunks = chunkSpeechText(val(root, 'input'));
    setOutput(root, chunks.map((c, i) => `${i + 1}. ${c}`).join('\n'));
    if (synth) setPreview(root, `<p>${chunks.length} chunk${chunks.length === 1 ? '' : 's'} ready. Long text is split at sentences so browsers do not cut it off.</p>`);
  };
  onInput(root, refreshChunks);
  refreshChunks();
  onAction(root, 'speak', () => {
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
      h.setStatus('Speech synthesis is not available in this browser.', 'error');
      return;
    }
    const chunks = chunkSpeechText(val(root, 'input'));
    if (!chunks.length) { h.setStatus('Type or paste some text first.', 'error'); return; }
    synth.cancel();
    const voices = synth.getVoices ? synth.getVoices() : [];
    chunks.forEach((chunk, i) => {
      const utter = new SpeechSynthesisUtterance(chunk);
      utter.rate = clamp(Number(val(root, 'rate')) || 1, 0.5, 2);
      utter.pitch = clamp(Number(val(root, 'pitch')) || 1, 0, 2);
      utter.lang = val(root, 'lang') || 'en-GB';
      const voice = voices[Number(val(root, 'voice'))];
      if (voice) utter.voice = voice;
      utter.onstart = () => setPreview(root, `<p>Reading chunk ${i + 1} of ${chunks.length}: “${esc(chunk.slice(0, 90))}${chunk.length > 90 ? '…' : ''}”</p>`);
      if (i === chunks.length - 1) utter.onend = () => setPreview(root, '<p>Finished reading.</p>');
      synth.speak(utter);
    });
    h.setStatus(`Reading ${chunks.length} chunk${chunks.length === 1 ? '' : 's'} aloud.`, 'ok');
  });
  onAction(root, 'pause', () => {
    if (!synth) return;
    if (synth.paused) synth.resume(); else synth.pause();
  });
  onAction(root, 'stop', () => { if (synth) synth.cancel(); setPreview(root, '<p>Stopped.</p>'); });
  // Stop speech when the workspace closes (cleanup runs via mount return).
  ctx.stopSpeech = () => { if (synth) synth.cancel(); };
}

/* ---------- 209 username UI ---------- */
function mountUsername(root, h, uid) {
  root.innerHTML = intro('Fresh usernames and placeholder people names for accounts, games and mock-ups. Generated locally — check availability on the service itself, and never reuse a password as a username.')
    + `<div class="catn-grid-2">`
    + selectIn(uid, 'style', 'Style', [['adjective-noun', 'adjective + noun (swiftfalcon42)'], ['gamer', 'Gamer (SwiftFalcon42)'], ['name', 'First + last name']], 'adjective-noun')
    + numIn(uid, 'count', 'How many', 12, 'min="1" max="100" step="1"')
    + '</div>'
    + `<div class="catn-grid-2">`
    + selectIn(uid, 'separator', 'Separator', [['', 'None'], ['_', 'Underscore _'], ['.', 'Dot .'], ['-', 'Hyphen -']], '')
    + `<div class="field"><label>Options</label><div class="catn-checks">${checkIn('numbers', 'Add a number', true)}</div></div>`
    + '</div>'
    + btnRow(btn('generate', '🎲 Generate', true) + btn('people', '🧑 Placeholder people names'))
    + previewBox('Tap one to copy it')
    + outputBox(uid, 'All names (copy / download)', 8);
  const show = (names) => {
    setOutput(root, names.join('\n'));
    setPreview(root, `<div class="catn-emoji-grid">${names.map((name) =>
      `<button type="button" class="catn-emoji catn-name-chip" data-name="${esc(name)}" aria-label="Copy ${esc(name)}">${esc(name)}</button>`).join('')}</div>`);
    qa(root, '[data-name]').forEach((b) => b.addEventListener('click', () => {
      h.copy(b.dataset.name);
      h.setStatus(`Copied ${b.dataset.name}.`, 'ok');
    }));
  };
  const generate = () => show(generateUsernames({
    style: val(root, 'style'), count: val(root, 'count'),
    numbers: checked(root, 'numbers'), separator: val(root, 'separator'),
  }));
  onAction(root, 'generate', generate);
  onAction(root, 'people', () => show(generatePeopleNames(val(root, 'count'))));
  onInput(root, generate);
  generate();
}

/* ---------- 210 unit price UI ---------- */
function mountUnitPrice(root, h, uid) {
  root.innerHTML = intro('Which pack is actually cheaper? One item per line: Name, price, quantity, unit (g, kg, oz, lb, ml, l or item). Everything is compared per 100 g / 100 ml / item.')
    + areaIn(uid, 'input', 'Items to compare', 'Small rice bag, 1.40, 500, g\nBig rice bag, 2.50, 1000, g\nFamily rice sack, 6.49, 2.5, kg', 5, 'spellcheck="false"')
    + previewBox('Verdict')
    + outputBox(uid, 'Comparison (copy / download)', 6);
  const run = () => {
    try {
      const items = parseUnitPriceLines(val(root, 'input'));
      if (!items.length) {
        setPreview(root, '<p class="muted">Add at least two items to compare.</p>');
        setOutput(root, '');
        return;
      }
      const { rows, family } = compareUnitPrices(items);
      const perLabel = family === 'count' ? 'per item' : family === 'weight' ? 'per 100 g' : 'per 100 ml';
      const lines = rows.map((r) => `${r.isBest ? '★ BEST ' : '      '}${r.label}: £${r.price.toFixed(2)} for ${r.qty} ${r.unit} = £${r.per100.toFixed(3)} ${perLabel}`
        + (r.isBest ? '' : ` (${r.percentMore.toFixed(1)}% more per unit)`));
      setOutput(root, lines.join('\n'));
      const best = rows.find((r) => r.isBest);
      setPreview(root, `<p><strong>★ ${esc(best.label)}</strong> is cheapest at £${best.per100.toFixed(3)} ${perLabel}.</p>`
        + `<div class="catn-table-wrap"><table class="catn-table"><tbody>${rows.map((r) =>
          `<tr><td>${r.isBest ? '★ ' : ''}${esc(r.label)}</td><td>£${r.price.toFixed(2)}</td><td>${r.qty} ${esc(r.unit)}</td><td>£${r.per100.toFixed(3)} ${perLabel}</td></tr>`).join('')}</tbody></table></div>`);
    } catch (err) {
      setPreview(root, `<p class="error">${esc(err.message)}</p>`);
      setOutput(root, '');
    }
  };
  onInput(root, run);
  run();
}

/* ---------- 211 markdown table UI ---------- */
function mountMdTable(root, h, uid) {
  root.innerHTML = intro('Paste rows (comma, tab or pipe separated — straight from a spreadsheet works), first row becomes the header, and get a clean Markdown table. Pipes inside cells are escaped for you.')
    + areaIn(uid, 'input', 'Rows (first row = headers)', 'Name, Price, Stock\nApples, 1.20, 40\nPears, 1.50, 25', 6, 'spellcheck="false"')
    + `<div class="catn-grid-2">`
    + selectIn(uid, 'align', 'Column alignment', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], 'left')
    + selectIn(uid, 'delimiter', 'Separator', [['auto', 'Auto-detect'], [',', 'Comma ,'], ['\t', 'Tab'], ['|', 'Pipe |']], 'auto')
    + '</div>'
    + previewBox('Preview')
    + outputBox(uid, 'Markdown table (copy / download)', 8, 'table.md');
  const run = () => {
    const { headers, rows } = parseTableInput(val(root, 'input'), val(root, 'delimiter'));
    if (!headers.length) {
      setPreview(root, '<p class="muted">Paste some rows above.</p>');
      setOutput(root, '');
      return;
    }
    const aligns = headers.map(() => val(root, 'align'));
    setOutput(root, buildMarkdownTable(headers, rows, aligns));
    setPreview(root, `<div class="catn-table-wrap"><table class="catn-table"><thead><tr>${headers.map((c) =>
      `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) =>
      `<tr>${headers.map((_, i) => `<td>${esc(r[i] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      + `<p class="muted small">${rows.length} data row${rows.length === 1 ? '' : 's'} × ${headers.length} columns.</p>`);
  };
  onInput(root, run);
  run();
}

const MOUNTERS = {
  'ascii-banner-generator': mountBanner,
  'emoji-and-symbol-picker': mountEmoji,
  'drawing-board-whiteboard': mountDrawing,
  'reaction-time-test': mountReaction,
  'og-social-share-image-generator': mountOg,
  'docx-text-extractor': mountDocx,
  'xlsx-to-csv-extractor': mountXlsx,
  'image-grid-splitter': mountGrid,
  'text-to-speech-reader': mountTts,
  'username-and-name-generator': mountUsername,
  'unit-price-comparison-calculator': mountUnitPrice,
  'markdown-table-builder': mountMdTable,
};

export function mountCatN(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-n-${mountSeq}`;
  const ctx = makeCtx();
  root.dataset.toolId = id;
  try {
    mounter(root, h, uid, ctx);
    h.setStatus('Live — runs entirely on this device. Nothing is uploaded.', 'ok');
  } catch (err) {
    root.innerHTML = `<p class="error">This tool failed to start (${esc(err?.message || 'unknown error')}).</p>`;
    h.setStatus('Tool failed to start.', 'error');
  }
  return () => { ctx.stopSpeech?.(); ctx.cleanup(); root.innerHTML = ''; };
}
