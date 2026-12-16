// Category G tools (89-100) Timers, Device Testers & Scratchpad for
// vorhand.co.uk. Vanilla ES module: no external dependencies, no network
// requests, and no dynamic code execution. Pure functions are DOM-free and
// node-testable; mountCatG builds the UI. Microphone/camera are only ever
// requested from an explicit button click, tracks are stopped on stop/close,
// and nothing is uploaded — all processing happens on this device. The
// scratchpad (100) saves only to this browser's localStorage.

export const CAT_G_IDS = [
  'spin-the-wheel-coin-flip-and-rpg-dice-roller',
  'pomodoro-timer-and-web-audio-focus-noise',
  'stopwatch-multi-timer-and-interval-hiit-timer',
  'dead-pixel-refresh-rate-hz-and-screen-uniformity-tester',
  'microphone-tester-and-real-time-audio-visualizer',
  'speaker-left-right-stereo-and-tone-generator',
  'webcam-mirror-and-framing-check',
  'keyboard-keycode-and-ghosting-nkro-tester',
  'mouse-polling-rate-and-click-speed-cps-tester',
  'typing-speed-wpm-and-accuracy-test',
  'qr-code-scanner-webcam-and-image-upload',
  'quick-scratchpad-and-markdown-notepad',
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const escapeHtmlG = esc;
const num = (v, label = 'Value') => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a number.`);
  return n;
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ================= 89. Wheel / coin / dice (pure) ================= */

// Uniform integer in [0, maxExclusive) via crypto.getRandomValues with
// rejection sampling (no modulo bias). Falls back to Math.random only when
// Web Crypto is unavailable.
export function cryptoRandomInt(maxExclusive) {
  const max = Number(maxExclusive);
  if (!Number.isInteger(max) || max <= 0 || max > 4294967296) {
    throw new Error('maxExclusive must be an integer between 1 and 4294967296.');
  }
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const limit = Math.floor(4294967296 / max) * max;
    const buf = new Uint32Array(1);
    let x = 0;
    do {
      cryptoObj.getRandomValues(buf);
      x = buf[0];
    } while (x >= limit);
    return x % max;
  }
  return Math.floor(Math.random() * max);
}
const random01 = () => cryptoRandomInt(1000000) / 1000000;

// One entry per line: "label", "label | 3", "label *3" or "label: 3".
export function parseWheelEntries(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const entries = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    let label = line;
    let weight = 1;
    let m = line.match(/^(.*?)\s*\|\s*(\d+(?:\.\d+)?)\s*$/)
      || line.match(/^(.*?)\s*\*\s*(\d+(?:\.\d+)?)\s*$/)
      || line.match(/^(.*?)\s*:\s*(\d+(?:\.\d+)?)\s*$/);
    if (m && m[1].trim()) {
      label = m[1].trim();
      weight = Number(m[2]);
    }
    if (!label) throw new Error('Wheel entry label cannot be empty.');
    if (!Number.isFinite(weight) || weight <= 0) {
      throw new Error(`Weight for "${label}" must be a positive number.`);
    }
    entries.push({ label, weight });
  }
  if (!entries.length) throw new Error('Add at least one wheel entry (one per line).');
  return entries;
}

// Deterministic given rand01 in [0, 1). Returns the chosen entry object.
export function pickWeighted(entries, rand01) {
  if (!Array.isArray(entries) || !entries.length) throw new Error('No entries to pick from.');
  const norm = entries.map((e) => (typeof e === 'string'
    ? { label: e, weight: 1 }
    : { label: String(e?.label ?? ''), weight: Number(e?.weight ?? 1) }));
  norm.forEach((e) => {
    if (!Number.isFinite(e.weight) || e.weight <= 0) throw new Error('Entry weights must be positive numbers.');
  });
  const r = rand01 == null ? random01() : num(rand01, 'rand01');
  if (r < 0 || r >= 1) throw new Error('rand01 must be in [0, 1).');
  const total = norm.reduce((a, e) => a + e.weight, 0);
  let needle = r * total;
  for (let i = 0; i < norm.length; i += 1) {
    needle -= norm[i].weight;
    if (needle < 0) return entries[i] && typeof entries[i] === 'object' ? entries[i] : norm[i];
  }
  const last = entries[entries.length - 1];
  return last && typeof last === 'object' ? last : norm[norm.length - 1];
}

export function rollDice(sides, count = 1, randFn) {
  const s = Number(sides);
  const c = Number(count);
  if (!Number.isInteger(s) || s < 2 || s > 1000) throw new Error('Dice sides must be an integer between 2 and 1000.');
  if (!Number.isInteger(c) || c < 1 || c > 100) throw new Error('Dice count must be an integer between 1 and 100.');
  const rolls = [];
  for (let i = 0; i < c; i += 1) {
    if (typeof randFn === 'function') {
      const r = Number(randFn());
      if (!Number.isFinite(r)) throw new Error('randFn must return a number in [0, 1).');
      rolls.push(clamp(Math.floor(r * s) + 1, 1, s));
    } else {
      rolls.push(cryptoRandomInt(s) + 1);
    }
  }
  return rolls;
}

export function flipCoin(rand01) {
  const r = rand01 == null ? random01() : num(rand01, 'rand01');
  if (r < 0 || r >= 1) throw new Error('rand01 must be in [0, 1).');
  return r < 0.5 ? 'Heads' : 'Tails';
}

/* ================= 90/91. Pomodoro, timers, HIIT (pure) ================= */

export function pomodoroPlan(opts = {}) {
  const workMin = num(opts.workMin ?? 25, 'Work minutes');
  const breakMin = num(opts.breakMin ?? 5, 'Break minutes');
  const longBreakMin = num(opts.longBreakMin ?? 15, 'Long break minutes');
  const cycles = Number(opts.cycles ?? 4);
  if (workMin <= 0 || workMin > 600) throw new Error('Work minutes must be between 1 and 600.');
  if (breakMin < 0 || breakMin > 600) throw new Error('Break minutes must be between 0 and 600.');
  if (longBreakMin < 0 || longBreakMin > 600) throw new Error('Long break minutes must be between 0 and 600.');
  if (!Number.isInteger(cycles) || cycles < 1 || cycles > 100) throw new Error('Cycles must be an integer between 1 and 100.');
  const phases = [];
  for (let i = 1; i <= cycles; i += 1) {
    phases.push({ type: 'work', minutes: workMin });
    if (i < cycles) { if (breakMin > 0) phases.push({ type: 'break', minutes: breakMin }); }
    else if (longBreakMin > 0) phases.push({ type: 'long-break', minutes: longBreakMin });
  }
  return phases;
}

export function formatDurationMs(ms) {
  const totalSec = Math.floor(Math.max(0, Number(ms) || 0) / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const ss = String(s).padStart(2, '0');
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}`;
  return `${String(m).padStart(2, '0')}:${ss}`;
}

export function timerRemaining(endAt, now = Date.now()) {
  return Math.max(0, (Number(endAt) || 0) - (Number(now) || 0));
}

export function stopwatchElapsed(startAt, now = Date.now(), accumulated = 0) {
  const acc = Math.max(0, Number(accumulated) || 0);
  if (startAt == null) return acc;
  return acc + Math.max(0, (Number(now) || 0) - (Number(startAt) || 0));
}

export function hiitPlan(opts = {}) {
  const workSec = num(opts.workSec ?? 40, 'Work seconds');
  const restSec = num(opts.restSec ?? 20, 'Rest seconds');
  const rounds = Number(opts.rounds ?? 8);
  if (workSec <= 0 || workSec > 3600) throw new Error('Work seconds must be between 1 and 3600.');
  if (restSec < 0 || restSec > 3600) throw new Error('Rest seconds must be between 0 and 3600.');
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 1000) throw new Error('Rounds must be an integer between 1 and 1000.');
  const phases = [];
  for (let i = 1; i <= rounds; i += 1) {
    phases.push({ type: 'work', seconds: workSec });
    if (i < rounds && restSec > 0) phases.push({ type: 'rest', seconds: restSec });
  }
  return phases;
}

// Generated noise samples (pure, node-testable). type: white | pink | brown.
export function noiseSamples(type = 'white', length = 44100, randFn) {
  const n = clamp(Math.floor(Number(length) || 0), 0, 44100 * 10);
  const rand = typeof randFn === 'function' ? randFn : Math.random;
  const out = new Float32Array(n);
  if (type === 'pink') {
    let b0 = 0; let b1 = 0; let b2 = 0; let b3 = 0; let b4 = 0; let b5 = 0; let b6 = 0;
    for (let i = 0; i < n; i += 1) {
      const white = rand() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
  } else if (type === 'brown') {
    let last = 0;
    for (let i = 0; i < n; i += 1) {
      const white = rand() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      out[i] = last * 3.5;
    }
  } else if (type === 'white') {
    for (let i = 0; i < n; i += 1) out[i] = rand() * 2 - 1;
  } else {
    throw new Error(`Unknown noise type "${type}" (use white, pink or brown).`);
  }
  let peak = 0;
  for (let i = 0; i < n; i += 1) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 1) for (let i = 0; i < n; i += 1) out[i] /= peak;
  return out;
}

/* ================= 92/97. Refresh rate & polling (pure) ================= */

function intervalStats(timestamps, maxGapMs) {
  const ts = (Array.isArray(timestamps) ? timestamps : []).map(Number).filter(Number.isFinite);
  const diffs = [];
  for (let i = 1; i < ts.length; i += 1) {
    const d = ts[i] - ts[i - 1];
    if (d > 0 && d <= maxGapMs) diffs.push(d);
  }
  if (!diffs.length) return { hz: 0, avgMs: 0, minMs: 0, maxMs: 0, jitterMs: 0, count: 0 };
  const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const variance = diffs.reduce((a, d) => a + (d - avg) * (d - avg), 0) / diffs.length;
  return {
    hz: avg > 0 ? 1000 / avg : 0,
    avgMs: avg,
    minMs: Math.min(...diffs),
    maxMs: Math.max(...diffs),
    jitterMs: Math.sqrt(variance),
    count: diffs.length,
  };
}

// From requestAnimationFrame timestamps. Gaps over 250ms (tab switch, jank)
// are ignored so they do not drag the estimate down.
export function estimateHz(frameTimestamps) {
  const s = intervalStats(frameTimestamps, 250);
  return {
    hz: s.hz, fps: s.hz, avgMs: s.avgMs, minMs: s.minMs,
    maxMs: s.maxMs, jitterMs: s.jitterMs, count: s.count,
  };
}

// From pointermove event timestamps. Browsers may coalesce events, so this
// is an estimate of delivered events/sec, not a true hardware polling rate.
export function pollingRate(timestamps) {
  const s = intervalStats(timestamps, 250);
  return { hz: s.hz, avgMs: s.avgMs, count: s.count };
}

export function cpsCalc(clicks, seconds) {
  const c = num(clicks, 'Clicks');
  const s = num(seconds, 'Seconds');
  if (c < 0) throw new Error('Clicks cannot be negative.');
  if (s <= 0) throw new Error('Seconds must be greater than 0.');
  return c / s;
}

/* ================= 94. Tone helpers (pure) ================= */

export function clampTone(freq) {
  const f = Number(freq);
  if (!Number.isFinite(f)) throw new Error('Frequency must be a number.');
  return clamp(f, 20, 20000);
}

export function stereoPanValue(side) {
  if (typeof side === 'number') return clamp(side, -1, 1);
  const s = String(side ?? '').trim().toLowerCase();
  if (s === 'left' || s === 'l') return -1;
  if (s === 'right' || s === 'r') return 1;
  if (s === 'both' || s === 'center' || s === 'centre' || s === 'mono') return 0;
  throw new Error(`Unknown side "${side}" (use left, right or both).`);
}

/* ================= 96. Keyboard tracker (pure) ================= */

export function createKeyTracker() {
  const pressedOrder = [];
  const pressedSet = new Set();
  const events = [];
  let maxSim = 0;
  return {
    down(code) {
      const c = String(code ?? '');
      if (!c || pressedSet.has(c)) return false;
      pressedSet.add(c);
      pressedOrder.push(c);
      maxSim = Math.max(maxSim, pressedSet.size);
      events.push({ code: c, action: 'down' });
      return true;
    },
    up(code) {
      const c = String(code ?? '');
      if (!c || !pressedSet.has(c)) return false;
      pressedSet.delete(c);
      const i = pressedOrder.indexOf(c);
      if (i >= 0) pressedOrder.splice(i, 1);
      events.push({ code: c, action: 'up' });
      return true;
    },
    pressed() { return [...pressedOrder]; },
    isDown(code) { return pressedSet.has(String(code ?? '')); },
    maxSimultaneous() { return maxSim; },
    history() { return events.map((e) => ({ ...e })); },
    reset() {
      pressedOrder.length = 0;
      pressedSet.clear();
      events.length = 0;
      maxSim = 0;
    },
  };
}

/* ================= 98. Typing test (pure) ================= */

export const TYPING_WORDS = [
  'the', 'of', 'and', 'a', 'to', 'in', 'is', 'you', 'that', 'it',
  'he', 'was', 'for', 'on', 'are', 'as', 'with', 'his', 'they', 'at',
  'be', 'this', 'have', 'from', 'or', 'one', 'had', 'by', 'word', 'but',
  'not', 'what', 'all', 'were', 'we', 'when', 'your', 'can', 'said', 'there',
  'use', 'an', 'each', 'which', 'she', 'do', 'how', 'their', 'will', 'up',
  'other', 'about', 'out', 'many', 'then', 'them', 'these', 'so', 'some', 'her',
  'would', 'make', 'like', 'him', 'into', 'time', 'has', 'look', 'two', 'more',
  'write', 'go', 'see', 'number', 'no', 'way', 'could', 'people', 'my', 'than',
  'first', 'water', 'been', 'call', 'who', 'oil', 'its', 'now', 'find', 'long',
  'down', 'day', 'did', 'get', 'come', 'made', 'may', 'part', 'over', 'new',
  'sound', 'take', 'only', 'little', 'work', 'know', 'place', 'year', 'live', 'me',
  'back', 'give', 'most', 'very', 'after', 'thing', 'our', 'just', 'name', 'good',
  'sentence', 'man', 'think', 'say', 'great', 'where', 'help', 'through', 'much', 'before',
  'line', 'right', 'too', 'mean', 'old', 'any', 'same', 'tell', 'boy', 'follow',
  'came', 'want', 'show', 'also', 'around', 'form', 'three', 'small', 'set', 'put',
];

export function typingPrompt(wordCount = 25, randFn) {
  const n = clamp(Math.floor(Number(wordCount) || 25), 1, 500);
  const words = [];
  let prev = '';
  for (let i = 0; i < n; i += 1) {
    let w = '';
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const idx = typeof randFn === 'function'
        ? clamp(Math.floor(Number(randFn()) * TYPING_WORDS.length), 0, TYPING_WORDS.length - 1)
        : cryptoRandomInt(TYPING_WORDS.length);
      w = TYPING_WORDS[idx];
      if (w !== prev || attempt === 7) break;
    }
    words.push(w);
    prev = w;
  }
  return words.join(' ');
}

export function typingScore(opts = {}) {
  const typed = String(opts.typed ?? '');
  const target = String(opts.target ?? '');
  const seconds = Number(opts.seconds ?? 0);
  let correct = 0;
  const limit = Math.min(typed.length, target.length);
  for (let i = 0; i < limit; i += 1) if (typed[i] === target[i]) correct += 1;
  const minutes = seconds > 0 ? seconds / 60 : 0;
  return {
    wpm: minutes > 0 ? (correct / 5) / minutes : 0,
    rawWpm: minutes > 0 ? (typed.length / 5) / minutes : 0,
    accuracy: typed.length ? (correct / typed.length) * 100 : 100,
    correctChars: correct,
    typedChars: typed.length,
  };
}

/* ================= 100. Scratchpad model + markdown (pure) ================= */

export function createScratchpadState() {
  return {
    tabs: [{ id: 'tab-1', title: 'Untitled 1', text: '' }],
    activeId: 'tab-1',
    nextId: 2,
  };
}

function ensureScratchpad(state) {
  if (!state || typeof state !== 'object' || !Array.isArray(state.tabs) || !state.tabs.length) {
    throw new Error('Invalid scratchpad state.');
  }
  return state;
}

export function addTab(state, title) {
  ensureScratchpad(state);
  let n = Number.isInteger(state.nextId) && state.nextId > 0 ? state.nextId : state.tabs.length + 1;
  let id = `tab-${n}`;
  while (state.tabs.some((t) => t.id === id)) { n += 1; id = `tab-${n}`; }
  state.nextId = n + 1;
  const tab = {
    id,
    title: String(title ?? '').trim() || `Untitled ${n}`,
    text: '',
  };
  state.tabs.push(tab);
  state.activeId = id;
  return state;
}

export function renameTab(state, id, title) {
  ensureScratchpad(state);
  const tab = state.tabs.find((t) => t.id === id);
  if (!tab) throw new Error(`Unknown tab "${id}".`);
  const clean = String(title ?? '').trim();
  if (clean) tab.title = clean.slice(0, 120);
  return state;
}

export function deleteTab(state, id) {
  ensureScratchpad(state);
  if (state.tabs.length <= 1) return state; // always keep at least one tab
  const i = state.tabs.findIndex((t) => t.id === id);
  if (i < 0) return state;
  state.tabs.splice(i, 1);
  if (state.activeId === id) {
    state.activeId = state.tabs[Math.min(i, state.tabs.length - 1)].id;
  }
  return state;
}

export function updateTab(state, id, text) {
  ensureScratchpad(state);
  const tab = state.tabs.find((t) => t.id === id);
  if (!tab) throw new Error(`Unknown tab "${id}".`);
  tab.text = String(text ?? '');
  return state;
}

export function scratchpadStats(text) {
  const t = String(text ?? '');
  return {
    words: t.trim() ? t.trim().split(/\s+/).length : 0,
    chars: t.length,
    lines: t ? t.split('\n').length : 0,
  };
}

export function serializeScratchpad(state) {
  ensureScratchpad(state);
  return JSON.stringify({
    tabs: state.tabs.map((t) => ({ id: t.id, title: t.title, text: t.text })),
    activeId: state.activeId,
    nextId: state.nextId,
  });
}

// Robust: any malformed input yields a fresh state rather than throwing.
export function deserializeScratchpad(json) {
  try {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    if (!data || !Array.isArray(data.tabs) || !data.tabs.length) return createScratchpadState();
    const seen = new Set();
    const tabs = [];
    let maxNum = 0;
    data.tabs.forEach((t, i) => {
      if (!t || typeof t !== 'object') return;
      let id = String(t.id ?? '');
      if (!id || seen.has(id)) id = `tab-restored-${i + 1}`;
      seen.add(id);
      const m = id.match(/^tab-(\d+)$/);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
      tabs.push({
        id,
        title: String(t.title ?? '').trim() || `Untitled ${i + 1}`,
        text: String(t.text ?? ''),
      });
    });
    if (!tabs.length) return createScratchpadState();
    const activeId = tabs.some((t) => t.id === data.activeId) ? data.activeId : tabs[0].id;
    const nextId = Math.max(
      Number.isInteger(data.nextId) ? data.nextId : 0,
      maxNum + 1,
      tabs.length + 1,
    );
    return { tabs, activeId, nextId };
  } catch {
    return createScratchpadState();
  }
}

// Small sanitised markdown -> HTML. Escapes everything first, then applies
// headings, bold/italic/strikethrough, inline + fenced code, http(s) links,
// lists, blockquotes and horizontal rules. No raw HTML ever passes through.
export function markdownToHtmlG(md) {
  const source = String(md ?? '');
  const codeBlocks = [];
  const withoutBlocks = source.replace(/```[^\n]*\n([\s\S]*?)(?:```|$)/g, (whole, code) => {
    codeBlocks.push(`<pre style="overflow:auto;padding:.75rem;border:1px solid var(--line,#2a3a32);border-radius:10px"><code>${esc(code.replace(/\n$/, ''))}</code></pre>`);
    return `\n\u0000${codeBlocks.length - 1}\u0000\n`;
  });
  const inline = (text) => {
    const spans = [];
    let s = esc(text).replace(/`([^`]+)`/g, (whole, code) => {
      spans.push(`<code>${code}</code>`);
      return `\u0001${spans.length - 1}\u0001`;
    });
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      (whole, label, url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_]+)__/g, '<strong>$1</strong>')
      .replace(/~~([^~]+)~~/g, '<del>$1</del>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      .replace(/(^|[^A-Za-z0-9])_([^_\n]+)_/g, '$1<em>$2</em>');
    return s.replace(/\u0001(\d+)\u0001/g, (whole, i) => spans[Number(i)] ?? '');
  };
  const lines = withoutBlocks.split(/\r?\n/);
  const html = [];
  let listType = null;
  let para = [];
  const flushPara = () => {
    if (para.length) { html.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; }
  };
  const closeList = () => {
    if (listType) { html.push(listType === 'ol' ? '</ol>' : '</ul>'); listType = null; }
  };
  for (const line of lines) {
    const blockRef = line.trim().match(/^\u0000(\d+)\u0000$/);
    if (blockRef) { flushPara(); closeList(); html.push(codeBlocks[Number(blockRef[1])] ?? ''); continue; }
    if (!line.trim()) { flushPara(); closeList(); continue; }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushPara(); closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${inline(heading[2].trim())}</h${level}>`);
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { flushPara(); closeList(); html.push('<hr>'); continue; }
    const quote = line.match(/^\s*>\s?(.*)$/);
    if (quote) {
      flushPara(); closeList();
      html.push(`<blockquote style="margin:.5rem 0;padding:.25rem .75rem;border-left:3px solid var(--line,#2a3a32)">${inline(quote[1])}</blockquote>`);
      continue;
    }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      flushPara();
      const want = ul ? 'ul' : 'ol';
      if (listType !== want) { closeList(); html.push(`<${want}>`); listType = want; }
      html.push(`<li>${inline((ul || ol)[1])}</li>`);
      continue;
    }
    closeList();
    para.push(line.trim());
  }
  flushPara();
  closeList();
  return html.join('\n');
}

/* ================= 99. QR payload parsing (pure) ================= */

function unescapeQrField(v) {
  return String(v ?? '').replace(/\\([\\;,:"])/g, '$1');
}

export function parseQrPayload(text) {
  const raw = String(text ?? '');
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    let host = '';
    try { host = new URL(trimmed).host; } catch { host = ''; }
    return { type: 'url', raw, url: trimmed, host };
  }
  if (/^WIFI:/i.test(trimmed)) {
    const fields = {};
    const body = trimmed.slice(5);
    let key = '';
    let value = '';
    let inValue = false;
    const flush = () => { if (key) fields[key.toUpperCase()] = unescapeQrField(value); key = ''; value = ''; inValue = false; };
    for (let i = 0; i < body.length; i += 1) {
      const ch = body[i];
      if (ch === '\\' && i + 1 < body.length) {
        if (inValue) value += ch + body[i + 1]; else key += body[i + 1];
        i += 1;
      } else if (ch === ':' && !inValue) inValue = true;
      else if (ch === ';') flush();
      else if (inValue) value += ch;
      else key += ch;
    }
    flush();
    return {
      type: 'wifi', raw,
      ssid: fields.S || '',
      password: fields.P || '',
      security: fields.T || 'nopass',
      hidden: /^true$/i.test(fields.H || ''),
    };
  }
  if (/^mailto:/i.test(trimmed)) {
    const rest = trimmed.slice(7);
    const [addressPart, query = ''] = rest.split('?');
    const params = new URLSearchParams(query);
    const address = decodeURIComponent(addressPart || '');
    return {
      type: 'mailto', raw, address, email: address,
      subject: params.get('subject') || '', body: params.get('body') || '',
    };
  }
  if (/^tel:/i.test(trimmed)) {
    const number = trimmed.slice(4).trim();
    return { type: 'tel', raw, number, phone: number };
  }
  if (/^geo:/i.test(trimmed)) {
    const m = trimmed.slice(4).match(/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(-?\d+(?:\.\d+)?))?/);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      return {
        type: 'geo', raw, lat, lng, latitude: lat, longitude: lng,
        altitude: m[3] != null ? Number(m[3]) : null,
      };
    }
    return { type: 'text', raw, text: raw };
  }
  if (/^(?:sms|smsto):/i.test(trimmed)) {
    const rest = trimmed.replace(/^(?:sms|smsto):/i, '');
    if (/^smsto:/i.test(trimmed)) {
      const idx = rest.indexOf(':');
      const number = idx >= 0 ? rest.slice(0, idx) : rest;
      const body = idx >= 0 ? rest.slice(idx + 1) : '';
      return { type: 'sms', raw, number, phone: number, body, message: body };
    }
    const [numberPart, query = ''] = rest.split('?');
    const params = new URLSearchParams(query);
    const body = params.get('body') || '';
    return { type: 'sms', raw, number: numberPart, phone: numberPart, body, message: body };
  }
  return { type: 'text', raw, text: raw };
}

/* ================= 99. QR decoder (pure, from scratch) =================
   Genuine fallback decoder used when BarcodeDetector is unavailable:
   grayscale -> adaptive/Otsu threshold -> finder-pattern detection
   (1:1:3:1:1 run ratios with vertical cross-check) -> alignment-pattern
   refinement -> perspective (homography) sampling -> format-information
   BCH matching -> codeword extraction + de-interleaving -> Reed-Solomon
   error correction (PGZ locator + Vandermonde magnitudes, verified by
   syndrome) -> segment decoding (numeric / alphanumeric / byte / ECI).
   Returns the decoded string, or null when no valid QR code is found.
   It never invents a result: RS syndrome must verify after correction. */

const QR_ECC_PER_BLOCK_G = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
const QR_NUM_BLOCKS_G = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 38, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};
const QR_FORMAT_BITS_G = { L: 1, M: 0, Q: 3, H: 2 };
const GF_EXP_G = new Uint8Array(512);
const GF_LOG_G = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP_G[i] = x; GF_LOG_G[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP_G[i] = GF_EXP_G[i - 255];
})();
const gfMulG = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP_G[GF_LOG_G[a] + GF_LOG_G[b]]);
const gfDivG = (a, b) => (a === 0 ? 0 : GF_EXP_G[(GF_LOG_G[a] - GF_LOG_G[b] + 255) % 255]);
const gfPowG = (a, p) => (a === 0 ? 0 : GF_EXP_G[(GF_LOG_G[a] * p) % 255]);

function gfSolve(matrix, rhs) {
  const n = rhs.length;
  const a = matrix.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < n; col += 1) {
    let pivot = -1;
    for (let r = col; r < n; r += 1) if (a[r][col] !== 0) { pivot = r; break; }
    if (pivot < 0) return null;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const inv = gfDivG(1, a[col][col]);
    for (let j = col; j <= n; j += 1) a[col][j] = gfMulG(a[col][j], inv);
    for (let r = 0; r < n; r += 1) {
      if (r !== col && a[r][col] !== 0) {
        const factor = a[r][col];
        for (let j = col; j <= n; j += 1) a[r][j] ^= gfMulG(factor, a[col][j]);
      }
    }
  }
  return a.map((row) => row[n]);
}

function rsSyndromes(codewords, ecCount) {
  const synd = [];
  for (let i = 0; i < ecCount; i += 1) {
    const x = GF_EXP_G[i]; // alpha^i, generator roots start at alpha^0
    let acc = 0;
    for (const cw of codewords) acc = gfMulG(acc, x) ^ cw;
    synd.push(acc);
  }
  return synd;
}

// Correct one RS block in place-copy; returns corrected array or null.
function rsCorrect(block, ecCount) {
  const synd = rsSyndromes(block, ecCount);
  if (synd.every((s) => s === 0)) return [...block];
  const n = block.length;
  for (let t = Math.floor(ecCount / 2); t >= 1; t -= 1) {
    // Solve sum_j lambda_j * s_{i-j} = s_i for i = t..2t-1.
    const matrix = [];
    const rhs = [];
    for (let i = t; i < 2 * t; i += 1) {
      const row = [];
      for (let j = 1; j <= t; j += 1) row.push(synd[i - j]);
      matrix.push(row);
      rhs.push(synd[i]);
    }
    const lambda = gfSolve(matrix, rhs);
    if (!lambda) continue;
    // Roots of 1 + lambda_1 x + ... + lambda_t x^t at x = alpha^-e.
    const positions = [];
    for (let e = 0; e < n; e += 1) {
      const x = GF_EXP_G[(255 - (e % 255)) % 255];
      let acc = 1;
      let xPow = 1;
      for (let j = 0; j < t; j += 1) {
        xPow = gfMulG(xPow, x);
        acc ^= gfMulG(lambda[j], xPow);
      }
      if (acc === 0) positions.push(n - 1 - e);
    }
    if (positions.length !== t) continue;
    // Magnitudes: s_i = sum_k Y_k * X_k^i, X_k = alpha^(n-1-p_k).
    const vMatrix = [];
    for (let i = 0; i < t; i += 1) {
      vMatrix.push(positions.map((p) => gfPowG(GF_EXP_G[(n - 1 - p) % 255], i)));
    }
    const magnitudes = gfSolve(vMatrix, synd.slice(0, t));
    if (!magnitudes) continue;
    const corrected = [...block];
    positions.forEach((p, k) => { corrected[p] ^= magnitudes[k]; });
    if (rsSyndromes(corrected, ecCount).every((s) => s === 0)) return corrected;
  }
  return null;
}

function qrRawModulesG(version) {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

function qrAlignmentPosG(version, size) {
  if (version === 1) return [];
  const num = Math.floor(version / 7) + 2;
  const last = size - 7;
  const step = Math.round((last - 6) / (num - 1) / 2) * 2;
  const positions = [6];
  for (let i = num - 2; i >= 0; i -= 1) positions.push(last - i * step);
  return positions;
}

function qrFunctionMap(size, version) {
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));
  const mark = (x, y) => { if (x >= 0 && x < size && y >= 0 && y < size) isFunc[y][x] = true; };
  for (let i = 0; i < size; i += 1) { mark(i, 6); mark(6, i); }
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy += 1) for (let dx = -4; dx <= 4; dx += 1) mark(cx + dx, cy + dy);
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const align = qrAlignmentPosG(version, size);
  for (const y of align) {
    for (const x of align) {
      const corner = (x === align[0] && y === align[0])
        || (x === align[0] && y === align[align.length - 1])
        || (x === align[align.length - 1] && y === align[0]);
      if (corner) continue;
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) mark(x + dx, y + dy);
    }
  }
  for (let i = 0; i <= 5; i += 1) mark(8, i);
  mark(8, 7); mark(8, 8); mark(7, 8);
  for (let i = 0; i <= 5; i += 1) mark(i, 8);
  for (let i = 0; i < 8; i += 1) mark(size - 1 - i, 8);
  for (let i = 0; i < 8; i += 1) mark(8, size - 1 - i);
  if (version >= 7) {
    for (let i = 0; i < 18; i += 1) {
      mark(Math.floor(i / 3), size - 11 + (i % 3));
      mark(size - 11 + (i % 3), Math.floor(i / 3));
    }
  }
  return isFunc;
}

function qrFormatValue(ecc, mask) {
  const data = (QR_FORMAT_BITS_G[ecc] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

function qrReadFormat(modules, size) {
  const get = (x, y) => (modules[y][x] ? 1 : 0);
  let bits1 = 0;
  for (let i = 0; i <= 5; i += 1) bits1 |= get(8, i) << i;
  bits1 |= get(8, 7) << 6;
  bits1 |= get(8, 8) << 7;
  bits1 |= get(7, 8) << 8;
  for (let i = 9; i < 15; i += 1) bits1 |= get(14 - i, 8) << i;
  let bits2 = 0;
  for (let i = 0; i < 8; i += 1) bits2 |= get(size - 1 - i, 8) << i;
  for (let i = 8; i < 15; i += 1) bits2 |= get(8, size - 15 + i) << i;
  let best = null;
  for (const ecc of ['L', 'M', 'Q', 'H']) {
    for (let mask = 0; mask < 8; mask += 1) {
      const value = qrFormatValue(ecc, mask);
      for (const bits of [bits1, bits2]) {
        let diff = bits ^ value;
        let dist = 0;
        while (diff) { dist += diff & 1; diff >>>= 1; }
        if (!best || dist < best.dist) best = { ecc, mask, dist };
      }
    }
  }
  return best && best.dist <= 3 ? best : null;
}

function qrMaskBitG(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: { const p = x * y; return (p % 2) + (p % 3) === 0; }
    case 6: { const p = x * y; return ((p % 2) + (p % 3)) % 2 === 0; }
    case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return false;
  }
}

const QR_ALPHANUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
function qrDecodeSegments(dataCodewords, version) {
  const totalBits = dataCodewords.length * 8;
  let pos = 0;
  const read = (len) => {
    if (pos + len > totalBits) throw new Error('Truncated QR data.');
    let v = 0;
    for (let i = 0; i < len; i += 1) {
      v = (v << 1) | ((dataCodewords[(pos + i) >>> 3] >>> (7 - ((pos + i) & 7))) & 1);
    }
    pos += len;
    return v;
  };
  const group = version <= 9 ? 0 : version <= 26 ? 1 : 2;
  const countBits = { 1: [10, 12, 14], 2: [9, 11, 13], 4: [8, 16, 16], 8: [8, 10, 12] };
  let out = '';
  const byteChunks = [];
  const flushBytes = () => {
    if (byteChunks.length) {
      out += new TextDecoder('utf-8').decode(new Uint8Array(byteChunks));
      byteChunks.length = 0;
    }
  };
  while (totalBits - pos >= 4) {
    const mode = read(4);
    if (mode === 0) break;
    if (mode === 7) { // ECI
      const first = read(8);
      if ((first & 0x80) !== 0) {
        if ((first & 0xc0) === 0x80) read(8);
        else read(16);
      }
      continue;
    }
    if (mode === 3) { read(16); continue; } // structured append header
    if (mode === 5 || mode === 9) continue; // FNC1
    if (!countBits[mode]) throw new Error(`Unsupported QR segment mode ${mode}.`);
    const count = read(countBits[mode][group]);
    if (mode === 1) {
      flushBytes();
      let remaining = count;
      while (remaining >= 3) { out += String(read(10)).padStart(3, '0'); remaining -= 3; }
      if (remaining === 2) out += String(read(7)).padStart(2, '0');
      else if (remaining === 1) out += String(read(4));
    } else if (mode === 2) {
      flushBytes();
      let remaining = count;
      while (remaining >= 2) {
        const v = read(11);
        out += QR_ALPHANUM[Math.floor(v / 45)] + QR_ALPHANUM[v % 45];
        remaining -= 2;
      }
      if (remaining === 1) out += QR_ALPHANUM[read(6)];
    } else if (mode === 4) {
      for (let i = 0; i < count; i += 1) byteChunks.push(read(8));
    } else if (mode === 8) { // kanji: map back to Shift_JIS bytes, best effort
      flushBytes();
      const sjis = [];
      for (let i = 0; i < count; i += 1) {
        const v = read(13);
        let code = (Math.floor(v / 0xc0) << 8) | (v % 0xc0);
        code += code < 0x1f00 ? 0x8100 : 0xc100;
        sjis.push(code >>> 8, code & 0xff);
      }
      try { out += new TextDecoder('shift-jis').decode(new Uint8Array(sjis)); }
      catch { out += '�'.repeat(count); }
    }
  }
  flushBytes();
  return out;
}

// Decode a sampled module grid (boolean[y][x], true = dark). Null on failure.
function qrDecodeModules(modules) {
  const size = modules.length;
  if (!size || (size - 17) % 4 !== 0) return null;
  const version = (size - 17) / 4;
  if (version < 1 || version > 40) return null;
  const format = qrReadFormat(modules, size);
  if (!format) return null;
  const isFunc = qrFunctionMap(size, version);
  const totalCodewords = Math.floor(qrRawModulesG(version) / 8);
  const bits = [];
  for (let right = size - 1; right >= 1 && bits.length < totalCodewords * 8; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunc[y][x]) {
          let dark = modules[y][x];
          if (qrMaskBitG(format.mask, x, y)) dark = !dark;
          bits.push(dark ? 1 : 0);
        }
      }
    }
  }
  const codewords = [];
  for (let i = 0; i + 8 <= bits.length && codewords.length < totalCodewords; i += 8) {
    codewords.push(bits.slice(i, i + 8).reduce((acc, b) => (acc << 1) | b, 0));
  }
  if (codewords.length < totalCodewords) return null;
  // De-interleave into blocks.
  const numBlocks = QR_NUM_BLOCKS_G[format.ecc][version];
  const ecPerBlock = QR_ECC_PER_BLOCK_G[format.ecc][version];
  const numShort = numBlocks - (totalCodewords % numBlocks);
  const shortLen = Math.floor(totalCodewords / numBlocks);
  const blocks = Array.from({ length: numBlocks }, (unused, bi) =>
    new Array(shortLen + (bi >= numShort ? 1 : 0)).fill(0));
  let idx = 0;
  const maxLen = shortLen + 1;
  for (let i = 0; i < maxLen; i += 1) {
    for (let bi = 0; bi < numBlocks; bi += 1) {
      if (i === shortLen - ecPerBlock && bi < numShort) continue;
      if (i < blocks[bi].length && idx < codewords.length) {
        blocks[bi][i] = codewords[idx];
        idx += 1;
      }
    }
  }
  const dataCodewords = [];
  for (let bi = 0; bi < numBlocks; bi += 1) {
    const corrected = rsCorrect(blocks[bi], ecPerBlock);
    if (!corrected) return null;
    const dataLen = blocks[bi].length - ecPerBlock;
    dataCodewords.push(...corrected.slice(0, dataLen));
  }
  try {
    const text = qrDecodeSegments(dataCodewords, version);
    return text === '' ? null : text;
  } catch {
    return null;
  }
}

function qrBinarize(gray, width, height, mode, invert) {
  const dark = new Uint8Array(width * height);
  if (mode === 'otsu') {
    const hist = new Array(256).fill(0);
    for (let i = 0; i < gray.length; i += 1) hist[gray[i]] += 1;
    const total = gray.length;
    let sum = 0;
    for (let i = 0; i < 256; i += 1) sum += i * hist[i];
    let sumB = 0; let wB = 0; let bestVar = -1; let threshold = 127;
    for (let t = 0; t < 256; t += 1) {
      wB += hist[t];
      if (!wB) continue;
      const wF = total - wB;
      if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > bestVar) { bestVar = between; threshold = t; }
    }
    for (let i = 0; i < gray.length; i += 1) {
      dark[i] = (gray[i] <= threshold) !== invert ? 1 : 0;
    }
    return dark;
  }
  // Adaptive mean threshold via integral image.
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let rowSum = 0;
    for (let x = 0; x < width; x += 1) {
      rowSum += gray[y * width + x];
      integral[(y + 1) * (width + 1) + x + 1] = integral[y * (width + 1) + x + 1] + rowSum;
    }
  }
  const radius = clamp(Math.round(Math.min(width, height) / 16), 8, 48);
  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum = integral[(y1 + 1) * (width + 1) + x1 + 1]
        - integral[y0 * (width + 1) + x1 + 1]
        - integral[(y1 + 1) * (width + 1) + x0]
        + integral[y0 * (width + 1) + x0];
      const mean = sum / area;
      dark[y * width + x] = (gray[y * width + x] < mean * 0.88) !== invert ? 1 : 0;
    }
  }
  return dark;
}

function qrCheckRunRatio(counts) {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total < 7) return 0;
  const unit = total / 7;
  const tol = unit * 0.65;
  if (Math.abs(counts[0] - unit) >= tol) return 0;
  if (Math.abs(counts[1] - unit) >= tol) return 0;
  if (Math.abs(counts[2] - 3 * unit) >= 3 * tol) return 0;
  if (Math.abs(counts[3] - unit) >= tol) return 0;
  if (Math.abs(counts[4] - unit) >= tol) return 0;
  return unit;
}

// Scan one line (row or column) through (fixed, varying) for a finder
// pattern containing position `through`; returns {center, unit} or null.
function qrCrossCheck(dark, width, height, fixed, through, horizontal) {
  const limit = horizontal ? width : height;
  const at = (i) => (horizontal ? dark[fixed * width + i] : dark[i * width + fixed]);
  const centerIdx = clamp(Math.round(through), 0, limit - 1);
  if (!at(centerIdx)) return null;
  // Expand to run boundaries around the centre dark run.
  let counts = [0, 0, 0, 0, 0];
  let i = centerIdx;
  while (i >= 0 && at(i)) { counts[2] += 1; i -= 1; }
  const centerStart = i + 1;
  i = centerIdx + 1;
  while (i < limit && at(i)) { counts[2] += 1; i += 1; }
  let pos = centerStart - 1;
  while (pos >= 0 && !at(pos)) { counts[1] += 1; pos -= 1; }
  while (pos >= 0 && at(pos)) { counts[0] += 1; pos -= 1; }
  const start = pos + 1;
  pos = centerStart + counts[2];
  while (pos < limit && !at(pos)) { counts[3] += 1; pos += 1; }
  while (pos < limit && at(pos)) { counts[4] += 1; pos += 1; }
  if (counts.some((c) => c === 0)) return null;
  const unit = qrCheckRunRatio(counts);
  if (!unit) return null;
  return { center: start + counts[0] + counts[1] + counts[2] / 2, unit };
}

function qrFindFinderCenters(dark, width, height) {
  const candidates = [];
  for (let y = 0; y < height; y += 1) {
    const runs = [];
    let runDark = dark[y * width] === 1;
    let runStart = 0;
    for (let x = 1; x <= width; x += 1) {
      const isDark = x < width && dark[y * width + x] === 1;
      if (x === width || isDark !== runDark) {
        runs.push({ dark: runDark, start: runStart, len: x - runStart });
        runDark = isDark;
        runStart = x;
      }
    }
    for (let r = 0; r + 4 < runs.length; r += 1) {
      if (!runs[r].dark) continue;
      const counts = runs.slice(r, r + 5).map((run) => run.len);
      const unit = qrCheckRunRatio(counts);
      if (!unit) continue;
      const cx = runs[r].start + counts[0] + counts[1] + counts[2] / 2;
      const vertical = qrCrossCheck(dark, width, height, clamp(Math.round(cx), 0, width - 1), y, false);
      if (!vertical) continue;
      const cy = vertical.center;
      const horizontal = qrCrossCheck(dark, width, height, clamp(Math.round(cy), 0, height - 1), cx, true);
      if (!horizontal) continue;
      candidates.push({
        x: horizontal.center, y: cy,
        module: (unit + vertical.unit + horizontal.unit) / 3,
      });
    }
  }
  // Cluster nearby candidates.
  const clusters = [];
  for (const cand of candidates) {
    let found = null;
    for (const cluster of clusters) {
      const dist = Math.hypot(cluster.x - cand.x, cluster.y - cand.y);
      if (dist <= Math.max(3, cluster.module * 1.6)) { found = cluster; break; }
    }
    if (found) {
      const n = found.count;
      found.x = (found.x * n + cand.x) / (n + 1);
      found.y = (found.y * n + cand.y) / (n + 1);
      found.module = (found.module * n + cand.module) / (n + 1);
      found.count = n + 1;
    } else {
      clusters.push({ ...cand, count: 1 });
    }
  }
  clusters.sort((a, b) => b.count - a.count);
  const strong = clusters.filter((c) => c.count >= 2);
  return (strong.length >= 3 ? strong : clusters).slice(0, 14);
}

function solveLinear(matrix, rhs) {
  const n = rhs.length;
  const a = matrix.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    }
    if (Math.abs(a[pivot][col]) < 1e-12) return null;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const div = a[col][col];
    for (let j = col; j <= n; j += 1) a[col][j] /= div;
    for (let r = 0; r < n; r += 1) {
      if (r !== col && a[r][col] !== 0) {
        const factor = a[r][col];
        for (let j = col; j <= n; j += 1) a[r][j] -= factor * a[col][j];
      }
    }
  }
  return a.map((row) => row[n]);
}

// Homography mapping module coords -> image coords from 4 correspondences.
function qrHomography(src, dst) {
  const matrix = [];
  const rhs = [];
  for (let i = 0; i < 4; i += 1) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    matrix.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    rhs.push(u);
    matrix.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    rhs.push(v);
  }
  const h = solveLinear(matrix, rhs);
  if (!h) return null;
  return (x, y) => {
    const denom = h[6] * x + h[7] * y + 1;
    return { x: (h[0] * x + h[1] * y + h[2]) / denom, y: (h[3] * x + h[4] * y + h[5]) / denom };
  };
}

function qrTryTriple(dark, width, height, tl, tr, bl) {
  const legX = Math.hypot(tr.x - tl.x, tr.y - tl.y);
  const legY = Math.hypot(bl.x - tl.x, bl.y - tl.y);
  const module = (tl.module + tr.module + bl.module) / 3;
  if (!(module > 0)) return null;
  const estSize = (legX + legY) / 2 / module + 7;
  const version = Math.round((estSize - 17) / 4);
  if (version < 1 || version > 40) return null;
  const size = version * 4 + 17;
  if (Math.abs(estSize - size) > 3.2) return null;
  const ex = { x: (tr.x - tl.x) / (size - 7), y: (tr.y - tl.y) / (size - 7) };
  const ey = { x: (bl.x - tl.x) / (size - 7), y: (bl.y - tl.y) / (size - 7) };
  const affine = (mx, my) => ({
    x: tl.x + ex.x * (mx - 3.5) + ey.x * (my - 3.5),
    y: tl.y + ex.y * (mx - 3.5) + ey.y * (my - 3.5),
  });
  const sampleDark = (px, py) => {
    const x = Math.round(px);
    const y = Math.round(py);
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    return dark[y * width + x] === 1;
  };
  let fourthSrc = { x: size - 3.5, y: size - 3.5 };
  let fourthDst = affine(fourthSrc.x, fourthSrc.y);
  if (version >= 2) {
    // Refine using the bottom-right alignment pattern (5x5 template search).
    const alignCenter = size - 6.5;
    const expected = affine(alignCenter, alignCenter);
    let bestScore = -1;
    let bestEffective = -Infinity;
    let bestPoint = null;
    const step = Math.max(0.5, module / 3);
    const radius = module * 2.5;
    for (let dy = -radius; dy <= radius; dy += step) {
      for (let dx = -radius; dx <= radius; dx += step) {
        const cx = expected.x + dx;
        const cy = expected.y + dy;
        let score = 0;
        for (let my = -2; my <= 2; my += 1) {
          for (let mx = -2; mx <= 2; mx += 1) {
            const wantDark = Math.max(Math.abs(mx), Math.abs(my)) !== 1;
            const px = cx + ex.x * mx + ey.x * my;
            const py = cy + ex.y * mx + ey.y * my;
            if (sampleDark(px, py) === wantDark) score += 1;
          }
        }
        // Tie-break toward the expected position: surrounding data can
        // occasionally match the 5x5 template at a wrong offset.
        const effective = score * 10 - Math.hypot(dx, dy) / module;
        if (effective > bestEffective) {
          bestEffective = effective; bestScore = score; bestPoint = { x: cx, y: cy };
        }
      }
    }
    if (bestPoint && bestScore >= 18) {
      fourthSrc = { x: alignCenter, y: alignCenter };
      fourthDst = bestPoint;
    }
  }
  const project = qrHomography(
    [{ x: 3.5, y: 3.5 }, { x: size - 3.5, y: 3.5 }, { x: 3.5, y: size - 3.5 }, fourthSrc],
    [{ x: tl.x, y: tl.y }, { x: tr.x, y: tr.y }, { x: bl.x, y: bl.y }, fourthDst],
  );
  if (!project) return null;
  const modules = [];
  for (let my = 0; my < size; my += 1) {
    const row = [];
    for (let mx = 0; mx < size; mx += 1) {
      const p = project(mx + 0.5, my + 0.5);
      // Majority of a small cross around the centre for robustness.
      const off = module * 0.18;
      let votes = 0;
      const points = [[0, 0], [off, 0], [-off, 0], [0, off], [0, -off]];
      for (const [ox, oy] of points) if (sampleDark(p.x + ox, p.y + oy)) votes += 1;
      row.push(votes >= 3);
    }
    modules.push(row);
  }
  const direct = qrDecodeModules(modules);
  if (direct) return direct;
  // Mirrored (front-camera / through-glass) fallback: transpose the grid.
  const transposed = modules[0].map((unused, x) => modules.map((row) => row[x]));
  return qrDecodeModules(transposed);
}

function qrDecodeBinary(dark, width, height) {
  const centers = qrFindFinderCenters(dark, width, height);
  if (centers.length < 3) return null;
  const triples = [];
  for (let i = 0; i < centers.length; i += 1) {
    for (let j = i + 1; j < centers.length; j += 1) {
      for (let k = j + 1; k < centers.length; k += 1) {
        const pts = [centers[i], centers[j], centers[k]];
        const dists = [
          { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), a: 0, b: 1, c: 2 },
          { d: Math.hypot(pts[0].x - pts[2].x, pts[0].y - pts[2].y), a: 0, b: 2, c: 1 },
          { d: Math.hypot(pts[1].x - pts[2].x, pts[1].y - pts[2].y), a: 1, b: 2, c: 0 },
        ].sort((p, q) => p.d - q.d);
        const [d1, d2, d3] = dists;
        if (d1.d < 10) continue;
        if (d2.d / d1.d > 1.45) continue;
        const hypRatio = d3.d / d1.d;
        if (hypRatio < 1.12 || hypRatio > 1.78) continue;
        const modules = pts.map((p) => p.module);
        if (Math.max(...modules) / Math.min(...modules) > 1.7) continue;
        const tl = pts[d3.c];
        const pA = pts[d3.a];
        const pB = pts[d3.b];
        const cross = (pA.x - tl.x) * (pB.y - tl.y) - (pA.y - tl.y) * (pB.x - tl.x);
        const tr = cross > 0 ? pA : pB;
        const bl = cross > 0 ? pB : pA;
        triples.push({ tl, tr, bl, score: tl.count + tr.count + bl.count });
      }
    }
  }
  triples.sort((a, b) => b.score - a.score);
  for (const triple of triples.slice(0, 24)) {
    const result = qrTryTriple(dark, width, height, triple.tl, triple.tr, triple.bl);
    if (result) return result;
  }
  return null;
}

// imageData: { data: Uint8ClampedArray (RGBA), width, height }.
// Returns decoded text or null. Large images are downsampled for speed.
export function decodeQrFromImageData(imageData) {
  try {
    if (!imageData || !imageData.data) return null;
    const srcW = Math.floor(Number(imageData.width));
    const srcH = Math.floor(Number(imageData.height));
    if (!(srcW > 0) || !(srcH > 0) || imageData.data.length < srcW * srcH * 4) return null;
    const maxDim = 1000;
    const stride = Math.max(1, Math.ceil(Math.max(srcW, srcH) / maxDim));
    const width = Math.floor(srcW / stride);
    const height = Math.floor(srcH / stride);
    if (width < 21 || height < 21) return null;
    const gray = new Uint8Array(width * height);
    const data = imageData.data;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = ((y * stride) * srcW + x * stride) * 4;
        const alpha = data[i + 3] / 255;
        const r = data[i] * alpha + 255 * (1 - alpha);
        const g = data[i + 1] * alpha + 255 * (1 - alpha);
        const b = data[i + 2] * alpha + 255 * (1 - alpha);
        gray[y * width + x] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      }
    }
    const attempts = [
      ['adaptive', false],
      ['otsu', false],
      ['adaptive', true],
    ];
    for (const [mode, invert] of attempts) {
      const dark = qrBinarize(gray, width, height, mode, invert);
      const result = qrDecodeBinary(dark, width, height);
      if (result) return result;
    }
    return null;
  } catch {
    return null;
  }
}

/* ---------------- UI helpers (same patterns as Categories B-F) ---------------- */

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
const numIn = (uid, key, label, value, extra = 'step="any"') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`);
function selectIn(uid, key, label, options, value) {
  const opts = options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return field(uid, key, label, `<select id="${uid}-${key}" class="select" data-field="${key}">${opts}</select>`);
}
const checkIn = (key, label, checked = false) =>
  `<label class="check"><input type="checkbox" data-field="${key}"${checked ? ' checked' : ''}> ${esc(label)}</label>`;
const areaIn = (uid, key, label, value = '', rows = 8) => field(uid, key, label,
  `<textarea id="${uid}-${key}" class="textarea" data-field="${key}" rows="${rows}" spellcheck="false">${esc(value)}</textarea>`);
const outputBox = (uid, label = 'Output', rows = 10, filename = '') => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output${filename ? ` data-filename="${esc(filename)}"` : ''} rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const statsBox = () => '<div class="stats" data-stats style="margin:.75rem 0"></div>';
const previewBox = (label = 'Preview') => `<div class="field"><label>${esc(label)}</label>`
  + '<div data-preview style="border:1px solid var(--line,#2a3a32);border-radius:14px;padding:1rem;overflow:auto"></div></div>';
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
  + `<thead><tr>${heads.map((h) => `<th style="text-align:left;padding:.4rem;border-bottom:1px solid var(--line,#2a3a32)">${esc(h)}</th>`).join('')}</tr></thead>`
  + `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td style="padding:.4rem;border-bottom:1px solid var(--line,#2a3a32)">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const grid2 = (left, right) => `<div class="tool-grid" style="align-items:start"><section>${left}</section><section>${right}</section></div>`;

// Cleanup scope: every timer / rAF / listener / stream registered here is
// stopped when the tool unmounts.
function makeScope() {
  const cleanups = [];
  let disposed = false;
  return {
    add(fn) { if (disposed) { try { fn(); } catch { /* ignore */ } } else cleanups.push(fn); return fn; },
    on(el, event, fn, opts) {
      if (!el) return () => {};
      el.addEventListener(event, fn, opts);
      const off = () => el.removeEventListener(event, fn, opts);
      cleanups.push(off);
      return off;
    },
    interval(fn, ms) {
      const id = setInterval(fn, ms);
      const stop = () => clearInterval(id);
      cleanups.push(stop);
      return stop;
    },
    timeout(fn, ms) {
      const id = setTimeout(fn, ms);
      const stop = () => clearTimeout(id);
      cleanups.push(stop);
      return stop;
    },
    raf(fn) {
      const id = requestAnimationFrame(fn);
      const stop = () => cancelAnimationFrame(id);
      cleanups.push(stop);
      return stop;
    },
    get disposed() { return disposed; },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (let i = cleanups.length - 1; i >= 0; i -= 1) {
        try { cleanups[i](); } catch { /* ignore */ }
      }
      cleanups.length = 0;
    },
  };
}

function downloadBlob(scope, filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  scope.timeout(() => URL.revokeObjectURL(url), 4000);
}

function mediaErrorMessage(err, kind) {
  const name = err?.name || '';
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return `${kind} needs a secure context (https or localhost). This page is not one, so the browser blocks access.`;
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return `${kind} permission was denied. Allow access in the browser site settings, then try again.`;
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return `No ${kind.toLowerCase()} was found on this device.`;
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return `The ${kind.toLowerCase()} is busy or could not be started — another app may be using it.`;
  }
  if (name === 'OverconstrainedError') return `No ${kind.toLowerCase()} matches the requested settings.`;
  return `${kind} could not be started: ${err?.message || err || 'unknown error'}`;
}

// Lazy WebAudio context, closed on cleanup. Chime = short two-tone beep.
function makeAudio(scope) {
  let ctx = null;
  const ensure = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('Web Audio is not supported in this browser.');
      ctx = new AC();
      scope.add(() => { try { ctx.close(); } catch { /* ignore */ } });
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const chime = (freq = 880, seconds = 0.35) => {
    try {
      const ac = ensure();
      [freq, freq * 1.5].forEach((f, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        const start = ac.currentTime + i * 0.16;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
        osc.connect(gain).connect(ac.destination);
        osc.start(start);
        osc.stop(start + seconds + 0.05);
      });
    } catch { /* audio is best-effort for timer alerts */ }
  };
  return { ensure, chime, get ctx() { return ctx; } };
}

const bigDisplay = (id, text) =>
  `<div id="${id}" aria-live="polite" style="font-size:clamp(2.2rem,9vw,3.6rem);font-weight:750;text-align:center;font-variant-numeric:tabular-nums;line-height:1.1;margin:.5rem 0">${esc(text)}</div>`;
const progressBar = (id) =>
  `<div style="height:12px;border:1px solid var(--line,#2a3a32);border-radius:999px;overflow:hidden;margin:.5rem 0" role="progressbar" aria-label="Progress"><div id="${id}" style="height:100%;width:0%;background:var(--green,#22c55e);transition:width .2s linear"></div></div>`;

/* --- mounters --- */

function mountWheel(root, helpers, uid) {
  const scope = makeScope();
  const history = [];
  let rotation = 0;
  let spinning = false;
  root.innerHTML = intro('Spin a weighted wheel, flip a coin or roll RPG dice. Randomness uses crypto.getRandomValues with rejection sampling — no modulo bias, nothing uploaded.')
    + grid2(
      areaIn(uid, 'entries', 'Wheel entries — one per line ("label", "label | 3" or "label *3" for weight)',
        'Pizza\nSushi | 2\nBurger\nSalad *1\nCurry', 7)
      + checkIn('weighted', 'Use weights (segment size ∝ weight)', true)
      + btnRow(btn('spin', 'Spin the wheel', true) + btn('coin', 'Flip coin'))
      + selectIn(uid, 'sides', 'Die', [['4', 'd4'], ['6', 'd6'], ['8', 'd8'], ['10', 'd10'],
        ['12', 'd12'], ['20', 'd20'], ['100', 'd100']], '20')
      + numIn(uid, 'count', 'Number of dice', 1, 'step="1" min="1" max="100"')
      + numIn(uid, 'modifier', 'Modifier (+/−)', 0, 'step="1"')
      + btnRow(btn('roll', 'Roll dice', true) + btn('clearHistory', 'Clear history')),
      `<div style="text-align:center"><canvas data-wheel width="340" height="340" style="max-width:100%;height:auto" role="img" aria-label="Spinning wheel"></canvas></div>`
      + bigDisplay(`${uid}-result`, '—')
      + statsBox() + outputBox(uid, 'History', 9, 'wheel-coin-dice.txt'));
  const canvas = q(root, '[data-wheel]');
  const resultEl = q(root, `#${uid}-result`);
  const colours = ['#22c55e', '#38bdf8', '#f59e0b', '#f472b6', '#a78bfa', '#34d399', '#f87171', '#facc15'];
  const currentEntries = () => parseWheelEntries(fieldVal(root, 'entries'));
  function drawWheel(entries, rot) {
    const ctx = canvas.getContext('2d');
    const weighted = fieldChecked(root, 'weighted');
    const weights = entries.map((e) => (weighted ? e.weight : 1));
    const total = weights.reduce((a, b) => a + b, 0);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const radius = Math.min(cx, cy) - 8;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let angle = rot;
    entries.forEach((entry, i) => {
      const sweep = (weights[i] / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, angle, angle + sweep);
      ctx.closePath();
      ctx.fillStyle = colours[i % colours.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.35)';
      ctx.stroke();
      if (sweep > 0.12) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle + sweep / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#111827';
        ctx.font = '600 14px system-ui, sans-serif';
        const label = entry.label.length > 18 ? `${entry.label.slice(0, 17)}…` : entry.label;
        ctx.fillText(label, radius - 10, 5);
        ctx.restore();
      }
      angle += sweep;
    });
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();
    // Pointer at top.
    ctx.beginPath();
    ctx.moveTo(cx - 12, 2);
    ctx.lineTo(cx + 12, 2);
    ctx.lineTo(cx, 26);
    ctx.closePath();
    ctx.fillStyle = '#ef4444';
    ctx.fill();
  }
  const refresh = () => {
    try { drawWheel(currentEntries(), rotation); helpers.setStatus('Ready — spin, flip or roll.', 'ok'); }
    catch (e) { helpers.setStatus(e.message, 'error'); }
  };
  const record = (line) => {
    history.unshift(line);
    setOutput(root, history.join('\n'));
  };
  scope.on(q(root, '[data-field="entries"]'), 'input', refresh);
  scope.on(q(root, '[data-field="weighted"]'), 'change', refresh);
  scope.on(q(root, '[data-action="spin"]'), 'click', () => {
    if (spinning) return;
    try {
      const entries = currentEntries();
      const weighted = fieldChecked(root, 'weighted');
      const pickEntries = weighted ? entries : entries.map((e) => ({ label: e.label, weight: 1 }));
      const winner = pickWeighted(pickEntries);
      const winnerIndex = pickEntries.indexOf(winner);
      const weights = pickEntries.map((e) => e.weight);
      const total = weights.reduce((a, b) => a + b, 0);
      let startFrac = 0;
      for (let i = 0; i < winnerIndex; i += 1) startFrac += weights[i] / total;
      const centreFrac = startFrac + (weights[winnerIndex] / total) / 2;
      // Pointer is at -90deg; land the winner centre under it.
      const targetBase = -Math.PI / 2 - centreFrac * Math.PI * 2;
      const twoPi = Math.PI * 2;
      let target = targetBase;
      while (target < rotation + twoPi * 5) target += twoPi;
      const from = rotation;
      const startAt = performance.now();
      const duration = 4200;
      spinning = true;
      resultEl.textContent = 'Spinning…';
      const frame = (now) => {
        if (scope.disposed) return;
        const t = clamp((now - startAt) / duration, 0, 1);
        const eased = 1 - Math.pow(1 - t, 4);
        rotation = from + (target - from) * eased;
        drawWheel(entries, rotation);
        if (t < 1) scope.raf(frame);
        else {
          spinning = false;
          resultEl.textContent = winner.label;
          record(`Wheel: ${winner.label}`);
          setStats(root, [['Winner', winner.label], ['Entries', String(entries.length)],
            ['Chance', `${(weights[winnerIndex] / total * 100).toFixed(1)}%`]]);
          helpers.setStatus(`Wheel landed on ${winner.label}.`, 'ok');
        }
      };
      scope.raf(frame);
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  scope.on(q(root, '[data-action="coin"]'), 'click', () => {
    const result = flipCoin();
    const startAt = performance.now();
    const frame = (now) => {
      if (scope.disposed) return;
      const t = clamp((now - startAt) / 700, 0, 1);
      const squash = Math.abs(Math.cos(t * Math.PI * 6));
      resultEl.style.transform = `scaleX(${0.15 + squash * 0.85})`;
      resultEl.textContent = t < 1 ? '🪙' : (result === 'Heads' ? 'Heads' : 'Tails');
      if (t < 1) scope.raf(frame);
      else {
        resultEl.style.transform = '';
        record(`Coin: ${result}`);
        helpers.setStatus(`Coin flip: ${result}.`, 'ok');
      }
    };
    scope.raf(frame);
  });
  scope.on(q(root, '[data-action="roll"]'), 'click', () => {
    try {
      const sides = fieldNum(root, 'sides', 20);
      const count = fieldNum(root, 'count', 1);
      const modifier = Math.trunc(fieldNum(root, 'modifier', 0));
      const rolls = rollDice(sides, count);
      const sum = rolls.reduce((a, b) => a + b, 0);
      const total = sum + modifier;
      resultEl.textContent = String(total);
      record(`${count}d${sides}${modifier ? (modifier > 0 ? `+${modifier}` : modifier) : ''}: [${rolls.join(', ')}] = ${total}`);
      setStats(root, [['Total', String(total)], ['Dice sum', String(sum)],
        ['Rolls', rolls.join(', ')], ['Min / max', `${Math.min(...rolls)} / ${Math.max(...rolls)}`]]);
      helpers.setStatus(`Rolled ${count}d${sides}: ${total}.`, 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  scope.on(q(root, '[data-action="clearHistory"]'), 'click', () => {
    history.length = 0;
    setOutput(root, '');
    resultEl.textContent = '—';
  });
  refresh();
  return () => scope.dispose();
}

function mountPomodoro(root, helpers, uid) {
  const scope = makeScope();
  const audio = makeAudio(scope);
  let phases = [];
  let phaseIndex = 0;
  let endAt = null;
  let remainingMs = 25 * 60000;
  let running = false;
  let noiseNodes = null;
  root.innerHTML = intro('Focus timer with work / break / long-break cycles, plus generated white, pink or brown noise (Web Audio, made on this device — no audio files, no network).')
    + grid2(
      numIn(uid, 'work', 'Work (minutes)', 25, 'step="any" min="0.1"')
      + numIn(uid, 'break', 'Break (minutes)', 5, 'step="any" min="0"')
      + numIn(uid, 'longBreak', 'Long break (minutes)', 15, 'step="any" min="0"')
      + numIn(uid, 'cycles', 'Cycles before long break', 4, 'step="1" min="1" max="100"')
      + btnRow(btn('startPause', 'Start', true) + btn('skip', 'Skip phase') + btn('reset', 'Reset'))
      + btnRow(btn('notify', 'Enable notifications'))
      + checkIn('keepAwake', 'Keep screen awake while running', false)
      + '<h3>Focus noise</h3>'
      + selectIn(uid, 'noiseType', 'Noise type', [['pink', 'Pink noise'], ['white', 'White noise'], ['brown', 'Brown noise']], 'pink')
      + field(uid, 'volume', 'Noise volume', `<input id="${uid}-volume" class="input" data-field="volume" type="range" min="0" max="100" value="30">`)
      + btnRow(btn('noiseToggle', 'Start noise')),
      bigDisplay(`${uid}-clock`, '25:00')
      + `<p data-phase style="text-align:center;font-weight:650;margin:.25rem 0">Work · cycle 1 of 4</p>`
      + progressBar(`${uid}-progress`)
      + statsBox() + outputBox(uid, 'Session plan', 10, 'pomodoro-plan.txt'));
  const clockEl = q(root, `#${uid}-clock`);
  const phaseEl = q(root, '[data-phase]');
  const progressEl = q(root, `#${uid}-progress`);
  const startBtn = q(root, '[data-action="startPause"]');
  const phaseLabel = (phase, i) => {
    const cycle = Math.floor(i / 2) + 1;
    const totalCycles = Math.max(1, Math.round(phases.length / 2));
    if (phase.type === 'work') return `Work · cycle ${cycle} of ${totalCycles}`;
    if (phase.type === 'long-break') return 'Long break';
    return `Break · after cycle ${cycle}`;
  };
  function rebuildPlan() {
    phases = pomodoroPlan({
      workMin: fieldNum(root, 'work', 25), breakMin: fieldNum(root, 'break', 5),
      longBreakMin: fieldNum(root, 'longBreak', 15), cycles: fieldNum(root, 'cycles', 4),
    });
    phaseIndex = clamp(phaseIndex, 0, phases.length - 1);
    const totalMin = phases.reduce((a, p) => a + p.minutes, 0);
    setOutput(root, phases.map((p, i) => `${i + 1}. ${phaseLabel(p, i)} — ${p.minutes} min`).join('\n')
      + `\n\nTotal: ${totalMin} minutes`);
    setStats(root, [['Phases', String(phases.length)], ['Total', `${totalMin} min`],
      ['Focus time', `${phases.filter((p) => p.type === 'work').reduce((a, p) => a + p.minutes, 0)} min`]]);
  }
  function render() {
    const phase = phases[phaseIndex];
    if (!phase) return;
    const remaining = running && endAt ? timerRemaining(endAt, Date.now()) : remainingMs;
    clockEl.textContent = formatDurationMs(Math.ceil(remaining / 1000) * 1000);
    phaseEl.textContent = phaseLabel(phase, phaseIndex) + (running ? '' : ' (paused)');
    const phaseMs = phase.minutes * 60000;
    progressEl.style.width = `${clamp((1 - remaining / phaseMs) * 100, 0, 100)}%`;
    startBtn.textContent = running ? 'Pause' : (remaining < phaseMs ? 'Resume' : 'Start');
  }
  function advance(manual) {
    phaseIndex += 1;
    if (phaseIndex >= phases.length) {
      running = false;
      endAt = null;
      phaseIndex = 0;
      remainingMs = phases[0].minutes * 60000;
      helpers.setStatus('Pomodoro session complete. Reset to go again.', 'ok');
      setWake(false);
      if (!manual && helpers.alarm) {
        helpers.alarm({ title: '🍅 Pomodoro complete', body: 'All cycles finished. Well done.', style: 'chime' });
      } else if (!manual) notify('Pomodoro complete', 'All cycles finished.');
      render();
      return;
    }
    remainingMs = phases[phaseIndex].minutes * 60000;
    if (running) endAt = Date.now() + remainingMs;
    if (!manual) notify('Pomodoro', `${phaseLabel(phases[phaseIndex], phaseIndex)} started.`);
    render();
  }
  function notify(title, body) {
    if (helpers.notify) { helpers.notify(title, body); return; }
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(title, { body });
      }
    } catch { /* notifications are optional */ }
  }
  let wakeHeld = false;
  const setWake = (on) => {
    if (on && !wakeHeld && fieldChecked(root, 'keepAwake')) {
      wakeHeld = true; helpers.acquireWakeLock?.();
    } else if (!on && wakeHeld) {
      wakeHeld = false; helpers.releaseWakeLock?.();
    }
  };
  scope.add(() => setWake(false));
  const tick = () => {
    if (!running || !endAt) return;
    if (timerRemaining(endAt, Date.now()) <= 0) {
      audio.chime(phases[phaseIndex]?.type === 'work' ? 660 : 880);
      advance(false);
    } else render();
  };
  scope.interval(tick, 200);
  const resetToPlan = () => {
    try {
      rebuildPlan();
      running = false;
      endAt = null;
      phaseIndex = 0;
      remainingMs = phases[0].minutes * 60000;
      render();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  };
  ['work', 'break', 'longBreak', 'cycles'].forEach((key) => {
    scope.on(q(root, `[data-field="${key}"]`), 'change', resetToPlan);
  });
  scope.on(startBtn, 'click', () => {
    try {
      if (!phases.length) rebuildPlan();
      if (running) {
        remainingMs = timerRemaining(endAt, Date.now());
        running = false;
        endAt = null;
        setWake(false);
      } else {
        audio.ensure(); // unlock audio inside the click gesture
        running = true;
        endAt = Date.now() + remainingMs;
        setWake(true);
      }
      render();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  scope.on(q(root, '[data-action="skip"]'), 'click', () => {
    if (!phases.length) rebuildPlan();
    advance(true);
    helpers.setStatus(`Skipped to ${phaseLabel(phases[phaseIndex], phaseIndex)}.`, 'ok');
  });
  scope.on(q(root, '[data-action="reset"]'), 'click', resetToPlan);
  scope.on(q(root, '[data-action="notify"]'), 'click', async () => {
    if (!('Notification' in window)) {
      helpers.setStatus('Notifications are not supported in this browser.', 'error');
      return;
    }
    const permission = await Notification.requestPermission();
    helpers.setStatus(permission === 'granted'
      ? 'Notifications enabled — you will be told when a phase ends.'
      : `Notification permission: ${permission}. The on-screen timer and chime still work.`,
    permission === 'granted' ? 'ok' : 'error');
  });
  const stopNoise = () => {
    if (noiseNodes) {
      try { noiseNodes.source.stop(); } catch { /* already stopped */ }
      try { noiseNodes.source.disconnect(); noiseNodes.gain.disconnect(); } catch { /* ignore */ }
      noiseNodes = null;
    }
    const toggle = q(root, '[data-action="noiseToggle"]');
    if (toggle) toggle.textContent = 'Start noise';
  };
  scope.add(stopNoise);
  scope.on(q(root, '[data-action="noiseToggle"]'), 'click', (event) => {
    try {
      if (noiseNodes) { stopNoise(); helpers.setStatus('Noise stopped.', 'ok'); return; }
      const ac = audio.ensure();
      const type = fieldVal(root, 'noiseType') || 'pink';
      const samples = noiseSamples(type, ac.sampleRate * 4);
      const buffer = ac.createBuffer(1, samples.length, ac.sampleRate);
      buffer.copyToChannel(samples, 0);
      const source = ac.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ac.createGain();
      gain.gain.value = (fieldNum(root, 'volume', 30) / 100) * 0.5;
      source.connect(gain).connect(ac.destination);
      source.start();
      noiseNodes = { source, gain };
      event.currentTarget.textContent = 'Stop noise';
      helpers.setStatus(`${type[0].toUpperCase()}${type.slice(1)} noise playing (generated locally).`, 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  scope.on(q(root, '[data-field="volume"]'), 'input', () => {
    if (noiseNodes) noiseNodes.gain.gain.value = (fieldNum(root, 'volume', 30) / 100) * 0.5;
  });
  scope.on(q(root, '[data-field="noiseType"]'), 'change', () => {
    if (noiseNodes) { stopNoise(); helpers.setStatus('Noise type changed — press Start noise to play it.', 'ok'); }
  });
  resetToPlan();
  return () => scope.dispose();
}

function mountTimers(root, helpers, uid) {
  const scope = makeScope();
  const audio = makeAudio(scope);
  // Stopwatch state
  let swStart = null;
  let swAccumulated = 0;
  let laps = [];
  // Multi timers
  const timers = [];
  let timerSeq = 0;
  // HIIT state
  let hiitPhases = [];
  let hiitIndex = 0;
  let hiitEndAt = null;
  let hiitRemaining = 0;
  let hiitRunning = false;
  root.innerHTML = intro('Stopwatch with laps, several named countdown timers at once, and a HIIT interval timer. All timing is timestamp-based, so it stays accurate even if the tab stutters.')
    + '<h3>Stopwatch</h3>'
    + bigDisplay(`${uid}-sw`, '00:00.0')
    + btnRow(btn('swStartPause', 'Start', true) + btn('swLap', 'Lap') + btn('swReset', 'Reset'))
    + '<div data-laps></div>'
    + '<h3>Countdown timers</h3>'
    + checkIn('keepAwake', 'Keep screen awake while a timer runs', false)
    + grid2(
      textIn(uid, 'timerName', 'Timer name', 'Tea')
      + numIn(uid, 'timerMin', 'Minutes', 3, 'step="1" min="0"')
      + numIn(uid, 'timerSec', 'Seconds', 0, 'step="1" min="0" max="59"')
      + btnRow(btn('addTimer', 'Add timer', true)),
      '<div data-timer-list><p class="muted small">No timers yet — add one.</p></div>')
    + '<h3>HIIT interval timer</h3>'
    + grid2(
      numIn(uid, 'hiitWork', 'Work (seconds)', 40, 'step="1" min="1"')
      + numIn(uid, 'hiitRest', 'Rest (seconds)', 20, 'step="1" min="0"')
      + numIn(uid, 'hiitRounds', 'Rounds', 8, 'step="1" min="1"')
      + btnRow(btn('hiitStartPause', 'Start HIIT', true) + btn('hiitReset', 'Reset HIIT')),
      bigDisplay(`${uid}-hiit`, '00:40')
      + `<p data-hiit-phase style="text-align:center;font-weight:650;margin:.25rem 0">Ready</p>`
      + progressBar(`${uid}-hiit-progress`))
    + statsBox() + outputBox(uid, 'Laps & timers summary', 8, 'timers.txt');
  const swEl = q(root, `#${uid}-sw`);
  const swBtn = q(root, '[data-action="swStartPause"]');
  const formatSw = (ms) => `${formatDurationMs(ms)}.${Math.floor((ms % 1000) / 100)}`;
  const swElapsed = () => stopwatchElapsed(swStart, Date.now(), swAccumulated);
  function renderLaps() {
    const box = q(root, '[data-laps]');
    if (!laps.length) { box.innerHTML = ''; return; }
    const rows = laps.map((lap, i) => [
      String(i + 1), formatSw(lap.split), formatSw(lap.total),
    ]);
    box.innerHTML = tableHtml(['Lap', 'Split', 'Total'], rows);
  }
  function renderSummary() {
    const lines = [];
    laps.forEach((lap, i) => lines.push(`Lap ${i + 1}: split ${formatSw(lap.split)}, total ${formatSw(lap.total)}`));
    timers.forEach((t) => lines.push(`Timer "${t.name}": ${formatDurationMs(t.remaining)} remaining${t.done ? ' (done)' : ''}`));
    setOutput(root, lines.join('\n'));
    setStats(root, [['Laps', String(laps.length)], ['Timers', String(timers.length)],
      ['Timers running', String(timers.filter((t) => t.running).length)]]);
  }
  scope.on(swBtn, 'click', () => {
    if (swStart != null) {
      swAccumulated = swElapsed();
      swStart = null;
      swBtn.textContent = 'Resume';
    } else {
      swStart = Date.now();
      swBtn.textContent = 'Pause';
    }
  });
  scope.on(q(root, '[data-action="swLap"]'), 'click', () => {
    const total = swElapsed();
    if (total <= 0) { helpers.setStatus('Start the stopwatch before taking a lap.', 'error'); return; }
    const prev = laps.length ? laps[laps.length - 1].total : 0;
    laps.push({ split: total - prev, total });
    renderLaps();
    renderSummary();
  });
  scope.on(q(root, '[data-action="swReset"]'), 'click', () => {
    swStart = null;
    swAccumulated = 0;
    laps = [];
    swBtn.textContent = 'Start';
    swEl.textContent = '00:00.0';
    renderLaps();
    renderSummary();
  });
  function renderTimers() {
    const list = q(root, '[data-timer-list]');
    if (!timers.length) {
      list.innerHTML = '<p class="muted small">No timers yet — add one.</p>';
      return;
    }
    list.innerHTML = timers.map((t) => `<div class="row" style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin:.4rem 0">
      <strong>${esc(t.name)}</strong>
      <span data-timer-clock="${t.id}" style="font-variant-numeric:tabular-nums;font-size:1.25rem">${esc(formatDurationMs(Math.ceil(t.remaining / 1000) * 1000))}</span>
      <span class="muted small">${t.done ? 'done' : t.running ? 'running' : 'paused'}</span>
      <button type="button" class="btn btn-ghost" data-timer-toggle="${t.id}">${t.running ? 'Pause' : 'Start'}</button>
      <button type="button" class="btn btn-ghost" data-timer-delete="${t.id}">Delete</button>
    </div>`).join('');
    qa(list, '[data-timer-toggle]').forEach((button) => {
      button.addEventListener('click', () => {
        const timer = timers.find((t) => t.id === Number(button.dataset.timerToggle));
        if (!timer) return;
        if (timer.running) {
          timer.remaining = timerRemaining(timer.endAt, Date.now());
          timer.running = false;
          timer.endAt = null;
        } else {
          if (timer.done || timer.remaining <= 0) { timer.remaining = timer.durationMs; timer.done = false; }
          try { audio.ensure(); } catch { /* chime optional */ }
          timer.running = true;
          timer.endAt = Date.now() + timer.remaining;
        }
        renderTimers();
        renderSummary();
      });
    });
    qa(list, '[data-timer-delete]').forEach((button) => {
      button.addEventListener('click', () => {
        const i = timers.findIndex((t) => t.id === Number(button.dataset.timerDelete));
        if (i >= 0) timers.splice(i, 1);
        renderTimers();
        renderSummary();
      });
    });
  }
  scope.on(q(root, '[data-action="addTimer"]'), 'click', () => {
    const name = fieldVal(root, 'timerName').trim() || `Timer ${timerSeq + 1}`;
    const durationMs = (fieldNum(root, 'timerMin', 0) * 60 + fieldNum(root, 'timerSec', 0)) * 1000;
    if (!(durationMs > 0)) { helpers.setStatus('Give the timer a duration above zero.', 'error'); return; }
    timerSeq += 1;
    timers.push({
      id: timerSeq, name, durationMs, remaining: durationMs,
      endAt: null, running: false, done: false,
    });
    renderTimers();
    renderSummary();
    helpers.setStatus(`Timer "${name}" added — press its Start button.`, 'ok');
  });
  // HIIT
  const hiitEl = q(root, `#${uid}-hiit`);
  const hiitPhaseEl = q(root, '[data-hiit-phase]');
  const hiitProgress = q(root, `#${uid}-hiit-progress`);
  const hiitBtn = q(root, '[data-action="hiitStartPause"]');
  function hiitRound(index) {
    let round = 0;
    for (let i = 0; i <= index && i < hiitPhases.length; i += 1) {
      if (hiitPhases[i].type === 'work') round += 1;
    }
    return round;
  }
  function renderHiit() {
    const phase = hiitPhases[hiitIndex];
    if (!phase) return;
    const remaining = hiitRunning && hiitEndAt ? timerRemaining(hiitEndAt, Date.now()) : hiitRemaining;
    hiitEl.textContent = formatDurationMs(Math.ceil(remaining / 1000) * 1000);
    const rounds = hiitPhases.filter((p) => p.type === 'work').length;
    hiitPhaseEl.textContent = `${phase.type === 'work' ? 'Work' : 'Rest'} · round ${hiitRound(hiitIndex)} of ${rounds}`
      + (hiitRunning ? '' : ' (paused)');
    hiitProgress.style.width = `${clamp((1 - remaining / (phase.seconds * 1000)) * 100, 0, 100)}%`;
    hiitBtn.textContent = hiitRunning ? 'Pause HIIT' : 'Start HIIT';
  }
  function resetHiit() {
    try {
      hiitPhases = hiitPlan({
        workSec: fieldNum(root, 'hiitWork', 40), restSec: fieldNum(root, 'hiitRest', 20),
        rounds: fieldNum(root, 'hiitRounds', 8),
      });
      hiitIndex = 0;
      hiitRunning = false;
      hiitEndAt = null;
      hiitRemaining = hiitPhases[0].seconds * 1000;
      renderHiit();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  }
  ['hiitWork', 'hiitRest', 'hiitRounds'].forEach((key) => {
    scope.on(q(root, `[data-field="${key}"]`), 'change', resetHiit);
  });
  scope.on(hiitBtn, 'click', () => {
    try {
      if (!hiitPhases.length) resetHiit();
      if (hiitRunning) {
        hiitRemaining = timerRemaining(hiitEndAt, Date.now());
        hiitRunning = false;
        hiitEndAt = null;
      } else {
        audio.ensure();
        hiitRunning = true;
        hiitEndAt = Date.now() + hiitRemaining;
      }
      renderHiit();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  scope.on(q(root, '[data-action="hiitReset"]'), 'click', resetHiit);
  scope.interval(() => {
    if (swStart != null) swEl.textContent = formatSw(swElapsed());
    let timersChanged = false;
    timers.forEach((timer) => {
      if (!timer.running) return;
      timer.remaining = timerRemaining(timer.endAt, Date.now());
      const clock = q(root, `[data-timer-clock="${timer.id}"]`);
      if (clock) clock.textContent = formatDurationMs(Math.ceil(timer.remaining / 1000) * 1000);
      if (timer.remaining <= 0) {
        timer.running = false;
        timer.done = true;
        timer.endAt = null;
        timersChanged = true;
        helpers.setStatus(`Timer "${timer.name}" finished.`, 'ok');
        if (helpers.alarm) {
          helpers.alarm({
            title: `⏰ ${timer.name} finished`,
            body: `Your ${timer.name} timer is done.`,
            onSnooze: () => {
              timer.remaining = 60000; timer.durationMs = 60000;
              timer.done = false; timer.running = true;
              timer.endAt = Date.now() + 60000;
              renderTimers(); renderSummary();
            },
          });
        } else {
          audio.chime(990);
          helpers.notify?.(`⏰ ${timer.name} finished`, `Your ${timer.name} timer is done.`);
        }
      }
    });
    if (timersChanged) { renderTimers(); renderSummary(); }
    if (hiitRunning && hiitEndAt) {
      if (timerRemaining(hiitEndAt, Date.now()) <= 0) {
        hiitIndex += 1;
        if (hiitIndex >= hiitPhases.length) {
          hiitRunning = false;
          hiitEndAt = null;
          hiitIndex = 0;
          hiitRemaining = hiitPhases[0].seconds * 1000;
          helpers.setStatus('HIIT workout complete. Well done.', 'ok');
          if (helpers.alarm) {
            helpers.alarm({ title: '🏋️ HIIT complete', body: 'Workout finished. Well done.', style: 'urgent' });
          } else {
            audio.chime(880, 0.6);
            helpers.notify?.('🏋️ HIIT complete', 'Workout finished. Well done.');
          }
        } else {
          hiitRemaining = hiitPhases[hiitIndex].seconds * 1000;
          hiitEndAt = Date.now() + hiitRemaining;
          audio.chime(hiitPhases[hiitIndex].type === 'work' ? 990 : 550);
        }
      }
      renderHiit();
    }
  }, 100);
  resetHiit();
  renderSummary();
  return () => scope.dispose();
}

function mountScreen(root, helpers, uid) {
  const scope = makeScope();
  const patterns = [
    ['Black', '#000000'], ['White', '#ffffff'], ['Red', '#ff0000'], ['Green', '#00ff00'],
    ['Blue', '#0000ff'], ['Cyan', '#00ffff'], ['Magenta', '#ff00ff'], ['Yellow', '#ffff00'],
    ['Grey 25%', '#404040'], ['Grey 50%', '#808080'], ['Grey 75%', '#bfbfbf'],
    ['Horizontal gradient', 'linear-gradient(90deg,#000,#fff)'],
    ['Vertical gradient', 'linear-gradient(180deg,#000,#fff)'],
    ['Colour gradient', 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f)'],
    ['Checkerboard', 'repeating-conic-gradient(#000 0% 25%,#fff 0% 50%) 0 0/48px 48px'],
  ];
  let patternIndex = 0;
  let hzRunning = false;
  let hzStamps = [];
  root.innerHTML = intro('Check for dead/stuck pixels and backlight uniformity with full-screen solid colours and gradients, and estimate your display refresh rate from requestAnimationFrame timing.')
    + '<p class="error" style="margin:.5rem 0"><strong>Photosensitivity warning:</strong> full-screen colours change only when you click or press a key — there is no automatic flashing. Still, stop if bright colours cause discomfort.</p>'
    + `<div data-screen tabindex="0" role="button" aria-label="Test pattern area. Click or use arrow keys to change colour." style="height:280px;border:1px solid var(--line,#2a3a32);border-radius:14px;background:#000;cursor:pointer;display:flex;align-items:flex-end;justify-content:center;padding:.75rem;box-sizing:border-box">
        <span data-screen-label class="chip" style="background:rgba(0,0,0,.55);color:#fff;padding:.25rem .7rem;border-radius:999px">Black — click / space / arrows to change</span>
      </div>`
    + btnRow(btn('prev', '← Previous') + btn('next', 'Next →', true) + btn('fullscreen', 'Go full screen'))
    + '<p class="muted small">In full screen, click or press space / arrow keys to cycle patterns. Press Esc to exit full screen.</p>'
    + '<h3>Refresh rate (Hz) measurement</h3>'
    + '<p class="muted small">Measures the frame rate the browser can deliver (usually your display refresh rate, capped by vsync). Keep this tab focused and visible while measuring.</p>'
    + btnRow(btn('hzStart', 'Start measuring', true) + btn('hzStop', 'Stop'))
    + statsBox() + outputBox(uid, 'Result', 8, 'screen-test.txt');
  const screenEl = q(root, '[data-screen]');
  const labelEl = q(root, '[data-screen-label]');
  function showPattern(index) {
    patternIndex = ((index % patterns.length) + patterns.length) % patterns.length;
    const [name, background] = patterns[patternIndex];
    screenEl.style.background = background;
    labelEl.textContent = `${name} (${patternIndex + 1}/${patterns.length}) — click / space / arrows`;
    setOutput(root, `Pattern: ${name}\nLook for pixels that stay dark, bright or the wrong colour, and for uneven brightness (clouding, vignetting) on the grey and gradient patterns.`);
  }
  const next = () => showPattern(patternIndex + 1);
  const prev = () => showPattern(patternIndex - 1);
  scope.on(screenEl, 'click', next);
  scope.on(q(root, '[data-action="next"]'), 'click', next);
  scope.on(q(root, '[data-action="prev"]'), 'click', prev);
  scope.on(document, 'keydown', (event) => {
    const inFullscreen = document.fullscreenElement === screenEl;
    if (!inFullscreen && document.activeElement !== screenEl) return;
    if (event.key === ' ' || event.key === 'ArrowRight' || event.key === 'Enter') {
      event.preventDefault();
      next();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      prev();
    }
  });
  scope.on(q(root, '[data-action="fullscreen"]'), 'click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await screenEl.requestFullscreen();
    } catch (e) {
      helpers.setStatus(`Full screen was blocked: ${e.message}. The pattern area above still works.`, 'error');
    }
  });
  const onFullscreenChange = () => {
    const inFs = document.fullscreenElement === screenEl;
    screenEl.style.height = inFs ? '100%' : '280px';
    screenEl.style.borderRadius = inFs ? '0' : '14px';
    if (inFs) helpers.setStatus('Full screen — click or press space/arrows to cycle, Esc to exit.', 'ok');
  };
  scope.on(document, 'fullscreenchange', onFullscreenChange);
  scope.add(() => {
    if (document.fullscreenElement === screenEl) document.exitFullscreen().catch(() => {});
  });
  function renderHz(final) {
    const stats = estimateHz(hzStamps);
    setStats(root, [
      ['Refresh rate', stats.hz ? `${stats.hz.toFixed(1)} Hz` : '—'],
      ['Avg frame', stats.avgMs ? `${stats.avgMs.toFixed(2)} ms` : '—'],
      ['Min / max frame', stats.count ? `${stats.minMs.toFixed(2)} / ${stats.maxMs.toFixed(2)} ms` : '—'],
      ['Jitter (σ)', stats.count ? `${stats.jitterMs.toFixed(2)} ms` : '—'],
      ['Frames sampled', String(hzStamps.length)],
    ]);
    if (final) {
      setOutput(root, stats.hz
        ? `Estimated refresh rate: ${stats.hz.toFixed(1)} Hz\nAverage frame time: ${stats.avgMs.toFixed(2)} ms over ${stats.count} intervals\nMin ${stats.minMs.toFixed(2)} ms · Max ${stats.maxMs.toFixed(2)} ms · Jitter σ ${stats.jitterMs.toFixed(2)} ms\n\nNote: browsers sync requestAnimationFrame to the display (vsync), so this estimates the refresh rate the browser sees — a 60Hz result on a 144Hz monitor can mean the OS/browser is set to 60Hz.`
        : 'Not enough frames sampled — keep the tab visible and measure for a few seconds.');
    }
  }
  scope.on(q(root, '[data-action="hzStart"]'), 'click', () => {
    if (hzRunning) return;
    hzRunning = true;
    hzStamps = [];
    helpers.setStatus('Measuring refresh rate — keep this tab focused…', 'ok');
    const frame = (now) => {
      if (!hzRunning || scope.disposed) return;
      hzStamps.push(now);
      if (hzStamps.length % 15 === 0) renderHz(false);
      if (hzStamps.length > 3600) hzStamps.splice(0, hzStamps.length - 3600);
      scope.raf(frame);
    };
    scope.raf(frame);
  });
  scope.on(q(root, '[data-action="hzStop"]'), 'click', () => {
    if (!hzRunning) { helpers.setStatus('Measurement is not running.', 'error'); return; }
    hzRunning = false;
    renderHz(true);
    const stats = estimateHz(hzStamps);
    helpers.setStatus(stats.hz ? `Measured ≈ ${stats.hz.toFixed(1)} Hz.` : 'Not enough frames sampled.', stats.hz ? 'ok' : 'error');
  });
  scope.add(() => { hzRunning = false; });
  showPattern(0);
  renderHz(false);
  return () => scope.dispose();
}

function mountMic(root, helpers, uid) {
  const scope = makeScope();
  const audio = makeAudio(scope);
  let stream = null;
  let analyser = null;
  let rafOn = false;
  let recorder = null;
  let chunks = [];
  let recordingUrl = null;
  root.innerHTML = intro('Test your microphone: live level meter, waveform and frequency spectrum, plus a short recording you can play back and download.')
    + '<p class="muted small"><strong>Privacy:</strong> the microphone is only requested when you press “Start microphone”. Audio is processed and recorded entirely on this device — nothing is uploaded. Press Stop (or leave the tool) to release the microphone.</p>'
    + btnRow(btn('start', 'Start microphone', true) + btn('stop', 'Stop microphone')
      + btn('record', '● Record') + btn('stopRecord', '■ Stop recording'))
    + `<div class="field"><label>Input level</label>
        <div style="height:16px;border:1px solid var(--line,#2a3a32);border-radius:999px;overflow:hidden">
          <div data-level style="height:100%;width:0%;background:linear-gradient(90deg,#22c55e 60%,#f59e0b 82%,#ef4444)"></div>
        </div></div>`
    + grid2(
      `<div class="field"><label>Waveform</label><canvas data-wave width="520" height="160" style="width:100%;height:auto;border:1px solid var(--line,#2a3a32);border-radius:12px"></canvas></div>`,
      `<div class="field"><label>Spectrum</label><canvas data-spectrum width="520" height="160" style="width:100%;height:auto;border:1px solid var(--line,#2a3a32);border-radius:12px"></canvas></div>`)
    + `<div class="field"><label for="${uid}-playback">Recording playback</label>
        <audio id="${uid}-playback" data-playback controls style="width:100%"></audio></div>`
    + btnRow(btn('downloadRec', 'Download recording'))
    + statsBox() + outputBox(uid, 'Microphone status', 7, 'microphone-test.txt');
  const levelEl = q(root, '[data-level]');
  const waveCanvas = q(root, '[data-wave]');
  const spectrumCanvas = q(root, '[data-spectrum]');
  const playback = q(root, '[data-playback]');
  function stopStream() {
    rafOn = false;
    if (recorder && recorder.state !== 'inactive') { try { recorder.stop(); } catch { /* ignore */ } }
    recorder = null;
    if (stream) { stream.getTracks().forEach((track) => track.stop()); stream = null; }
    analyser = null;
    levelEl.style.width = '0%';
  }
  scope.add(stopStream);
  scope.add(() => { if (recordingUrl) URL.revokeObjectURL(recordingUrl); });
  function draw() {
    if (!rafOn || !analyser || scope.disposed) return;
    const timeData = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(timeData);
    let sumSquares = 0;
    let peak = 0;
    for (const v of timeData) {
      const centred = (v - 128) / 128;
      sumSquares += centred * centred;
      peak = Math.max(peak, Math.abs(centred));
    }
    const rms = Math.sqrt(sumSquares / timeData.length);
    levelEl.style.width = `${clamp(rms * 220, 0, 100)}%`;
    const db = rms > 0 ? 20 * Math.log10(rms) : -Infinity;
    setStats(root, [['Level (RMS)', rms.toFixed(3)],
      ['Level', Number.isFinite(db) ? `${db.toFixed(1)} dBFS` : 'silent'],
      ['Peak', peak.toFixed(3)], ['Sample rate', audio.ctx ? `${audio.ctx.sampleRate} Hz` : '—']]);
    const wctx = waveCanvas.getContext('2d');
    wctx.clearRect(0, 0, waveCanvas.width, waveCanvas.height);
    wctx.strokeStyle = '#38bdf8';
    wctx.lineWidth = 2;
    wctx.beginPath();
    const step = Math.max(1, Math.floor(timeData.length / waveCanvas.width));
    for (let x = 0; x < waveCanvas.width; x += 1) {
      const v = timeData[x * step] / 255;
      const y = v * waveCanvas.height;
      if (x === 0) wctx.moveTo(x, y); else wctx.lineTo(x, y);
    }
    wctx.stroke();
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(freqData);
    const sctx = spectrumCanvas.getContext('2d');
    sctx.clearRect(0, 0, spectrumCanvas.width, spectrumCanvas.height);
    sctx.fillStyle = '#22c55e';
    const bars = 64;
    const barWidth = spectrumCanvas.width / bars;
    for (let i = 0; i < bars; i += 1) {
      const bin = Math.floor(Math.pow(i / bars, 1.6) * freqData.length * 0.85);
      const h = (freqData[bin] / 255) * spectrumCanvas.height;
      sctx.fillRect(i * barWidth + 1, spectrumCanvas.height - h, barWidth - 2, h);
    }
    scope.raf(draw);
  }
  scope.on(q(root, '[data-action="start"]'), 'click', async () => {
    if (stream) { helpers.setStatus('Microphone is already running.', 'ok'); return; }
    if (!navigator.mediaDevices?.getUserMedia) {
      helpers.setStatus(mediaErrorMessage(new Error('getUserMedia unavailable'), 'Microphone'), 'error');
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const ac = audio.ensure();
      const source = ac.createMediaStreamSource(stream);
      analyser = ac.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      scope.add(() => { try { source.disconnect(); } catch { /* ignore */ } });
      const track = stream.getAudioTracks()[0];
      const settings = track?.getSettings ? track.getSettings() : {};
      setOutput(root, `Microphone running.\nDevice: ${track?.label || '(label hidden until permission granted)'}\n`
        + `Sample rate: ${settings.sampleRate || ac.sampleRate} Hz · Channels: ${settings.channelCount || 1}\n`
        + 'Speak or clap — the level meter, waveform and spectrum should react. Nothing leaves this device.');
      rafOn = true;
      draw();
      helpers.setStatus('Microphone live — speak to test it.', 'ok');
    } catch (e) {
      stopStream();
      helpers.setStatus(mediaErrorMessage(e, 'Microphone'), 'error');
      setOutput(root, mediaErrorMessage(e, 'Microphone'));
    }
  });
  scope.on(q(root, '[data-action="stop"]'), 'click', () => {
    stopStream();
    setOutput(root, 'Microphone stopped and released.');
    helpers.setStatus('Microphone stopped.', 'ok');
  });
  scope.on(q(root, '[data-action="record"]'), 'click', () => {
    if (!stream) { helpers.setStatus('Start the microphone first, then record.', 'error'); return; }
    if (typeof MediaRecorder === 'undefined') {
      helpers.setStatus('MediaRecorder is not supported in this browser, so recording is unavailable. The live meter still works.', 'error');
      return;
    }
    if (recorder && recorder.state === 'recording') { helpers.setStatus('Already recording.', 'ok'); return; }
    chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.addEventListener('dataavailable', (event) => {
      if (event.data && event.data.size) chunks.push(event.data);
    });
    recorder.addEventListener('stop', () => {
      if (!chunks.length) return;
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      if (recordingUrl) URL.revokeObjectURL(recordingUrl);
      recordingUrl = URL.createObjectURL(blob);
      playback.src = recordingUrl;
      playback.dataset.mime = blob.type;
      helpers.setStatus(`Recording ready (${(blob.size / 1024).toFixed(1)} KB) — press play or download it.`, 'ok');
    });
    recorder.start();
    helpers.setStatus('Recording… press “Stop recording” when done.', 'ok');
  });
  scope.on(q(root, '[data-action="stopRecord"]'), 'click', () => {
    if (recorder && recorder.state === 'recording') recorder.stop();
    else helpers.setStatus('Nothing is recording.', 'error');
  });
  scope.on(q(root, '[data-action="downloadRec"]'), 'click', () => {
    if (!chunks.length) { helpers.setStatus('Record something first.', 'error'); return; }
    const type = playback.dataset.mime || 'audio/webm';
    const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
    downloadBlob(scope, `microphone-test.${ext}`, new Blob(chunks, { type }));
    helpers.setStatus(`Downloaded microphone-test.${ext}.`, 'ok');
  });
  setOutput(root, 'Press “Start microphone” to begin. Permission is only requested then.');
  return () => scope.dispose();
}

function mountSpeaker(root, helpers, uid) {
  const scope = makeScope();
  const audio = makeAudio(scope);
  let nodes = null;
  root.innerHTML = intro('Check left / right stereo channels and generate test tones from 20 Hz to 20 kHz, including a frequency sweep.')
    + '<p class="error" style="margin:.5rem 0"><strong>Hearing warning:</strong> start with your device volume low, especially with headphones and high frequencies. Output gain here is capped at 0.5, but your system volume still applies.</p>'
    + btnRow(btn('left', '▶ Left only') + btn('both', '▶ Both / centre', true) + btn('right', '▶ Right only')
      + btn('sweep', 'Frequency sweep 20 Hz → 20 kHz') + btn('stop', '■ Stop'))
    + selectIn(uid, 'wave', 'Waveform', [['sine', 'Sine'], ['triangle', 'Triangle'],
      ['square', 'Square'], ['sawtooth', 'Sawtooth']], 'sine')
    + field(uid, 'freqRange', 'Frequency (log scale)', `<input id="${uid}-freqRange" class="input" data-field="freqRange" type="range" min="0" max="1000" value="430">`)
    + numIn(uid, 'freq', 'Frequency (Hz, 20–20000)', 440, 'step="1" min="20" max="20000"')
    + btnRow([110, 220, 440, 880, 1000, 4000, 10000].map((f) =>
      `<button type="button" class="btn btn-ghost" data-freq-preset="${f}">${f >= 1000 ? `${f / 1000} kHz` : `${f} Hz`}</button>`).join(''))
    + field(uid, 'volume', 'Volume (capped)', `<input id="${uid}-volume" class="input" data-field="volume" type="range" min="0" max="100" value="25">`)
    + statsBox() + outputBox(uid, 'Status', 6, 'speaker-test.txt');
  const freqToSlider = (f) => Math.round((Math.log(clampTone(f) / 20) / Math.log(1000)) * 1000);
  const sliderToFreq = (v) => Math.round(20 * Math.pow(1000, clamp(Number(v) || 0, 0, 1000) / 1000));
  function stopTone() {
    if (nodes) {
      try { nodes.osc.stop(); } catch { /* already stopped */ }
      try { nodes.osc.disconnect(); nodes.gain.disconnect(); nodes.panner?.disconnect(); } catch { /* ignore */ }
      nodes = null;
    }
  }
  scope.add(stopTone);
  function playTone(side) {
    try {
      const ac = audio.ensure();
      stopTone();
      const freq = clampTone(fieldNum(root, 'freq', 440));
      const osc = ac.createOscillator();
      osc.type = fieldVal(root, 'wave') || 'sine';
      osc.frequency.value = freq;
      const gain = ac.createGain();
      gain.gain.value = Math.min(0.5, (fieldNum(root, 'volume', 25) / 100) * 0.5);
      let panner = null;
      if (typeof ac.createStereoPanner === 'function') {
        panner = ac.createStereoPanner();
        panner.pan.value = stereoPanValue(side);
        osc.connect(gain).connect(panner).connect(ac.destination);
      } else {
        osc.connect(gain).connect(ac.destination);
      }
      osc.start();
      nodes = { osc, gain, panner, side };
      setStats(root, [['Channel', side], ['Frequency', `${freq} Hz`],
        ['Waveform', osc.type], ['Pan', String(stereoPanValue(side))]]);
      setOutput(root, `Playing ${freq} Hz ${osc.type} tone on ${side === 'both' ? 'both channels' : `the ${side} channel only`}.`
        + (panner ? '' : '\nNote: StereoPanner is unavailable in this browser, so the tone plays in mono.'));
      helpers.setStatus(`Playing ${freq} Hz on ${side}. Press Stop to end.`, 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  }
  ['left', 'both', 'right'].forEach((side) => {
    scope.on(q(root, `[data-action="${side}"]`), 'click', () => playTone(side));
  });
  scope.on(q(root, '[data-action="stop"]'), 'click', () => {
    stopTone();
    setOutput(root, 'Tone stopped.');
    helpers.setStatus('Stopped.', 'ok');
  });
  scope.on(q(root, '[data-action="sweep"]'), 'click', () => {
    try {
      const ac = audio.ensure();
      stopTone();
      const osc = ac.createOscillator();
      osc.type = fieldVal(root, 'wave') || 'sine';
      const now = ac.currentTime;
      osc.frequency.setValueAtTime(20, now);
      osc.frequency.exponentialRampToValueAtTime(20000, now + 8);
      const gain = ac.createGain();
      gain.gain.value = Math.min(0.5, (fieldNum(root, 'volume', 25) / 100) * 0.5);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 8.1);
      nodes = { osc, gain, panner: null, side: 'both' };
      osc.addEventListener('ended', () => {
        if (nodes?.osc === osc) nodes = null;
        helpers.setStatus('Sweep finished (20 Hz → 20 kHz over 8 seconds).', 'ok');
      });
      setOutput(root, 'Sweeping 20 Hz → 20 kHz over 8 seconds (log scale, both channels). Note where the tone fades in/out — that hints at speaker/headphone and hearing range. Press Stop to cut it short.');
      helpers.setStatus('Sweep playing — keep volume low.', 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  const syncFromFreq = () => {
    const freq = clampTone(fieldNum(root, 'freq', 440) || 440);
    q(root, '[data-field="freqRange"]').value = String(freqToSlider(freq));
    if (nodes) nodes.osc.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.02);
  };
  scope.on(q(root, '[data-field="freq"]'), 'input', syncFromFreq);
  scope.on(q(root, '[data-field="freqRange"]'), 'input', () => {
    const freq = sliderToFreq(fieldVal(root, 'freqRange'));
    q(root, '[data-field="freq"]').value = String(freq);
    if (nodes) nodes.osc.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.02);
  });
  qa(root, '[data-freq-preset]').forEach((button) => {
    scope.on(button, 'click', () => {
      q(root, '[data-field="freq"]').value = button.dataset.freqPreset;
      syncFromFreq();
    });
  });
  scope.on(q(root, '[data-field="volume"]'), 'input', () => {
    if (nodes) nodes.gain.gain.value = Math.min(0.5, (fieldNum(root, 'volume', 25) / 100) * 0.5);
  });
  scope.on(q(root, '[data-field="wave"]'), 'change', () => {
    if (nodes) nodes.osc.type = fieldVal(root, 'wave');
  });
  q(root, '[data-field="freqRange"]').value = String(freqToSlider(440));
  setOutput(root, 'Pick a channel to start. “Left only” should be silent in your right ear/speaker, and vice versa.');
  return () => scope.dispose();
}

function mountWebcam(root, helpers, uid) {
  const scope = makeScope();
  let stream = null;
  root.innerHTML = intro('Preview your webcam, check framing with a rule-of-thirds grid, mirror the image like a selfie view, adjust brightness/contrast and save a snapshot.')
    + '<p class="muted small"><strong>Privacy:</strong> the camera is only requested when you press “Start camera”. Video stays on this device — nothing is uploaded or recorded. Press Stop (or leave the tool) to release the camera.</p>'
    + btnRow(btn('start', 'Start camera', true) + btn('stop', 'Stop camera') + btn('snapshot', 'Save snapshot PNG'))
    + checkIn('mirror', 'Mirror preview (selfie view)', true)
    + checkIn('grid', 'Rule-of-thirds grid', true)
    + field(uid, 'brightness', 'Brightness', `<input id="${uid}-brightness" class="input" data-field="brightness" type="range" min="40" max="180" value="100">`)
    + field(uid, 'contrast', 'Contrast', `<input id="${uid}-contrast" class="input" data-field="contrast" type="range" min="40" max="180" value="100">`)
    + `<div style="position:relative;max-width:720px;margin:.75rem auto;background:#000;border-radius:14px;overflow:hidden">
        <video data-video autoplay playsinline muted style="width:100%;display:block;aspect-ratio:16/9;object-fit:cover"></video>
        <div data-grid style="position:absolute;inset:0;pointer-events:none">
          <div style="position:absolute;left:33.333%;top:0;bottom:0;width:1px;background:rgba(255,255,255,.55)"></div>
          <div style="position:absolute;left:66.666%;top:0;bottom:0;width:1px;background:rgba(255,255,255,.55)"></div>
          <div style="position:absolute;top:33.333%;left:0;right:0;height:1px;background:rgba(255,255,255,.55)"></div>
          <div style="position:absolute;top:66.666%;left:0;right:0;height:1px;background:rgba(255,255,255,.55)"></div>
          <div style="position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-7px;border:1px solid rgba(255,255,255,.8);border-radius:50%"></div>
        </div>
      </div>`
    + statsBox() + outputBox(uid, 'Camera status', 6, 'webcam-check.txt');
  const video = q(root, '[data-video]');
  const gridEl = q(root, '[data-grid]');
  function applyLook() {
    const mirror = fieldChecked(root, 'mirror');
    video.style.transform = mirror ? 'scaleX(-1)' : '';
    video.style.filter = `brightness(${fieldNum(root, 'brightness', 100)}%) contrast(${fieldNum(root, 'contrast', 100)}%)`;
    gridEl.style.display = fieldChecked(root, 'grid') ? '' : 'none';
  }
  ['mirror', 'grid', 'brightness', 'contrast'].forEach((key) => {
    scope.on(q(root, `[data-field="${key}"]`), 'input', applyLook);
    scope.on(q(root, `[data-field="${key}"]`), 'change', applyLook);
  });
  function stopCamera() {
    if (stream) { stream.getTracks().forEach((track) => track.stop()); stream = null; }
    video.srcObject = null;
  }
  scope.add(stopCamera);
  scope.on(q(root, '[data-action="start"]'), 'click', async () => {
    if (stream) { helpers.setStatus('Camera is already running.', 'ok'); return; }
    if (!navigator.mediaDevices?.getUserMedia) {
      helpers.setStatus(mediaErrorMessage(new Error('getUserMedia unavailable'), 'Camera'), 'error');
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });
      video.srcObject = stream;
      await video.play().catch(() => {});
      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings ? track.getSettings() : {};
      setStats(root, [['Resolution', settings.width ? `${settings.width}×${settings.height}` : '—'],
        ['Frame rate', settings.frameRate ? `${Math.round(settings.frameRate)} fps` : '—'],
        ['Device', track?.label || 'Camera']]);
      setOutput(root, `Camera running.\nDevice: ${track?.label || '(label hidden until permission granted)'}\n`
        + `Resolution: ${settings.width || video.videoWidth}×${settings.height || video.videoHeight}`
        + `${settings.frameRate ? ` at ~${Math.round(settings.frameRate)} fps` : ''}\n`
        + 'Centre your eyes near the top grid line for a natural framing. Nothing is uploaded.');
      helpers.setStatus('Camera live — check your framing.', 'ok');
    } catch (e) {
      stopCamera();
      helpers.setStatus(mediaErrorMessage(e, 'Camera'), 'error');
      setOutput(root, mediaErrorMessage(e, 'Camera'));
    }
  });
  scope.on(q(root, '[data-action="stop"]'), 'click', () => {
    stopCamera();
    setOutput(root, 'Camera stopped and released.');
    helpers.setStatus('Camera stopped.', 'ok');
  });
  scope.on(q(root, '[data-action="snapshot"]'), 'click', () => {
    if (!stream || !video.videoWidth) {
      helpers.setStatus('Start the camera first, then save a snapshot.', 'error');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.filter = video.style.filter || 'none';
    if (fieldChecked(root, 'mirror')) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) { helpers.setStatus('Snapshot failed in this browser.', 'error'); return; }
      downloadBlob(scope, 'webcam-snapshot.png', blob);
      helpers.setStatus(`Snapshot saved (${canvas.width}×${canvas.height} PNG).`, 'ok');
    }, 'image/png');
  });
  applyLook();
  setOutput(root, 'Press “Start camera” to begin. Permission is only requested then.');
  return () => scope.dispose();
}

function mountKeyboard(root, helpers, uid) {
  const scope = makeScope();
  const tracker = createKeyTracker();
  const rows = [
    [['Escape', 'Esc'], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'], ['Digit5', '5'],
      ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'], ['Digit0', '0'], ['Minus', '-'],
      ['Equal', '='], ['Backspace', '⌫']],
    [['Tab', 'Tab'], ['KeyQ', 'Q'], ['KeyW', 'W'], ['KeyE', 'E'], ['KeyR', 'R'], ['KeyT', 'T'], ['KeyY', 'Y'],
      ['KeyU', 'U'], ['KeyI', 'I'], ['KeyO', 'O'], ['KeyP', 'P'], ['BracketLeft', '['], ['BracketRight', ']'],
      ['Backslash', '\\']],
    [['CapsLock', 'Caps'], ['KeyA', 'A'], ['KeyS', 'S'], ['KeyD', 'D'], ['KeyF', 'F'], ['KeyG', 'G'], ['KeyH', 'H'],
      ['KeyJ', 'J'], ['KeyK', 'K'], ['KeyL', 'L'], ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter']],
    [['ShiftLeft', 'Shift'], ['KeyZ', 'Z'], ['KeyX', 'X'], ['KeyC', 'C'], ['KeyV', 'V'], ['KeyB', 'B'], ['KeyN', 'N'],
      ['KeyM', 'M'], ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift']],
    [['ControlLeft', 'Ctrl'], ['MetaLeft', 'Meta'], ['AltLeft', 'Alt'], ['Space', 'Space'], ['AltRight', 'Alt'],
      ['MetaRight', 'Meta'], ['ControlRight', 'Ctrl'], ['ArrowLeft', '←'], ['ArrowUp', '↑'],
      ['ArrowDown', '↓'], ['ArrowRight', '→']],
  ];
  const keyboardHtml = rows.map((row) => `<div style="display:flex;gap:4px;margin:4px 0;flex-wrap:nowrap;overflow-x:auto">`
    + row.map(([code, label]) => `<span data-key="${esc(code)}" style="flex:${code === 'Space' ? '5' : '1'} 1 0;min-width:30px;text-align:center;padding:.55rem .15rem;border:1px solid var(--line,#2a3a32);border-radius:8px;font-size:.8rem;user-select:none">${esc(label)}</span>`).join('')
    + '</div>').join('');
  root.innerHTML = intro('Click the capture box, then press keys: see key, code, keyCode and modifiers, how many keys register at once (ghosting / NKRO), and a press history.')
    + checkIn('capture', 'Capture Tab / Space / arrow keys (prevent page scrolling & focus moves)', true)
    + `<div data-capture tabindex="0" role="textbox" aria-label="Keyboard capture area. Click here then press keys."
        style="border:2px dashed var(--line,#2a3a32);border-radius:14px;padding:1rem;margin:.6rem 0;cursor:text">
        Click here, then press keys… <span data-last-key class="muted"></span></div>`
    + keyboardHtml
    + btnRow(btn('clear', 'Clear / reset'))
    + statsBox() + outputBox(uid, 'Last key & history', 10, 'keyboard-test.txt');
  const captureEl = q(root, '[data-capture]');
  const lastKeyEl = q(root, '[data-last-key]');
  const historyLines = [];
  let lastEvent = null;
  const locationName = (loc) => ['standard', 'left', 'right', 'numpad'][loc] || String(loc);
  function render() {
    const pressed = tracker.pressed();
    qa(root, '[data-key]').forEach((el) => {
      const active = tracker.isDown(el.dataset.key);
      el.style.background = active ? 'var(--green,#22c55e)' : '';
      el.style.color = active ? '#052e12' : '';
      el.style.fontWeight = active ? '700' : '';
    });
    setStats(root, [['Currently pressed', String(pressed.length)],
      ['Max simultaneous', String(tracker.maxSimultaneous())],
      ['Pressed now', pressed.join(' + ') || '—'],
      ['Total presses', String(tracker.history().filter((e) => e.action === 'down').length)]]);
    const lines = [];
    if (lastEvent) {
      lines.push(`Last key: key="${lastEvent.key}" code="${lastEvent.code}" keyCode=${lastEvent.keyCode} which=${lastEvent.which}`
        + ` location=${locationName(lastEvent.location)} repeat=${lastEvent.repeat}`);
      lines.push(`Modifiers: ctrl=${lastEvent.ctrlKey} alt=${lastEvent.altKey} shift=${lastEvent.shiftKey} meta=${lastEvent.metaKey}`);
      lines.push('');
    }
    lines.push(...historyLines.slice(-30));
    setOutput(root, lines.join('\n'));
  }
  const shouldPrevent = (event) => fieldChecked(root, 'capture')
    && (event.key === 'Tab' || event.key === ' ' || event.key.startsWith('Arrow'));
  scope.on(captureEl, 'keydown', (event) => {
    if (shouldPrevent(event)) event.preventDefault();
    lastEvent = event;
    lastKeyEl.textContent = `— ${event.code} ("${event.key}")`;
    if (tracker.down(event.code)) {
      historyLines.push(`↓ ${event.code} (key="${event.key}", keyCode=${event.keyCode})`);
    }
    render();
  });
  scope.on(captureEl, 'keyup', (event) => {
    if (shouldPrevent(event)) event.preventDefault();
    lastEvent = event;
    if (tracker.up(event.code)) historyLines.push(`↑ ${event.code}`);
    render();
  });
  scope.on(window, 'blur', () => {
    tracker.pressed().forEach((code) => tracker.up(code));
    render();
  });
  scope.on(q(root, '[data-action="clear"]'), 'click', () => {
    tracker.reset();
    historyLines.length = 0;
    lastEvent = null;
    lastKeyEl.textContent = '';
    render();
    captureEl.focus();
    helpers.setStatus('Cleared. Hold several keys at once to test ghosting / NKRO.', 'ok');
  });
  render();
  return () => scope.dispose();
}

function mountMouse(root, helpers, uid) {
  const scope = makeScope();
  let moveStamps = [];
  let lastPoint = null;
  let cpsState = null;
  const clickIntervals = [];
  let lastClickAt = null;
  root.innerHTML = intro('Estimate mouse polling rate from pointermove events, measure click speed (CPS) over 5/10/30 seconds, and check double-click latency.')
    + '<p class="muted small"><strong>Caveat:</strong> browsers coalesce and throttle pointer events (often to the display refresh rate), so the polling figure is delivered events/sec in this browser — a lower bound, not a certified hardware polling rate. Coalesced sub-events are counted when the browser exposes them.</p>'
    + `<div data-pad tabindex="0" aria-label="Mouse test pad. Move and click here."
        style="height:260px;border:2px dashed var(--line,#2a3a32);border-radius:14px;position:relative;overflow:hidden;cursor:crosshair;touch-action:none">
        <canvas data-trail width="900" height="260" style="width:100%;height:100%;display:block"></canvas>
        <span class="muted small" style="position:absolute;left:.75rem;top:.6rem;pointer-events:none">Move your mouse here · click for CPS / double-click</span>
      </div>`
    + selectIn(uid, 'cpsDuration', 'CPS test duration', [['5', '5 seconds'], ['10', '10 seconds'], ['30', '30 seconds']], '10')
    + btnRow(btn('cpsStart', 'Start CPS test', true) + btn('clear', 'Clear measurements'))
    + statsBox() + outputBox(uid, 'Results', 9, 'mouse-test.txt');
  const pad = q(root, '[data-pad]');
  const trail = q(root, '[data-trail]');
  const trailCtx = trail.getContext('2d');
  function renderStats() {
    const polling = pollingRate(moveStamps.slice(-600));
    const cps = cpsState
      ? cpsCalc(cpsState.clicks, Math.max(0.001, (Math.min(Date.now(), cpsState.endAt) - cpsState.startAt) / 1000))
      : 0;
    setStats(root, [
      ['Polling estimate', polling.hz ? `${polling.hz.toFixed(0)} Hz` : 'move mouse'],
      ['Avg event interval', polling.avgMs ? `${polling.avgMs.toFixed(2)} ms` : '—'],
      ['Move events', String(moveStamps.length)],
      ['CPS', cpsState ? `${cps.toFixed(2)} (${cpsState.clicks} clicks)` : '—'],
      ['Last click gap', clickIntervals.length ? `${clickIntervals[clickIntervals.length - 1].toFixed(0)} ms` : '—'],
      ['Fastest double-click', clickIntervals.length ? `${Math.min(...clickIntervals).toFixed(0)} ms` : '—'],
    ]);
  }
  function renderOutput(extra = '') {
    const polling = pollingRate(moveStamps.slice(-600));
    const lines = [
      polling.hz
        ? `Polling estimate: ${polling.hz.toFixed(0)} events/sec (avg interval ${polling.avgMs.toFixed(2)} ms over ${polling.count} intervals)`
        : 'Polling estimate: move the mouse over the pad.',
      'Reminder: browser event coalescing/vsync caps this figure; it is not a certified hardware rate.',
    ];
    if (clickIntervals.length) {
      lines.push(`Click gaps: last ${clickIntervals[clickIntervals.length - 1].toFixed(0)} ms · `
        + `fastest ${Math.min(...clickIntervals).toFixed(0)} ms · `
        + `average ${(clickIntervals.reduce((a, b) => a + b, 0) / clickIntervals.length).toFixed(0)} ms over ${clickIntervals.length} gaps`);
    }
    if (extra) lines.push('', extra);
    setOutput(root, lines.join('\n'));
  }
  scope.on(pad, 'pointermove', (event) => {
    const coalesced = typeof event.getCoalescedEvents === 'function'
      ? event.getCoalescedEvents() : [];
    if (coalesced.length > 1) {
      coalesced.forEach((sub) => moveStamps.push(sub.timeStamp));
    } else {
      moveStamps.push(event.timeStamp);
    }
    if (moveStamps.length > 5000) moveStamps.splice(0, moveStamps.length - 5000);
    const rect = pad.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * trail.width;
    const y = (event.clientY - rect.top) / rect.height * trail.height;
    trailCtx.fillStyle = 'rgba(0,0,0,0.045)';
    trailCtx.fillRect(0, 0, trail.width, trail.height);
    if (lastPoint) {
      trailCtx.strokeStyle = '#38bdf8';
      trailCtx.lineWidth = 2;
      trailCtx.beginPath();
      trailCtx.moveTo(lastPoint.x, lastPoint.y);
      trailCtx.lineTo(x, y);
      trailCtx.stroke();
    }
    lastPoint = { x, y };
    if (moveStamps.length % 10 === 0) renderStats();
  });
  scope.on(pad, 'pointerleave', () => { lastPoint = null; renderStats(); renderOutput(); });
  scope.on(pad, 'pointerdown', (event) => {
    const now = performance.now();
    if (lastClickAt != null) {
      const gap = now - lastClickAt;
      if (gap < 2000) clickIntervals.push(gap);
    }
    lastClickAt = now;
    if (cpsState && now <= cpsState.endAt) cpsState.clicks += 1;
    renderStats();
    event.preventDefault();
  });
  scope.on(pad, 'contextmenu', (event) => event.preventDefault());
  scope.on(q(root, '[data-action="cpsStart"]'), 'click', () => {
    const seconds = fieldNum(root, 'cpsDuration', 10);
    const startAt = performance.now();
    cpsState = { clicks: 0, startAt, endAt: startAt + seconds * 1000, seconds };
    helpers.setStatus(`CPS test running for ${seconds}s — click in the pad as fast as you can.`, 'ok');
    renderStats();
    scope.timeout(() => {
      if (!cpsState) return;
      const cps = cpsCalc(cpsState.clicks, cpsState.seconds);
      renderOutput(`CPS result: ${cpsState.clicks} clicks in ${cpsState.seconds}s = ${cps.toFixed(2)} CPS`);
      helpers.setStatus(`CPS result: ${cps.toFixed(2)} clicks/sec (${cpsState.clicks} clicks).`, 'ok');
      cpsState = null;
      renderStats();
    }, seconds * 1000);
  });
  scope.interval(() => { if (cpsState) renderStats(); }, 250);
  scope.on(q(root, '[data-action="clear"]'), 'click', () => {
    moveStamps = [];
    clickIntervals.length = 0;
    lastClickAt = null;
    cpsState = null;
    trailCtx.clearRect(0, 0, trail.width, trail.height);
    renderStats();
    renderOutput();
  });
  renderStats();
  renderOutput();
  return () => scope.dispose();
}

function mountTyping(root, helpers, uid) {
  const scope = makeScope();
  let prompt = '';
  let startAt = null;
  let finished = false;
  root.innerHTML = intro('Type the prompt as fast and accurately as you can. WPM counts correct characters (5 chars = 1 word); raw WPM counts everything typed.')
    + selectIn(uid, 'duration', 'Duration', [['15', '15 seconds'], ['30', '30 seconds'],
      ['60', '60 seconds'], ['120', '2 minutes']], '60')
    + btnRow(btn('newPrompt', 'New prompt', true) + btn('restart', 'Restart same prompt'))
    + `<div data-prompt aria-label="Typing prompt" style="border:1px solid var(--line,#2a3a32);border-radius:14px;padding:1rem;font-size:1.15rem;line-height:1.7;word-break:break-word"></div>`
    + areaIn(uid, 'typed', 'Type here (timer starts on your first keystroke)', '', 4)
    + statsBox() + outputBox(uid, 'Result', 7, 'typing-test.txt');
  const promptEl = q(root, '[data-prompt]');
  const typedEl = q(root, '[data-field="typed"]');
  function renderPrompt() {
    const typed = typedEl.value;
    promptEl.innerHTML = [...prompt].map((ch, i) => {
      let style = 'opacity:.55';
      if (i < typed.length) {
        style = typed[i] === ch
          ? 'color:var(--green,#22c55e)'
          : 'color:#ef4444;text-decoration:underline';
      } else if (i === typed.length) {
        style = 'opacity:1;background:rgba(56,189,248,.25);border-radius:3px';
      }
      return `<span style="${style}">${esc(ch)}</span>`;
    }).join('');
  }
  function currentScore() {
    const seconds = startAt ? (Date.now() - startAt) / 1000 : 0;
    return { ...typingScore({ typed: typedEl.value, target: prompt, seconds }), seconds };
  }
  function renderStats() {
    const score = currentScore();
    const duration = fieldNum(root, 'duration', 60);
    const remaining = startAt ? Math.max(0, duration - score.seconds) : duration;
    setStats(root, [
      ['WPM', score.wpm.toFixed(1)],
      ['Raw WPM', score.rawWpm.toFixed(1)],
      ['Accuracy', `${score.accuracy.toFixed(1)}%`],
      ['Time left', `${remaining.toFixed(0)}s`],
      ['Correct chars', `${score.correctChars}/${prompt.length}`],
    ]);
    return score;
  }
  function finish(reason) {
    if (finished) return;
    finished = true;
    const score = renderStats();
    typedEl.disabled = true;
    setOutput(root, `Typing test ${reason}.\nWPM: ${score.wpm.toFixed(1)} · Raw WPM: ${score.rawWpm.toFixed(1)} · Accuracy: ${score.accuracy.toFixed(1)}%\n`
      + `Correct characters: ${score.correctChars} of ${score.typedChars} typed (${prompt.length} in prompt) in ${score.seconds.toFixed(1)}s.`);
    helpers.setStatus(`Finished: ${score.wpm.toFixed(1)} WPM at ${score.accuracy.toFixed(1)}% accuracy.`, 'ok');
  }
  function reset(newPrompt) {
    const duration = fieldNum(root, 'duration', 60);
    if (newPrompt || !prompt) {
      prompt = typingPrompt(Math.max(20, Math.round(duration * 1.6)));
    }
    startAt = null;
    finished = false;
    typedEl.value = '';
    typedEl.disabled = false;
    renderPrompt();
    renderStats();
    setOutput(root, 'Timer starts on your first keystroke. Accuracy matters: only correct characters count toward WPM.');
  }
  scope.on(typedEl, 'input', () => {
    if (finished) return;
    if (!startAt && typedEl.value.length) startAt = Date.now();
    if (typedEl.value.length > prompt.length) typedEl.value = typedEl.value.slice(0, prompt.length);
    renderPrompt();
    renderStats();
    if (typedEl.value.length >= prompt.length) finish('complete — prompt finished');
  });
  scope.interval(() => {
    if (!startAt || finished) return;
    const duration = fieldNum(root, 'duration', 60);
    renderStats();
    if ((Date.now() - startAt) / 1000 >= duration) finish('complete — time up');
  }, 200);
  scope.on(q(root, '[data-action="newPrompt"]'), 'click', () => {
    reset(true);
    typedEl.focus();
  });
  scope.on(q(root, '[data-action="restart"]'), 'click', () => {
    reset(false);
    typedEl.focus();
  });
  scope.on(q(root, '[data-field="duration"]'), 'change', () => reset(true));
  reset(true);
  return () => scope.dispose();
}

function mountQrScanner(root, helpers, uid) {
  const scope = makeScope();
  let stream = null;
  let scanTimerStop = null;
  let detector = null;
  const hasBarcodeDetector = typeof window !== 'undefined' && 'BarcodeDetector' in window;
  root.innerHTML = intro('Scan a QR code with your webcam or from an uploaded image. Decoding happens entirely on this device.')
    + '<p class="muted small"><strong>Privacy:</strong> the camera is only requested when you press “Start camera scan”, and frames never leave this device. Press Stop (or leave the tool) to release the camera.</p>'
    + `<p class="muted small" data-support></p>`
    + btnRow(btn('startCam', 'Start camera scan', true) + btn('stopCam', 'Stop camera'))
    + `<div style="max-width:520px;margin:.5rem auto"><video data-video autoplay playsinline muted
        style="width:100%;display:block;aspect-ratio:4/3;object-fit:cover;background:#000;border-radius:14px"></video></div>`
    + field(uid, 'upload', '…or scan an image file',
      `<input id="${uid}-upload" class="input" data-field="upload" type="file" accept="image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico">`)
    + statsBox() + previewBox('Decoded payload') + outputBox(uid, 'Raw decoded text', 6, 'qr-scan.txt');
  const video = q(root, '[data-video]');
  const supportEl = q(root, '[data-support]');
  supportEl.textContent = hasBarcodeDetector
    ? 'Decoder: this browser has BarcodeDetector (used first), with the built-in fallback decoder for anything it misses.'
    : 'Decoder: BarcodeDetector is not available in this browser, so the built-in fallback QR decoder is used for both camera frames and uploads.';
  function showResult(text, source) {
    const parsed = parseQrPayload(text);
    setOutput(root, text);
    const rows = [['Type', parsed.type], ['Source', source]];
    if (parsed.type === 'url') rows.push(['URL', parsed.url], ['Host', parsed.host || '—']);
    if (parsed.type === 'wifi') {
      rows.push(['Network (SSID)', parsed.ssid], ['Security', parsed.security],
        ['Password', parsed.password || '(none)'], ['Hidden', parsed.hidden ? 'yes' : 'no']);
    }
    if (parsed.type === 'mailto') rows.push(['Email', parsed.address], ['Subject', parsed.subject || '—'], ['Body', parsed.body || '—']);
    if (parsed.type === 'tel') rows.push(['Number', parsed.number]);
    if (parsed.type === 'geo') rows.push(['Latitude', String(parsed.lat)], ['Longitude', String(parsed.lng)]);
    if (parsed.type === 'sms') rows.push(['Number', parsed.number], ['Message', parsed.body || '—']);
    let html = tableHtml(['Field', 'Value'], rows);
    if (parsed.type === 'url') {
      html += `<p style="margin:.6rem 0">Open link (check it first): `
        + `<a href="${esc(parsed.url)}" target="_blank" rel="noopener noreferrer">${esc(parsed.url)}</a></p>`;
    }
    html += btnRow(btn('copyResult', 'Copy decoded text'));
    setPreview(root, html);
    const copyBtn = q(root, '[data-action="copyResult"]');
    if (copyBtn) copyBtn.addEventListener('click', () => helpers.copy(text));
    setStats(root, [['Type', parsed.type], ['Characters', String(text.length)], ['Source', source]]);
    helpers.setStatus(`QR code decoded (${parsed.type}) via ${source}.`, 'ok');
  }
  async function detectWithBarcodeDetector(source) {
    if (!hasBarcodeDetector) return null;
    try {
      if (!detector) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const results = await detector.detect(source);
      const hit = results.find((r) => r.rawValue);
      return hit ? hit.rawValue : null;
    } catch {
      return null;
    }
  }
  function decodeCanvas(canvas) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || !canvas.width || !canvas.height) return null;
    return decodeQrFromImageData(ctx.getImageData(0, 0, canvas.width, canvas.height));
  }
  function stopCamera() {
    if (scanTimerStop) { scanTimerStop(); scanTimerStop = null; }
    if (stream) { stream.getTracks().forEach((track) => track.stop()); stream = null; }
    video.srcObject = null;
  }
  scope.add(stopCamera);
  scope.on(q(root, '[data-action="startCam"]'), 'click', async () => {
    if (stream) { helpers.setStatus('Camera scan is already running.', 'ok'); return; }
    if (!navigator.mediaDevices?.getUserMedia) {
      helpers.setStatus(mediaErrorMessage(new Error('getUserMedia unavailable'), 'Camera'), 'error');
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      video.srcObject = stream;
      await video.play().catch(() => {});
      helpers.setStatus('Scanning… point the camera at a QR code.', 'ok');
      const canvas = document.createElement('canvas');
      let busy = false;
      scanTimerStop = scope.interval(async () => {
        if (busy || !stream || video.readyState < 2 || !video.videoWidth) return;
        busy = true;
        try {
          let text = await detectWithBarcodeDetector(video);
          if (!text) {
            const scale = Math.min(1, 900 / video.videoWidth);
            canvas.width = Math.round(video.videoWidth * scale);
            canvas.height = Math.round(video.videoHeight * scale);
            canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
            text = decodeCanvas(canvas);
          }
          if (text) {
            showResult(text, hasBarcodeDetector ? 'camera (BarcodeDetector/fallback)' : 'camera (built-in decoder)');
            stopCamera();
            helpers.setStatus('QR code decoded — camera stopped. Start again to scan another.', 'ok');
          }
        } finally {
          busy = false;
        }
      }, 350);
    } catch (e) {
      stopCamera();
      helpers.setStatus(mediaErrorMessage(e, 'Camera'), 'error');
      setOutput(root, mediaErrorMessage(e, 'Camera'));
    }
  });
  scope.on(q(root, '[data-action="stopCam"]'), 'click', () => {
    stopCamera();
    helpers.setStatus('Camera stopped.', 'ok');
  });
  scope.on(q(root, '[data-field="upload"]'), 'change', async (event) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    helpers.setStatus(`Scanning ${file.name}…`, 'ok');
    try {
      let bitmap = null;
      if (typeof createImageBitmap === 'function') {
        bitmap = await createImageBitmap(file).catch(() => null);
      }
      let text = bitmap ? await detectWithBarcodeDetector(bitmap) : null;
      if (!text) {
        const canvas = document.createElement('canvas');
        if (bitmap) {
          const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
          canvas.width = Math.round(bitmap.width * scale);
          canvas.height = Math.round(bitmap.height * scale);
          canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        } else {
          const url = URL.createObjectURL(file);
          try {
            const img = new Image();
            await new Promise((resolve, reject) => {
              img.onload = resolve;
              img.onerror = reject;
              img.src = url;
            });
            const scale = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
            canvas.width = Math.round(img.naturalWidth * scale);
            canvas.height = Math.round(img.naturalHeight * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          } finally {
            URL.revokeObjectURL(url);
          }
        }
        text = decodeCanvas(canvas);
      }
      if (bitmap && typeof bitmap.close === 'function') bitmap.close();
      if (text) showResult(text, `uploaded image (${file.name})`);
      else {
        setPreview(root, '<p class="error">No QR code could be decoded from that image. Try a sharper, straighter photo with the whole code and its white border visible.</p>');
        helpers.setStatus('No QR code found in that image.', 'error');
      }
    } catch (e) {
      helpers.setStatus(`Could not read that image: ${e.message}`, 'error');
    }
  });
  setPreview(root, '<p class="muted">Decoded payload details will appear here. Links are only shown for http(s) codes and never opened automatically.</p>');
  return () => scope.dispose();
}

function mountScratchpad(root, helpers, uid) {
  const scope = makeScope();
  const STORAGE_KEY = 'vorhand-tools:scratchpad';
  let state;
  try {
    state = deserializeScratchpad(localStorage.getItem(STORAGE_KEY));
  } catch {
    state = createScratchpadState();
  }
  let saveTimerStop = null;
  let previewOn = false;
  root.innerHTML = intro('A quick multi-tab notepad with markdown preview. Notes autosave to this browser only (localStorage) — they are never uploaded.')
    + '<div data-tabs class="row" style="display:flex;flex-wrap:wrap;gap:.4rem;margin:.5rem 0"></div>'
    + btnRow(btn('newTab', '+ New tab', true) + btn('deleteTab', 'Delete tab')
      + btn('togglePreview', 'Markdown preview') + btn('exportTxt', 'Export .txt')
      + btn('exportMd', 'Export .md'))
    + textIn(uid, 'title', 'Tab title', '')
    + areaIn(uid, 'text', 'Note (markdown supported in preview)', '', 16)
    + '<div data-md-preview style="display:none"></div>'
    + statsBox() + outputBox(uid, 'Storage', 4, 'scratchpad-info.txt');
  const tabsEl = q(root, '[data-tabs]');
  const titleEl = q(root, '[data-field="title"]');
  const textEl = q(root, '[data-field="text"]');
  const previewEl = q(root, '[data-md-preview]');
  const activeTab = () => state.tabs.find((t) => t.id === state.activeId) || state.tabs[0];
  function saveNow() {
    try {
      const json = serializeScratchpad(state);
      localStorage.setItem(STORAGE_KEY, json);
      const bytes = new TextEncoder().encode(json).length;
      setOutput(root, `Saved locally under "${STORAGE_KEY}" (${bytes} bytes, ${state.tabs.length} tab${state.tabs.length === 1 ? '' : 's'}).\nClearing this browser's site data will delete these notes — export anything important.`);
      return bytes;
    } catch (e) {
      setOutput(root, `Could not save to localStorage (${e.message}). Notes will be lost when you leave — export them.`);
      return 0;
    }
  }
  function scheduleSave() {
    if (saveTimerStop) saveTimerStop();
    saveTimerStop = scope.timeout(saveNow, 400);
  }
  function render() {
    tabsEl.innerHTML = state.tabs.map((tab) =>
      `<button type="button" class="btn ${tab.id === state.activeId ? 'btn-primary' : 'btn-ghost'}" data-tab="${esc(tab.id)}">${esc(tab.title)}</button>`).join('');
    qa(tabsEl, '[data-tab]').forEach((button) => {
      button.addEventListener('click', () => {
        syncFromInputs();
        state.activeId = button.dataset.tab;
        saveNow();
        render();
      });
    });
    const tab = activeTab();
    if (document.activeElement !== titleEl) titleEl.value = tab.title;
    if (document.activeElement !== textEl) textEl.value = tab.text;
    const stats = scratchpadStats(tab.text);
    const allStats = scratchpadStats(state.tabs.map((t) => t.text).join('\n'));
    setStats(root, [['Words (tab)', String(stats.words)], ['Characters', String(stats.chars)],
      ['Lines', String(stats.lines)], ['Tabs', String(state.tabs.length)],
      ['Words (all tabs)', String(allStats.words)]]);
    if (previewOn) {
      previewEl.style.display = '';
      previewEl.innerHTML = '<div class="field"><label>Markdown preview</label>'
        + `<div style="border:1px solid var(--line,#2a3a32);border-radius:14px;padding:1rem;overflow:auto">${markdownToHtmlG(tab.text) || '<p class="muted">Nothing to preview yet.</p>'}</div></div>`;
    } else {
      previewEl.style.display = 'none';
      previewEl.innerHTML = '';
    }
  }
  function syncFromInputs() {
    const tab = activeTab();
    updateTab(state, tab.id, textEl.value);
    if (titleEl.value.trim()) renameTab(state, tab.id, titleEl.value);
  }
  scope.on(textEl, 'input', () => {
    updateTab(state, activeTab().id, textEl.value);
    render();
    scheduleSave();
  });
  scope.on(titleEl, 'input', () => {
    if (titleEl.value.trim()) renameTab(state, activeTab().id, titleEl.value);
    render();
    scheduleSave();
  });
  scope.on(q(root, '[data-action="newTab"]'), 'click', () => {
    syncFromInputs();
    addTab(state);
    saveNow();
    render();
    titleEl.focus();
    titleEl.select();
  });
  scope.on(q(root, '[data-action="deleteTab"]'), 'click', () => {
    if (state.tabs.length <= 1) {
      helpers.setStatus('This is the only tab — it cannot be deleted. Clear its text instead.', 'error');
      return;
    }
    const tab = activeTab();
    if (!window.confirm(`Delete tab "${tab.title}" and its contents?`)) return;
    deleteTab(state, tab.id);
    saveNow();
    render();
    helpers.setStatus(`Tab "${tab.title}" deleted.`, 'ok');
  });
  scope.on(q(root, '[data-action="togglePreview"]'), 'click', (event) => {
    previewOn = !previewOn;
    event.currentTarget.textContent = previewOn ? 'Hide markdown preview' : 'Markdown preview';
    render();
  });
  const exportAs = (ext) => {
    syncFromInputs();
    const tab = activeTab();
    const safeName = tab.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'scratchpad';
    helpers.download(`${safeName}.${ext}`, tab.text);
    helpers.setStatus(`Downloaded ${safeName}.${ext}.`, 'ok');
  };
  scope.on(q(root, '[data-action="exportTxt"]'), 'click', () => exportAs('txt'));
  scope.on(q(root, '[data-action="exportMd"]'), 'click', () => exportAs('md'));
  scope.add(() => {
    if (saveTimerStop) saveTimerStop();
    try {
      syncFromInputs();
      localStorage.setItem(STORAGE_KEY, serializeScratchpad(state));
    } catch { /* storage unavailable */ }
  });
  render();
  saveNow();
  return () => scope.dispose();
}

const MOUNTERS = {
  'spin-the-wheel-coin-flip-and-rpg-dice-roller': mountWheel,
  'pomodoro-timer-and-web-audio-focus-noise': mountPomodoro,
  'stopwatch-multi-timer-and-interval-hiit-timer': mountTimers,
  'dead-pixel-refresh-rate-hz-and-screen-uniformity-tester': mountScreen,
  'microphone-tester-and-real-time-audio-visualizer': mountMic,
  'speaker-left-right-stereo-and-tone-generator': mountSpeaker,
  'webcam-mirror-and-framing-check': mountWebcam,
  'keyboard-keycode-and-ghosting-nkro-tester': mountKeyboard,
  'mouse-polling-rate-and-click-speed-cps-tester': mountMouse,
  'typing-speed-wpm-and-accuracy-test': mountTyping,
  'qr-code-scanner-webcam-and-image-upload': mountQrScanner,
  'quick-scratchpad-and-markdown-notepad': mountScratchpad,
};

export function mountCatG(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-g-${mountSeq}`;
  root.dataset.toolId = id;
  const cleanup = mounter(root, h, uid);
  h.setStatus('Ready — runs entirely on this device. Nothing is uploaded.', 'ok');
  return typeof cleanup === 'function' ? cleanup : () => {};
}
