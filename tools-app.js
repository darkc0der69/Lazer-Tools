// LAZER TOOLS v1.73.0 — vorhand.co.uk complete 227-tool app shell.
// Vanilla ES module, no external requests. Registry + search load statically;
// each category module is imported lazily, only when a tool in it opens.
import { CATEGORIES, TOOLS } from './tools-registry.js?v=1.73.0';
import { searchTools } from './tools-search.js?v=1.73.0';
import {
  KIND_LABELS, TEXT_KINDS, detectFileKind, groupsForFiles, groupsForShare,
  parseShareParams, formatSize, sizeWarning, injectFiles, injectText,
  installLaunchQueue, ALL_FILES_ACCEPT, broadenAccept, applyShowAllFiles,
  supportsFileSystemAccess, pickFilesWithFileSystemAccess,
} from './tools-openwith.js?v=1.73.0';
import * as Alerts from './tools-alerts.js?v=1.73.0';

const VERSION = '1.73.0';
const LS_THEME = 'vorhand-tools:theme';
const LS_PINNED = 'vorhand-tools:pinned'; // legacy pin key, migrated below
const LS_FAVOURITES = 'vorhand-tools:favourites';
const LS_FAV_META = 'vorhand-favourites:meta';
const LS_RECENT = 'vorhand-tools:recent';
const RECENT_MAX = 12;

const SHELVES = [
  { id: 'everyday', icon: '⏱️', label: 'Timers, Decisions & Everyday', desc: 'Kitchen timer, stopwatch, yes/no button and link cleaner.', fallback: 'timer stopwatch decision yes no link cleaner' },
  { id: 'media', icon: '🎞️', label: 'Compress or Convert Media', desc: 'Images, video, audio and files — shrink or change format.', fallback: 'compress convert image video audio' },
  { id: 'osint', icon: '🕵️', label: 'Investigate & OSINT', desc: 'Metadata, hashes, headers and other digital footprints.', fallback: 'exif metadata hash osint investigate' },
  { id: 'text', icon: '✂️', label: 'Clean or Transform Text/Data', desc: 'Diff, count, convert case, slugs, encoding and cleanup.', fallback: 'text diff counter case slug clean convert' },
  { id: 'money', icon: '🧮', label: 'Calculate Money & Numbers', desc: 'Percentages, tax, loans, conversions and quick maths.', fallback: 'calculator money percent tax convert number' },
  { id: 'hardware', icon: '🖥️', label: 'Test Hardware & Browser', desc: 'Screen, keyboard, camera, mic, network and device checks.', fallback: 'test hardware browser screen keyboard device' },
  { id: 'jewish', icon: '🕯️', label: 'Pray, Learn & Jewish Times', desc: 'Siddur, zmanim, Shabbat times, Hebrew dates, Omer and gematria.', fallback: 'siddur zmanim shabbat minyan hebrew date omer gematria' },
];

const QUICK_IDS = [
  'basic-timer-and-stopwatch', 'yes-no-maybe-decision-button', 'link-cleaner-and-local-shortener',
  'text-diff', 'word-counter', 'case-converter', 'slug-generator', 'morse-translator',
  'image-compressor', 'password-generator', 'qr-barcode-generator', 'exif-forensics', 'video-to-mp3',
];

/* ---------- tiny helpers ---------- */

const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const asArray = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);

function loadIds(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}
function saveIds(key, ids) {
  try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* private mode etc. */ }
}

const tools = asArray(TOOLS).filter((t) => t && typeof t.id === 'string' && t.id);
const byId = new Map(tools.map((t) => [t.id, t]));
const categories = asArray(CATEGORIES).filter((c) => c && (c.code || c.label));
const catByCode = new Map(categories.map((c) => [String(c.code ?? c.label), c]));
const availableTools = tools.filter((t) => t.available);

const categoryLabel = (tool) => {
  const cat = catByCode.get(String(tool.cat ?? ''));
  return cat ? (cat.label || cat.pill || String(tool.cat)) : String(tool.cat || 'Uncategorised');
};
const toolName = (tool) => String(tool.name || tool.id);
const toolIcon = (tool) => String(tool.icon || '>_');
const toolNumber = (tool) => (tool.n == null ? '' : `#${String(tool.n).padStart(3, '0')}`);
const shortDesc = (tool) => {
  const d = String(tool.desc || '').trim();
  const m = d.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : d;
};

function phaseLabel(tool) {
  if (tool.available) return 'Available now';
  const p = tool.phase;
  if (p == null || p === '' || p === 1 || p === '1' || p === 'A' || p === 'a') return 'Queued — later phase';
  const s = String(p).trim();
  if (/queue/i.test(s)) return s;
  if (/^phase\b/i.test(s)) return `${s} queue`;
  return `Phase ${s} queue`;
}
const badgeHtml = (tool) => tool.available
  ? '<span class="badge badge-live">● Available</span>'
  : `<span class="badge badge-queued">${esc(phaseLabel(tool))}</span>`;

/* ---------- state ---------- */

// Favourites replaced pins: merge any legacy pinned ids into the new
// favourites key once, preserving order, and keep the old key intact.
let favourites = [...new Set([...loadIds(LS_FAVOURITES), ...loadIds(LS_PINNED)])]
  .filter((id) => byId.has(id));
saveIds(LS_FAVOURITES, favourites);
let recent = loadIds(LS_RECENT).filter((id) => byId.has(id)).slice(0, RECENT_MAX);
let filter = { type: 'all', value: null }; // all | favourites | cat | shelf
let query = '';
let shownTools = [];        // tools currently in the results grid, in order
let activeIndex = -1;       // keyboard-highlighted result
let currentTool = null;
let workspacePushed = false;
let pickerReturn = null; // last Open-with picker, for a true Back
let mountCleanup = null;
let openToken = 0;

const els = {};
['theme-toggle', 'theme-toggle-icon', 'theme-toggle-label', 'search-form', 'tool-search',
 'search-clear', 'quick-section', 'quick-access', 'pinned-section', 'pinned-grid',
 'recent-section', 'recent-grid', 'shelves-section', 'task-shelves', 'category-pills',
 'results-heading', 'count-summary', 'results-grid', 'empty-state', 'empty-clear',
 'workspace', 'workspace-back', 'workspace-pin', 'workspace-pin-label', 'workspace-meta', 'workspace-presets', 'save-preset',
 'workspace-title', 'workspace-desc', 'workspace-how', 'workspace-status', 'workspace-mount',
 'copy-result', 'download-result', 'clear-workspace', 'workspace-progress',
].forEach((id) => { els[id] = $(id); });

/* ---------- theme ---------- */

function applyTheme(theme, persist) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  if (persist) { try { localStorage.setItem(LS_THEME, next); } catch { /* ignore */ } }
  const toLight = next === 'dark';
  els['theme-toggle'].setAttribute('aria-pressed', String(next === 'light'));
  els['theme-toggle'].setAttribute('aria-label', toLight ? 'Switch to light theme' : 'Switch to dark theme');
  els['theme-toggle-icon'].textContent = toLight ? '☀' : '☾';
  els['theme-toggle-label'].textContent = toLight ? 'Light' : 'Dark';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', next === 'light' ? '#eef5f0' : '#050807');
}
function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem(LS_THEME); } catch { /* ignore */ }
  if (saved === 'light' || saved === 'dark') applyTheme(saved, false);
  else applyTheme(window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark', false);
}
els['theme-toggle'].addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light', true);
});

/* ---------- status / copy / download (also the helpers given to tools) ---------- */

function setStatus(message, kind) {
  const el = els['workspace-status'];
  el.textContent = message || '';
  el.className = 'workspace-status' + (kind === 'error' ? ' is-error' : kind === 'ok' ? ' is-ok' : '');
}

function outputElements() {
  const root = els['workspace-mount'];
  const marked = [...root.querySelectorAll('[data-output]')];
  if (marked.length) return marked;
  return [...root.querySelectorAll('.output, .output-box, textarea[readonly], pre')];
}
function elementText(el) {
  if ('value' in el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.tagName === 'SELECT')) return String(el.value ?? '');
  return String(el.textContent ?? '');
}
function getOutputText() {
  return outputElements().map(elementText).map((s) => s.replace(/\n+$/, '')).filter((s) => s.trim() !== '').join('\n\n');
}

async function copyText(text) {
  const value = typeof text === 'string' ? text : getOutputText();
  if (!value) { setStatus('Nothing to copy yet — run the tool first.', 'error'); return false; }
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
    else throw new Error('clipboard API unavailable');
  } catch {
    // Fallback for older browsers / non-secure contexts.
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    if (!ok) { setStatus('Copy failed — select the result and copy it manually.', 'error'); return false; }
  }
  setStatus('Copied to clipboard.', 'ok');
  return true;
}

function defaultFilename() {
  const marked = els['workspace-mount'].querySelector('[data-output][data-filename]');
  if (marked?.dataset.filename) return marked.dataset.filename;
  const id = currentTool?.id || 'result';
  const isMarkdown = /markdown/i.test(id) || /markdown/i.test(currentTool?.name || '');
  return `${id}.${isMarkdown ? 'md' : 'txt'}`;
}
const MIME = { txt: 'text/plain', md: 'text/markdown', json: 'application/json', csv: 'text/csv', html: 'text/html', svg: 'image/svg+xml', xml: 'application/xml' };
const looksLikeFilename = (s) => typeof s === 'string' && s.length <= 140 && !/[\n\r]/.test(s) && /\.[a-z0-9]{2,5}$/i.test(s.trim());

// Flexible on purpose: download(), download(text), download(filename, text),
// download(text, filename) and download(filename, text, mime) all work.
function downloadResult(a, b, mime) {
  let filename = defaultFilename();
  let content = null;
  if (typeof a === 'string' && typeof b === 'string') {
    if (looksLikeFilename(a) && !looksLikeFilename(b)) { filename = a.trim(); content = b; }
    else if (looksLikeFilename(b)) { content = a; filename = b.trim(); }
    else { filename = a.trim() || filename; content = b; }
  } else if (typeof a === 'string' && a !== '') {
    content = a;
  }
  if (content == null) content = getOutputText();
  if (!content) { setStatus('Nothing to download yet — run the tool first.', 'error'); return false; }
  const ext = (filename.split('.').pop() || 'txt').toLowerCase();
  const blob = new Blob([content], { type: `${mime || MIME[ext] || 'text/plain'};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  setStatus(`Downloaded ${filename}.`, 'ok');
  return true;
}

function clearWorkspace() {
  const root = els['workspace-mount'];
  const fields = [...root.querySelectorAll('input, textarea, select, [contenteditable="true"]')];
  const sources = fields.filter((el) => !el.hasAttribute('data-output'));
  for (const el of fields) {
    if (el.isContentEditable) { el.textContent = ''; continue; }
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (type === 'checkbox' || type === 'radio') el.checked = el.defaultChecked;
    else if (el.tagName === 'SELECT') {
      const def = [...el.options].findIndex((o) => o.defaultSelected);
      el.selectedIndex = def >= 0 ? def : 0;
    } else if (type === 'range') el.value = el.defaultValue || el.min || '';
    else if (type !== 'button' && type !== 'submit' && type !== 'reset') el.value = '';
  }
  // Notify the mounted tool so it recomputes from the now-empty inputs.
  for (const el of (sources.length ? sources : fields)) {
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (!sources.length) {
    for (const el of root.querySelectorAll('.output, .output-box')) {
      if (!('value' in el)) el.textContent = '';
    }
  }
  setStatus('Cleared.', 'ok');
  const first = sources.find((el) => el.offsetParent !== null && !el.disabled);
  first?.focus?.({ preventScroll: true });
}

const toolUrl = () => (currentTool ? `./#${currentTool.id}` : './');
const helpers = {
  copy: copyText,
  download: downloadResult,
  setStatus,
  // v1.50.0 local alerts/progress API for every tool. Notifications
  // only fire if already allowed; permission is requested solely
  // from the permissions centre button, never on load.
  notify: (title, body = '', opts = {}) =>
    Alerts.notifyLocal({ title, body, url: toolUrl(), ...opts }),
  notifyJobDone: (title, body = '', startedAt) =>
    Alerts.notifyJobDone({ title, body, url: toolUrl(), startedAt }),
  alarm: (opts = {}) => Alerts.ringAlarm({ url: toolUrl(), ...opts }),
  stopAlarm: () => Alerts.stopAlarm(),
  progress: (label, opts = {}) =>
    Alerts.createProgress(els['workspace-progress'], { label, ...opts }),
  beginWork: (label) => Alerts.beginWork(label),
  scheduleAlert: (opts = {}) => Alerts.scheduleAlert({ url: toolUrl(), ...opts }),
  acquireWakeLock: () => Alerts.acquireWakeLock(),
  releaseWakeLock: () => Alerts.releaseWakeLock(),
  readFileWithProgress: (file, onProgress) => Alerts.readFileWithProgress(file, onProgress),
  alerts: Alerts,
};


/* Per-mount helpers: a tool that finishes async work after the user has
 * switched away must never write status/progress into the next tool.
 * Every helper is bound to the mount token + tool it was created for. */
function scopedHelpers(token, tool) {
  const live = () => token === openToken && currentTool === tool;
  return {
    ...helpers,
    copy: (text) => (live() ? copyText(text) : Promise.resolve(false)),
    download: (...args) => (live() ? downloadResult(...args) : false),
    setStatus: (msg, kind) => { if (live()) setStatus(msg, kind); },
    progress: (label, opts = {}) => (live() ? helpers.progress(label, opts) : { done() {}, fail() {}, update() {} }),
    notify: (...args) => { if (live()) return helpers.notify(...args); },
    notifyJobDone: (...args) => { if (live()) return helpers.notifyJobDone(...args); },
  };
}

/* ---------- presets (saved tool settings, this device only) ---------- */
const LS_PRESETS = 'vorhand-tools:presets';
function readPresets() { try { return JSON.parse(localStorage.getItem(LS_PRESETS) || '{}'); } catch { return {}; } }
function writePresets(p) { try { localStorage.setItem(LS_PRESETS, JSON.stringify(p)); } catch { /* ignore */ } }
function capturePreset() {
  const values = {};
  els['workspace-mount'].querySelectorAll('[data-field]').forEach((el) => {
    if (el.type === 'file') return;
    values[el.dataset.field] = el.type === 'checkbox' ? el.checked : el.value;
  });
  return values;
}
function applyPreset(values) {
  els['workspace-mount'].querySelectorAll('[data-field]').forEach((el) => {
    if (!(el.dataset.field in values)) return;
    if (el.type === 'checkbox') el.checked = Boolean(values[el.dataset.field]);
    else el.value = values[el.dataset.field];
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
function renderPresets() {
  const box = els['workspace-presets']; if (!box || !currentTool) return;
  const list = readPresets()[currentTool.id] || [];
  box.innerHTML = list.length
    ? '<span class="preset-label">Presets:</span> ' + list.map((p, i) =>
      `<button type="button" class="btn btn-ghost preset-btn" data-preset-load="${i}">${esc(p.name)}</button>` +
      `<button type="button" class="btn btn-ghost preset-del" data-preset-del="${i}" aria-label="Delete preset ${esc(p.name)}">✕</button>`).join(' ')
    : '';
}
els['save-preset']?.addEventListener('click', () => {
  if (!currentTool) return;
  const all = readPresets();
  const list = all[currentTool.id] || [];
  list.push({ name: `Preset ${list.length + 1}`, values: capturePreset() });
  all[currentTool.id] = list.slice(-10);
  writePresets(all); renderPresets();
  setStatus('Preset saved on this device.', 'ok');
});
els['workspace-presets']?.addEventListener('click', (event) => {
  const load = event.target.closest('[data-preset-load]');
  const del = event.target.closest('[data-preset-del]');
  if (!currentTool || (!load && !del)) return;
  const all = readPresets(); const list = all[currentTool.id] || [];
  if (load && list[Number(load.dataset.presetLoad)]) {
    applyPreset(list[Number(load.dataset.presetLoad)].values);
    setStatus('Preset loaded.', 'ok');
  } else if (del) {
    list.splice(Number(del.dataset.presetDel), 1);
    all[currentTool.id] = list; writePresets(all); renderPresets();
  }
});

els['copy-result'].addEventListener('click', () => copyText());
els['download-result'].addEventListener('click', () => downloadResult());
els['clear-workspace'].addEventListener('click', clearWorkspace);

/* ---------- favourites (hearts) / recent ---------- */

const isFavourite = (id) => favourites.includes(id);
function saveFavMeta(tool) {
  try {
    const meta = JSON.parse(localStorage.getItem(LS_FAV_META) || '{}');
    meta['./#' + tool.id] = { title: toolName(tool), icon: toolIcon(tool), line: 'Tools · ' + categoryLabel(tool) };
    localStorage.setItem(LS_FAV_META, JSON.stringify(meta));
  } catch { /* ignore */ }
}

function syncPinButtons(id) {
  document.querySelectorAll(`[data-pin-id="${CSS.escape(id)}"]`).forEach((btn) => {
    const on = isFavourite(id);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', `${on ? 'Remove' : 'Add'} ${toolName(byId.get(id) || { id })} ${on ? 'from' : 'to'} favourites`);
    btn.title = on ? 'Remove from favourites' : 'Add to favourites';
    btn.textContent = on ? '❤️' : '🤍';
  });
  if (currentTool?.id === id) {
    els['workspace-pin'].setAttribute('aria-pressed', String(isFavourite(id)));
    els['workspace-pin-label'].textContent = isFavourite(id) ? 'Favourited' : 'Favourite';
    const icon = els['workspace-pin'].querySelector('[aria-hidden="true"]');
    if (icon) icon.textContent = isFavourite(id) ? '❤️' : '🤍';
  }
}

function togglePin(id) {
  if (!byId.has(id)) return;
  favourites = isFavourite(id) ? favourites.filter((x) => x !== id) : [id, ...favourites];
  saveIds(LS_FAVOURITES, favourites);
  if (isFavourite(id)) saveFavMeta(byId.get(id));
  syncPinButtons(id);
  renderPresets();
  renderPresets();
  renderPinned();
  renderPills(); // favourites count
  if (filter.type === 'favourites' && !query) renderResults();
}

function addRecent(id) {
  recent = [id, ...recent.filter((x) => x !== id)].slice(0, RECENT_MAX);
  saveIds(LS_RECENT, recent);
  renderRecent();
}

/* ---------- card rendering ---------- */

const pinBtnHtml = (tool) => `
  <button class="pin-btn heart-btn" type="button" data-heart data-pin-id="${esc(tool.id)}"
    aria-pressed="${isFavourite(tool.id)}"
    aria-label="${isFavourite(tool.id) ? 'Remove' : 'Add'} ${esc(toolName(tool))} ${isFavourite(tool.id) ? 'from' : 'to'} favourites"
    title="${isFavourite(tool.id) ? 'Remove from favourites' : 'Add to favourites'}">${isFavourite(tool.id) ? '❤️' : '🤍'}</button>`;

function reasonText(reason) {
  if (typeof reason === 'string') return reason;
  if (reason && typeof reason === 'object') return String(reason.label || reason.reason || reason.text || '');
  return '';
}

function cardHtml(tool, reasons) {
  const chips = asArray(reasons).map(reasonText).filter(Boolean).slice(0, 3);
  return `
  <article class="tool-card${tool.available ? '' : ' is-queued'}" data-card-id="${esc(tool.id)}">
    <button class="card-open" type="button" data-open-id="${esc(tool.id)}"
      aria-label="Open ${esc(toolName(tool))}${tool.available ? '' : ` (${esc(phaseLabel(tool))}, not live yet)`}">
      <span class="card-top">
        <span class="card-icon" aria-hidden="true">${esc(toolIcon(tool))}</span>
        <span class="card-name">${esc(toolName(tool))}</span>
      </span>
      <span class="card-meta">
        ${toolNumber(tool) ? `<span>${esc(toolNumber(tool))}</span>` : ''}
        <span class="card-cat">${esc(categoryLabel(tool))}</span>
        ${badgeHtml(tool)}
      </span>
      <span class="card-desc">${esc(shortDesc(tool))}</span>
      ${chips.length ? `<span class="card-reasons">${chips.map((r) => `<span class="chip">${esc(r)}</span>`).join('')}</span>` : ''}
    </button>
    ${pinBtnHtml(tool)}
  </article>`;
}

const miniHtml = (tool) => `
  <div class="mini-card">
    <button class="mini-open" type="button" data-open-id="${esc(tool.id)}">
      <span class="mini-icon" aria-hidden="true">${esc(toolIcon(tool))}</span>
      <span class="mini-text">
        <span class="mini-name">${esc(toolName(tool))}</span>
        <span class="mini-meta">${esc(categoryLabel(tool))} · ${esc(phaseLabel(tool))}</span>
      </span>
    </button>
    ${pinBtnHtml(tool)}
  </div>`;

function renderQuick() {
  const items = QUICK_IDS.map((id) => byId.get(id)).filter(Boolean);
  els['quick-access'].innerHTML = items.map((tool) => `
    <button class="quick-item" type="button" data-open-id="${esc(tool.id)}">
      <span class="quick-icon" aria-hidden="true">${esc(toolIcon(tool))}</span>
      <span class="quick-name">${esc(toolName(tool))}</span>
      <span class="quick-badge${tool.available ? '' : ' is-queued'}">${tool.available ? '● LIVE' : esc(phaseLabel(tool).toUpperCase())}</span>
    </button>`).join('');
  els['quick-section'].hidden = items.length === 0 || Boolean(query);
}

function renderPinned() {
  const items = favourites.map((id) => byId.get(id)).filter(Boolean);
  els['pinned-grid'].innerHTML = items.length ? items.map(miniHtml).join('')
    : '<p class="fav-empty">No favourites yet — tap 🤍 on any tool and it will live here.</p>';
  const title = document.getElementById('pinned-title');
  if (title) title.textContent = `❤️ Your favourites (${items.length})`;
  els['pinned-section'].hidden = Boolean(query);
}
function renderRecent() {
  const items = recent.map((id) => byId.get(id)).filter(Boolean);
  els['recent-grid'].innerHTML = items.map(miniHtml).join('');
  els['recent-section'].hidden = items.length === 0 || Boolean(query);
}

function renderShelves() {
  els['task-shelves'].innerHTML = SHELVES.map((shelf) => {
    const count = tools.filter((t) => asArray(t.shelves).includes(shelf.id)).length;
    const live = tools.filter((t) => t.available && asArray(t.shelves).includes(shelf.id)).length;
    const active = filter.type === 'shelf' && filter.value === shelf.id;
    return `
    <button class="shelf" type="button" data-shelf-id="${esc(shelf.id)}" aria-pressed="${active}">
      <span class="shelf-icon" aria-hidden="true">${esc(shelf.icon)}</span>
      <span class="shelf-text">
        <span class="shelf-label">${esc(shelf.label)}</span>
        <span class="shelf-desc">${esc(shelf.desc)}</span>
      </span>
      ${count ? `<span class="shelf-count" title="${live} live now">${count}</span>` : ''}
    </button>`;
  }).join('');
  els['shelves-section'].hidden = Boolean(query);
}

function renderPills() {
  const pill = (type, value, label, count, title) => {
    const active = filter.type === type && (value == null || filter.value === value);
    return `<button class="pill" type="button" data-pill-type="${esc(type)}" data-pill-value="${esc(value ?? '')}"
      aria-pressed="${active}"${title ? ` title="${esc(title)}"` : ''}>${esc(label)}<span class="pill-count">${count}</span></button>`;
  };
  els['category-pills'].innerHTML = [
    pill('all', null, 'All tools', tools.length),
    pill('favourites', null, '❤️ Favourites', favourites.length),
    ...categories.map((cat) => {
      const code = String(cat.code ?? cat.label);
      const count = tools.filter((t) => String(t.cat ?? '') === code).length;
      return pill('cat', code, cat.pill || cat.label || code, count, cat.label || code);
    }),
  ].join('');
}

/* ---------- filtering + results ---------- */

function matchesFilter(tool) {
  if (filter.type === 'favourites') return isFavourite(tool.id);
  if (filter.type === 'cat') return String(tool.cat ?? '') === String(filter.value);
  if (filter.type === 'shelf') return asArray(tool.shelves).includes(filter.value);
  return true;
}

function browseList() {
  return tools.filter(matchesFilter).slice().sort((a, b) =>
    Number(b.available) - Number(a.available) || (a.n ?? 9999) - (b.n ?? 9999));
}

function resultsHeading() {
  if (query) return `Results for “${query}”`;
  if (filter.type === 'favourites') return '❤️ Your favourite tools';
  if (filter.type === 'shelf') return SHELVES.find((s) => s.id === filter.value)?.label || 'Browse tools';
  if (filter.type === 'cat') {
    const cat = catByCode.get(String(filter.value));
    return cat?.label || String(filter.value);
  }
  return 'Browse tools';
}

const CAT_DESC = {
  A: 'Text, writing and list tools.', B: 'Images, graphics and colour tools.',
  C: 'PDFs, files and data-format tools.', D: 'Developer, web and networking tools.',
  E: 'Security, cryptography and privacy tools.', F: 'Finance, maths and converters.',
  G: 'Everyday utilities, hardware and randomisers.', H: 'Video converters and editors.',
  I: 'Audio extraction, converters and sound tools.', J: 'Hardware, network and power tools.',
  K: 'OSINT, geolocation and investigation tools.', L: 'Siddur, zmanim and Jewish tools — Hebrew prayer text first, by nusach.',
  M: 'Everyday and extra utilities.', N: 'Create, play and extract tools.',
  O: 'Education and learning tools.', Q: 'Science, engineering and RF tools.',
  R: 'Home, DIY, automotive, construction and garden tools.',
  P: 'Travel and navigation tools.', S: 'Specialist and everyday-life tools.',
};
function renderCatHead(shown) {
  const head = document.getElementById('cat-head');
  if (!head) return;
  if (filter.type === 'all' && !query) {
    head.hidden = false;
    head.innerHTML = `<h2>Explore all tools</h2><p>${tools.length} tools in ${categories.length} categories. `
      + 'Pick a category above to browse it on its own, or search — search works inside the chosen category too.</p>';
    return;
  }
  let name = resultsHeading();
  let total = tools.length;
  let desc = '';
  if (filter.type === 'cat') {
    const cat = catByCode.get(String(filter.value));
    name = cat?.label || String(filter.value);
    total = tools.filter((x) => String(x.cat ?? '') === String(filter.value)).length;
    desc = CAT_DESC[String(filter.value)] || '';
  } else if (filter.type === 'favourites') { total = favourites.length; desc = 'Your favourited tools, saved on this device.'; }
  else if (filter.type === 'shelf') { desc = SHELVES.find((s) => s.id === filter.value)?.desc || ''; }
  head.hidden = false;
  head.innerHTML = `<h2>${esc(name)}</h2><p>${esc(desc)} Showing <span class="cat-count">${shown}</span> of ${total}`
    + `${query ? ' matching your search in this category' : ''}.</p>`
    + '<button class="btn btn-ghost" type="button" data-cat-back>← Explore all categories</button>';
  head.querySelector('[data-cat-back]')?.addEventListener('click', () => {
    filter = { type: 'all', value: null };
    renderPills(); renderResults();
    document.getElementById('results-heading')?.scrollIntoView();
  });
}
function renderResults() {
  let entries; // [{tool, reasons}]
  if (query) {
    let hits = [];
    try { hits = asArray(searchTools(query, tools.filter(matchesFilter), 40)); } catch { hits = []; }
    entries = hits
      .map((hit) => (hit && hit.tool ? { tool: hit.tool, reasons: hit.reasons } : null))
      .filter((e) => e && byId.has(e.tool.id) && matchesFilter(e.tool));
  } else {
    entries = browseList().map((tool) => ({ tool, reasons: [] }));
  }
  shownTools = entries.map((e) => e.tool);
  activeIndex = -1;
  els['results-heading'].textContent = resultsHeading();
  renderCatHead(entries.length);
  els['count-summary'].textContent =
    `${shownTools.length} tool${shownTools.length === 1 ? '' : 's'} shown · ${availableTools.length} available now · ${tools.length} registered`;
  els['results-grid'].innerHTML = entries.map((e) => cardHtml(e.tool, e.reasons)).join('');
  els['empty-state'].hidden = shownTools.length > 0;
  els['results-grid'].hidden = shownTools.length === 0;
}

function renderBrowseSections() {
  renderQuick(); renderPinned(); renderRecent(); renderShelves();
}

function setFilter(type, value) {
  filter = { type, value: value ?? null };
  try {
    const url = new URL(location.href);
    if (type === 'cat' && value) url.searchParams.set('cat', value);
    else url.searchParams.delete('cat');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  } catch { /* ignore */ }
  renderPills(); renderShelves(); renderResults();
}

function setQuery(value, { updateInput = false } = {}) {
  query = String(value || '').trim();
  if (updateInput) els['tool-search'].value = query;
  els['search-clear'].hidden = !els['tool-search'].value;
  document.body.classList.toggle('searching', Boolean(query));
  renderBrowseSections();
  renderResults();
}

/* ---------- workspace: open / close ---------- */

function setActionsEnabled(enabled) {
  for (const id of ['copy-result', 'download-result', 'clear-workspace']) els[id].disabled = !enabled;
}

function teardownMount() {
  openToken += 1;
  try {
    if (typeof mountCleanup === 'function') mountCleanup();
    else if (mountCleanup && typeof mountCleanup.destroy === 'function') mountCleanup.destroy();
    else if (mountCleanup && typeof mountCleanup.cleanup === 'function') mountCleanup.cleanup();
  } catch { /* a tool's cleanup must never break the shell */ }
  mountCleanup = null;
  // Clear every shared surface so nothing from the previous tool can
  // leak into the next: mount DOM (output/chips/previews), status,
  // progress and preset buttons all reset on switch/close.
  if (els['workspace-mount']) els['workspace-mount'].innerHTML = '';
  if (els['workspace-progress']) els['workspace-progress'].innerHTML = '';
  if (els['workspace-presets']) els['workspace-presets'].innerHTML = '';
  setStatus('');
}

function relatedAvailable(tool) {
  const shelves = asArray(tool.shelves);
  const scored = availableTools.filter((t) => t.id !== tool.id).map((t) => {
    let score = 0;
    if (asArray(t.shelves).some((s) => shelves.includes(s))) score += 2;
    if (String(t.cat ?? '') === String(tool.cat ?? '')) score += 2;
    const quickAt = QUICK_IDS.indexOf(t.id);
    if (quickAt >= 0) score += (QUICK_IDS.length - quickAt) / 100;
    return { tool: t, score };
  }).sort((a, b) => b.score - a.score || (a.tool.n ?? 9999) - (b.tool.n ?? 9999));
  const related = scored.filter((s) => s.score >= 2).map((s) => s.tool);
  return (related.length ? related : scored.map((s) => s.tool)).slice(0, 6);
}

function renderQueuedDetail(tool) {
  const subs = asArray(tool.sub).filter(Boolean);
  const keywords = asArray(tool.keywords).filter(Boolean).slice(0, 8);
  const related = relatedAvailable(tool);
  els['workspace-mount'].innerHTML = `
    <div class="detail-note">
      <strong>Not live yet — and not faked.</strong>
      ${esc(toolName(tool))} is registered in the ${tools.length}-tool roadmap and builds in a later phase
      (${esc(phaseLabel(tool))}). There is no stub pretending to work here; heart it and it will be one tap away when it ships.
    </div>
    <dl class="detail-list">
      <li><span class="detail-key">CATEGORY</span><span>${esc(categoryLabel(tool))}</span></li>
      <li><span class="detail-key">STATUS</span><span>${esc(phaseLabel(tool))} · registered, not yet built</span></li>
      ${subs.length ? `<li><span class="detail-key">COVERS</span><span class="chip-row">${subs.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</span></li>` : ''}
      ${keywords.length ? `<li><span class="detail-key">KEYWORDS</span><span class="chip-row">${keywords.map((k) => `<span class="chip">${esc(k)}</span>`).join('')}</span></li>` : ''}
    </dl>
    ${related.length ? `
      <h3 class="related-title">Live now — closest matches</h3>
      <div class="mini-grid">${related.map(miniHtml).join('')}</div>` : ''}`;
  setActionsEnabled(false);
  setStatus(`${phaseLabel(tool)} — registered in the roadmap, not live yet. Heart it to find it fast when it ships.`);
}


/* ---------- full file access (v1.50.0) ----------
 * Every tool file input gets its accept broadened with extensions
 * Android hides, plus a "Show all files" toggle that swaps accept
 * to the all-files wildcard before the picker opens — so the full
 * Files app shows instead of only the photo picker. The main
 * "Open a file…" input is all-files from the start. */
function enhanceFileInputs(root) {
  if (!root?.querySelectorAll) return;
  root.querySelectorAll('input[type="file"]').forEach((input) => {
    if (input.dataset.fileAccessEnhanced || input.hasAttribute('data-open-file-input')) return;
    input.dataset.fileAccessEnhanced = '1';
    input.dataset.originalAccept = input.getAttribute('accept') || '';
    applyShowAllFiles(input, false);
    const field = input.closest('.field') || input.parentElement;
    if (!field || field.querySelector(`[data-show-all-files-for="${CSS.escape(input.id || '')}"]`)) return;
    const label = document.createElement('label');
    label.className = 'file-access-toggle';
    label.dataset.showAllFilesFor = input.id || '';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.dataset.showAllFiles = '1';
    box.setAttribute('aria-label', 'Show all files in the file picker');
    const text = document.createElement('span');
    text.textContent = 'Show all files (full Files app, not just photos)';
    label.append(box, text);
    box.addEventListener('change', () => applyShowAllFiles(input, box.checked));
    field.appendChild(label);
  });
}

async function mountLiveTool(tool, token) {
  els['workspace-mount'].innerHTML = `<p class="loading-note" role="status">Loading ${esc(toolName(tool))}…</p>`;
  setActionsEnabled(false);
  setStatus('');
  try {
    const cat = String(tool.cat || 'A').toLowerCase();
    const mod = await import(`./tools-cat-${cat}.js?v=1.73.0`);
    if (token !== openToken || currentTool?.id !== tool.id) return; // superseded while loading
    const mountFn = mod[`mountCat${cat.toUpperCase()}`];
    if (typeof mountFn !== 'function') throw new Error('category module missing');
    // Fresh container per mount: async callbacks from a previous tool
    // hold a reference to their own (now detached) container, so late
    // writes can never land in the next tool's output/preview/chips.
    els['workspace-mount'].innerHTML = '';
    const container = document.createElement('div');
    container.className = 'workspace-tool-root';
    container.dataset.toolId = tool.id;
    els['workspace-mount'].appendChild(container);
    const cleanup = mountFn(tool.id, container, scopedHelpers(token, tool));
    if (token !== openToken || currentTool !== tool) {
      try { if (typeof cleanup === 'function') cleanup(); } catch { /* ignore */ }
      container.remove();
      return;
    }
    mountCleanup = cleanup ?? null;
    enhanceFileInputs(container);
    setActionsEnabled(true);
    if (!els['workspace-status'].textContent) {
      setStatus('Live — runs entirely on this device. Nothing is uploaded.', 'ok');
    }
  } catch (err) {
    if (token !== openToken || currentTool?.id !== tool.id) return;
    els['workspace-mount'].innerHTML = `
      <p class="error">This live tool failed to load (${esc(err?.message || 'unknown error')}). Check your connection and try again — your inputs were not sent anywhere.</p>
      <p style="margin-top:1rem"><button class="btn btn-primary" type="button" data-retry-id="${esc(tool.id)}">Retry loading</button></p>`;
    setActionsEnabled(false);
    setStatus('Tool failed to load.', 'error');
  }
}

function openTool(id, { pushHash = true, focus = true } = {}) {
  const tool = byId.get(id);
  if (!tool) return Promise.resolve(false);
  teardownMount();
  const token = openToken;
  currentTool = tool;
  addRecent(id);

  els['workspace'].hidden = false;
  document.body.classList.add('workspace-open');
  els['workspace-pin'].hidden = false;
  els['workspace-meta'].textContent =
    [toolNumber(tool), categoryLabel(tool).toUpperCase(), phaseLabel(tool).toUpperCase(), `v${VERSION}`]
      .filter(Boolean).join(' · ');
  els['workspace-title'].textContent = `${toolIcon(tool)} ${toolName(tool)}`;
  els['workspace-desc'].textContent = tool.desc || '';
  const howSteps = asArray(tool.how).filter(Boolean);
  if (howSteps.length || tool.example) {
    els['workspace-how'].hidden = false;
    els['workspace-how'].innerHTML = '<h3>What this does</h3>'
      + (howSteps.length ? `<ol>${howSteps.map((step) => `<li>${esc(step)}</li>`).join('')}</ol>` : '')
      + (tool.example ? `<p class="workspace-example"><span>Example</span> ${esc(tool.example)}</p>` : '');
  } else {
    els['workspace-how'].hidden = true;
    els['workspace-how'].innerHTML = '';
  }
  syncPinButtons(id);

  if (pushHash && location.hash !== `#${encodeURIComponent(id)}`) {
    try { history.pushState({ lazerTool: id }, '', `#${encodeURIComponent(id)}`); workspacePushed = true; }
    catch { location.hash = id; }
  }
  els['workspace-back'].innerHTML = pickerReturn
    ? '<span aria-hidden="true">←</span> Back to picker'
    : '<span aria-hidden="true">←</span> All tools';

  const mounted = tool.available ? mountLiveTool(tool, token) : Promise.resolve(renderQueuedDetail(tool));

  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  els['workspace'].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  if (focus) els['workspace-title'].focus({ preventScroll: true });
  return mounted.then(() => true);
}

function closeWorkspace({ pushHash = true, returnFocus = true } = {}) {
  if (els['workspace'].hidden) return;
  clearPending(); // an opened/shared file never lingers after leaving
  const wasId = currentTool?.id;
  teardownMount();
  currentTool = null;
  workspacePushed = false;
  pickerReturn = null;
  els['workspace'].hidden = true;
  document.body.classList.remove('workspace-open');
  els['workspace-mount'].innerHTML = '';
  setStatus('');
  if (pushHash) {
    try { history.pushState(null, '', location.pathname + location.search); } catch { /* ignore */ }
  }
  if (returnFocus) {
    const card = wasId && document.querySelector(`#results-grid [data-open-id="${CSS.escape(wasId)}"]`);
    (card || els['tool-search']).focus({ preventScroll: false });
  }
}

els['workspace-back'].addEventListener('click', () => {
  if (pickerReturn && currentTool) {
    const picker = pickerReturn;
    pickerReturn = null;
    teardownMount();
    currentTool = null;
    workspacePushed = false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* ignore */ }
    showPicker(picker);
    return;
  }
  // Use real history so browser Back does not reopen the tool.
  if (workspacePushed) { workspacePushed = false; history.back(); }
  else closeWorkspace({ pushHash: false });
});
els['workspace-pin'].addEventListener('click', () => { if (currentTool) togglePin(currentTool.id); });


/* ---------- local short-link resolver (tool 198) ----------
 * #go=CODE resolves an alias saved on THIS device (localStorage) and
 * redirects straight there. #go64=... carries the destination encoded
 * in the link itself, works anywhere, and always shows a warning page
 * naming the destination first (open-redirect abuse guard). Only
 * http/https destinations are ever followed. */
const LS_SHORTLINKS = 'vorhand-tools:shortlinks';
function safeHttpUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return /^https?:$/.test(url.protocol) ? url.toString() : null;
  } catch { return null; }
}
function showGoWarning({ title, bodyHtml }) {
  teardownMount();
  currentTool = null;
  els['workspace'].hidden = false;
  document.body.classList.add('workspace-open');
  els['workspace-pin'].hidden = false;
  els['workspace-meta'].textContent = 'LOCAL SHORT LINK · v' + VERSION;
  els['workspace-title'].textContent = title;
  els['workspace-desc'].textContent = '';
  els['workspace-how'].hidden = true;
  els['workspace-how'].innerHTML = '';
  els['workspace-mount'].innerHTML = bodyHtml;
  setActionsEnabled(false);
  setStatus('');
  els['workspace'].scrollIntoView({ block: 'start' });
}
function handleGoHash() {
  const raw = location.hash.replace(/^#/, '');
  const go = raw.match(/^go=([a-z0-9][a-z0-9-]{1,30})$/i);
  const go64 = raw.match(/^go64=([A-Za-z0-9_-]+)$/);
  if (!go && !go64) return false;
  if (go) {
    let store = {};
    try { store = JSON.parse(localStorage.getItem(LS_SHORTLINKS) || '{}'); } catch { store = {}; }
    const target = safeHttpUrl(store[go[1].toLowerCase()]);
    if (target) { location.replace(target); return true; }
    showGoWarning({
      title: '🔗 Short link not found on this device',
      bodyHtml: `<div class="detail-note"><strong>#go=${esc(go[1])} is a local alias.</strong>
        Aliases created with the Link Cleaner &amp; Local Shortener live only in the browser
        where they were made — there is no server behind them, so they cannot resolve on
        other devices. <a href="#link-cleaner-and-local-shortener">Open the link cleaner</a>
        to create aliases here, or ask the sender for an encoded link instead.</div>`,
    });
    return true;
  }
  let target = null;
  try {
    const b64 = go64[1].replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    target = safeHttpUrl(new TextDecoder().decode(bytes));
  } catch { target = null; }
  if (!target) {
    showGoWarning({
      title: '🔗 That encoded link is not valid',
      bodyHtml: `<div class="detail-note"><strong>Refusing to redirect.</strong>
        The destination encoded in this link is missing, malformed, or not an http/https
        address. Nothing was opened. <a href="#link-cleaner-and-local-shortener">Open the link cleaner</a>.</div>`,
    });
    return true;
  }
  const host = new URL(target).hostname;
  showGoWarning({
    title: '🔗 Continue to this destination?',
    bodyHtml: `<div class="detail-note"><strong>Someone shared an encoded link with you.</strong>
      It points to <strong>${esc(host)}</strong>:
      <p class="mono" style="word-break:break-all">${esc(target)}</p>
      <p>Only continue if you trust where it came from and the host is who you expect.
      This warning is shown every time — encoded links never redirect silently.</p>
      <p><a class="btn btn-primary" href="${esc(target)}" rel="noopener noreferrer">Continue to ${esc(host)} →</a>
      <a class="btn btn-ghost" href="#link-cleaner-and-local-shortener">Cancel — open link cleaner</a></p></div>`,
  });
  return true;
}

function toolIdFromHash() {
  const raw = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (!raw) return null;
  const id = raw.startsWith('tool=') ? raw.slice(5) : raw;
  return byId.has(id) ? id : null;
}
window.addEventListener('hashchange', () => {
  if (handleGoHash()) return;
  const id = toolIdFromHash();
  if (id && id !== currentTool?.id) openTool(id, { pushHash: false });
  // Only an empty hash closes the tool; in-tool anchors must not.
  else if (!location.hash && currentTool) closeWorkspace({ pushHash: false, returnFocus: true });
});

/* ---------- permissions centre (v1.50.0) ----------
 * Status is read-only; permission is requested only from these
 * buttons (a user tap), never on page load. */
async function renderPermissions() {
  const list = $('perm-list');
  if (!list) return;
  const states = await Alerts.permissionStates();
  const pack = (() => {
    try { return JSON.parse(localStorage.getItem('vorhand-pwa:pack') || 'null'); }
    catch { return null; }
  })();
  const usage = states.storageUsage && states.storageUsage.usage != null
    ? ` (${(states.storageUsage.usage / 1048576).toFixed(1)} MB used on this device)` : '';
  const rows = [
    ['🔔 Notifications', Alerts.permissionLabel(states.notifications) +
      ' — timer/alarm/job alerts, created on this device only'],
    ['📱 Installed app', states.installed ? '✓ Installed (standalone)' : 'Not installed — use “Download for offline use”, then install'],
    ['⬇ Offline pack', pack ? `✓ Saved v${pack.version}` : 'Not saved yet — nothing is cached until you press download'],
    ['💾 Persistent storage', Alerts.permissionLabel(states.persistentStorage) + usage],
    ['☀ Keep screen awake', states.wakeLock === 'unsupported'
      ? 'Not supported in this browser'
      : 'Available — timer tools can hold it while running'],
    ['📷 Camera', Alerts.permissionLabel(states.camera) + ' — asked only inside camera tools'],
    ['🎙 Microphone', Alerts.permissionLabel(states.microphone) + ' — asked only inside mic tools'],
    ['📍 Location', Alerts.permissionLabel(states.location) + ' — asked only inside location tools'],
    ['📤 Android Share', 'After installing from Chrome, use Share → LAZER Tools from Gallery/Files — Android does not list web apps in “Open with”. If it is missing from Share, uninstall the old shortcut/app and install again from Chrome to re-register it'],
    ['📂 File access', 'Per pick through the system Files picker — “Open a file…” shows all file types (full Files app, not just photos), and every tool picker has a “Show all files” toggle. Web apps cannot be granted blanket filesystem access; you choose each file, nothing is uploaded' +
      (supportsFileSystemAccess(window) ? '. This browser also supports the enhanced desktop file picker, which the Open button uses.' : '.') ],
  ];
  list.innerHTML = rows.map(([name, value]) =>
    `<li><strong>${esc(name)}:</strong> ${esc(value)}</li>`).join('');
  const testBtn = $('perm-test');
  if (testBtn) testBtn.hidden = states.notifications !== 'granted';
  const enableBtn = $('perm-notifications');
  if (enableBtn) {
    enableBtn.disabled = states.notifications === 'granted' || states.notifications === 'unsupported';
    enableBtn.textContent = states.notifications === 'granted'
      ? '🔔 Notifications on'
      : states.notifications === 'denied'
        ? '🔔 Notifications blocked — allow in browser settings'
        : '🔔 Enable notifications';
  }
}
$('perm-notifications')?.addEventListener('click', async () => {
  const result = await Alerts.requestNotificationPermission();
  if (result === 'granted') {
    Alerts.notifyLocal({ title: 'LAZER Tools alerts on', body: 'Timers and finished jobs can now notify you — all local, no server.', url: './' });
  }
  renderPermissions();
});
$('perm-test')?.addEventListener('click', () => {
  Alerts.notifyLocal({ title: 'Test notification', body: 'That worked. Timer and job alerts will look like this.', url: './' });
});
$('perm-persist')?.addEventListener('click', async () => {
  await Alerts.requestPersistentStorage();
  renderPermissions();
});
const syncPermissionsToggle = () => {
  const panel = $('permissions-panel');
  $('permissions-toggle')?.setAttribute('aria-expanded', String(Boolean(panel?.open)));
};
$('permissions-toggle')?.addEventListener('click', () => {
  const nav = document.querySelector('.u-nav.is-open');
  if (nav) { nav.classList.remove('is-open'); document.querySelector('.u-menu-btn')?.setAttribute('aria-expanded', 'false'); }
  const panel = $('permissions-panel');
  if (!panel) return;
  panel.open = !panel.open;
  syncPermissionsToggle();
  if (panel.open) {
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    renderPermissions();
  }
});
$('permissions-panel')?.addEventListener('toggle', () => { syncPermissionsToggle(); renderPermissions(); });
syncPermissionsToggle();
// Esc closes open panels (alerts/tips) instead of leaving them stuck open.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  for (const id of ['permissions-panel', 'tips-panel']) {
    const panel = $(id);
    if (panel?.open) { panel.open = false; syncPermissionsToggle(); event.stopImmediatePropagation(); return; }
  }
});
renderPermissions();

// Snooze tapped on a notification: the service worker messages the
// open page; timer tools listen for this to restart for 1 minute.
if (navigator.serviceWorker) {
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'vorhand-snooze') {
      window.dispatchEvent(new CustomEvent('vorhand-snooze', { detail: event.data }));
    }
  });
}

/* ---------- global click delegation ---------- */

document.addEventListener('click', (event) => {
  const pinBtn = event.target.closest('[data-pin-id]');
  if (pinBtn) { event.preventDefault(); togglePin(pinBtn.dataset.pinId); return; }

  const retry = event.target.closest('[data-retry-id]');
  if (retry) { openTool(retry.dataset.retryId, { pushHash: false }); return; }

  const shelfBtn = event.target.closest('[data-shelf-id]');
  if (shelfBtn) {
    const shelf = SHELVES.find((s) => s.id === shelfBtn.dataset.shelfId);
    if (!shelf) return;
    if (filter.type === 'shelf' && filter.value === shelf.id) { setFilter('all', null); return; }
    if (tools.some((t) => asArray(t.shelves).includes(shelf.id))) {
      if (query) setQuery('', { updateInput: true });
      setFilter('shelf', shelf.id);
    } else {
      // No registry shelf tags yet: fall back to a curated search for the job.
      setFilter('all', null);
      setQuery(shelf.fallback, { updateInput: true });
    }
    els['results-heading'].scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const pillBtn = event.target.closest('[data-pill-type]');
  if (pillBtn) {
    setFilter(pillBtn.dataset.pillType, pillBtn.dataset.pillValue || null);
    return;
  }

  const descToggle = event.target.closest('[data-openwith-desc-toggle]');
  if (descToggle) {
    const desc = document.getElementById(descToggle.getAttribute('aria-controls'));
    const expanded = descToggle.getAttribute('aria-expanded') === 'true';
    descToggle.setAttribute('aria-expanded', String(!expanded));
    if (desc) desc.hidden = expanded;
    const label = descToggle.querySelector('[data-openwith-desc-label]');
    if (label) label.textContent = expanded ? 'Show description' : 'Hide description';
    return;
  }

  const pickBtn = event.target.closest('[data-openwith-id]');
  if (pickBtn) { choosePendingTool(pickBtn.dataset.openwithId); return; }
  if (event.target.closest('[data-openwith-close]')) {
    clearPending();
    closeWorkspace({ returnFocus: false });
    return;
  }
  if (event.target.closest('[data-open-file-btn]')) {
    // Desktop Chrome/Edge: File System Access picker, all file types.
    // Everywhere else (incl. Android): the all-files <input>, which
    // opens the full Files app instead of the photo picker.
    pickFilesWithFileSystemAccess(window, { multiple: true }).then((files) => {
      if (files?.length) { openFilesPicker(files, 'file-system-access'); return; }
      if (files === null) document.querySelector('[data-open-file-input]')?.click();
      // files === [] means the user cancelled: do not pop a second picker.
    });
    return;
  }

  const openBtn = event.target.closest('[data-open-id]');
  if (openBtn) openTool(openBtn.dataset.openId);
});

/* ---------- search + keyboard ---------- */

els['search-form'].addEventListener('submit', (event) => {
  event.preventDefault();
  if (shownTools.length) openTool(shownTools[Math.max(activeIndex, 0)].id);
});
els['tool-search'].addEventListener('input', (event) => setQuery(event.target.value));
els['search-clear'].addEventListener('click', () => {
  setQuery('', { updateInput: true });
  els['tool-search'].focus();
});
els['empty-clear'].addEventListener('click', () => {
  setFilter('all', null);
  setQuery('', { updateInput: true });
  els['tool-search'].focus();
});

const isTypingTarget = (el) => Boolean(el) && (
  el.isContentEditable ||
  ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
);

function focusResult(index) {
  if (!shownTools.length) return;
  activeIndex = Math.max(0, Math.min(index, shownTools.length - 1));
  const cards = els['results-grid'].querySelectorAll('.tool-card');
  cards.forEach((card, i) => card.classList.toggle('is-active', i === activeIndex));
  cards[activeIndex]?.querySelector('.card-open')?.focus({ preventScroll: false });
}

document.addEventListener('keydown', (event) => {
  const search = els['tool-search'];
  const inSearch = document.activeElement === search;
  const onCard = Boolean(document.activeElement?.closest?.('#results-grid .card-open'));

  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    if (!els['workspace'].hidden) return; // picker/workspace owns the screen
    event.preventDefault();
    search.focus(); search.select();
    return;
  }
  if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !isTypingTarget(document.activeElement)) {
    event.preventDefault();
    search.focus(); search.select();
    return;
  }
  if (event.key === 'Escape') {
    if (inSearch || query) {
      // First Esc clears the search (keeping focus to type again); second blurs.
      if (query || search.value) setQuery('', { updateInput: true });
      else if (inSearch) search.blur();
    } else if (currentTool && !isTypingTarget(document.activeElement)) {
      closeWorkspace();
    }
    return;
  }
  if (event.key === 'ArrowDown' && (inSearch || onCard)) {
    event.preventDefault();
    focusResult(inSearch ? 0 : activeIndex + 1);
  } else if (event.key === 'ArrowUp' && onCard) {
    event.preventDefault();
    if (activeIndex <= 0) { activeIndex = -1; search.focus(); }
    else focusResult(activeIndex - 1);
  } else if (event.key === 'ArrowRight' && onCard) {
    event.preventDefault(); focusResult(activeIndex + 1);
  } else if (event.key === 'ArrowLeft' && onCard) {
    event.preventDefault(); focusResult(activeIndex - 1);
  } else if (event.key === 'Enter' && inSearch) {
    event.preventDefault();
    if (shownTools.length) openTool(shownTools[Math.max(activeIndex, 0)].id);
  }
});

// Keep the active highlight honest when a card is focused by mouse/tap/tab.
els['results-grid'].addEventListener('focusin', (event) => {
  const card = event.target.closest('.tool-card');
  if (!card) return;
  const cards = [...els['results-grid'].querySelectorAll('.tool-card')];
  activeIndex = cards.indexOf(card);
  cards.forEach((c, i) => c.classList.toggle('is-active', i === activeIndex));
});


/* ---------- "Open with" / share-target picker (v1.50.0) ----------
 * A file or link arrives from desktop "Open with" (launchQueue;
 * Chrome/Edge/ChromeOS only), the Android/desktop share sheet
 * (service worker -> ?shared=file / ?share=1), the
 * in-app "Open a file…" button (the iPhone/iPad route, where Safari
 * offers no "Open with" for web apps), or drag-and-drop. The picker
 * lists EVERY tool that can use it — Best matches first, then More
 * tools, favourite tools first in each group, with its own search filter —
 * each with its plain-English explanation. Tapping a tool opens it
 * with the file/text already loaded. The pending file lives only in
 * memory and is cleared after use or on close. */

const byNumber = new Map(tools.map((t) => [t.n, t]));
let pending = null; // { files:[{file,kind}], share, source }

function clearPending() {
  pending = null;
  if (window.__vorhandOpenWith) window.__vorhandOpenWith.pending = null;
}
function setPending(next) {
  pending = next;
  if (window.__vorhandOpenWith) window.__vorhandOpenWith.pending = next;
  try {
    window.dispatchEvent(new CustomEvent('vorhand:pending-file', {
      detail: {
        source: next.source,
        kinds: next.files.map((e) => e.kind),
        names: next.files.map((e) => e.file.name),
        isLink: Boolean(next.share?.isLink),
      },
    }));
  } catch { /* event is a nicety, never load-bearing */ }
}

function pinnedFirst(numbers) {
  const rank = (n) => {
    const tool = byNumber.get(n);
    const at = tool ? favourites.indexOf(tool.id) : -1;
    return at === -1 ? Number.MAX_SAFE_INTEGER : at;
  };
  return [...numbers].sort((a, b) => rank(a) - rank(b));
}

function pickerItemHtml(tool) {
  const descId = `openwith-desc-${esc(tool.id)}`;
  return `
    <div class="openwith-item" data-openwith-item
      data-openwith-search="${esc(`${toolName(tool)} ${categoryLabel(tool)} ${tool.desc || ''}`.toLowerCase())}">
      <button class="openwith-open" type="button" data-openwith-id="${esc(tool.id)}">
        <span class="openwith-item-top">
          <span class="openwith-icon" aria-hidden="true">${esc(toolIcon(tool))}</span>
          <span class="openwith-item-name">${esc(toolName(tool))}</span>
          <span class="openwith-item-meta">${esc(toolNumber(tool))} · ${esc(categoryLabel(tool))}</span>
          ${isFavourite(tool.id) ? '<span class="openwith-pin">❤️ Favourite</span>' : ''}
        </span>
      </button>
      <button class="openwith-desc-toggle" type="button" data-openwith-desc-toggle="${esc(tool.id)}"
        aria-expanded="false" aria-controls="${descId}">
        <span data-openwith-desc-label>Show description</span>
        <span class="openwith-chevron" aria-hidden="true">▾</span>
      </button>
      <p class="openwith-item-desc" id="${descId}" hidden>${esc(tool.desc || shortDesc(tool))}</p>
    </div>`;
}

function pickerGroupHtml(title, numbers) {
  const items = pinnedFirst(numbers).map((n) => byNumber.get(n)).filter((t) => t?.available);
  if (!items.length) return '';
  return `<div data-openwith-group>
    <h3 class="openwith-group-title">${esc(title)} (${items.length})</h3>
    <div class="openwith-list">${items.map(pickerItemHtml).join('')}</div>
  </div>`;
}

function showPicker({ title, introHtml, groups }) {
  teardownMount();
  currentTool = null;
  pickerReturn = { title, introHtml, groups };
  els['workspace-back'].innerHTML = '<span aria-hidden="true">←</span> All tools';
  els['workspace'].hidden = false;
  document.body.classList.add('workspace-open');
  els['workspace-pin'].hidden = true;
  els['workspace-meta'].textContent = `OPEN WITH LAZER TOOLS · v${VERSION}`;
  els['workspace-title'].textContent = title;
  els['workspace-desc'].textContent = '';
  els['workspace-how'].hidden = true;
  els['workspace-how'].innerHTML = '';
  const total = groups.best.length + groups.more.length;
  els['workspace-mount'].innerHTML = `
    <div class="openwith-head">${introHtml}
      ${total ? `<p><strong>${total} tool${total === 1 ? '' : 's'} can use this.</strong>
      Tap one and it opens with everything already loaded — nothing is uploaded.</p>
      <label class="sr-only" for="openwith-filter">Filter these tools</label>
      <input class="search-input openwith-filter" id="openwith-filter" type="search"
        placeholder="Filter these tools — try “compress”, “qr”, “hash”…" autocomplete="off" />
      <p class="openwith-empty" data-openwith-empty hidden>No tool in this list matches that filter.</p>` : ''}
    </div>
    ${pickerGroupHtml('⭐ Best matches', groups.best)}
    ${pickerGroupHtml('More tools that can use it', groups.more)}
    <p style="margin-top:1rem"><button class="btn btn-ghost" type="button" data-openwith-close>✕ Cancel — forget this file</button></p>`;
  setActionsEnabled(false);
  setStatus('');
  const filter = els['workspace-mount'].querySelector('#openwith-filter');
  filter?.addEventListener('input', () => {
    const q = filter.value.trim().toLowerCase();
    let visible = 0;
    els['workspace-mount'].querySelectorAll('[data-openwith-group]').forEach((group) => {
      let groupVisible = 0;
      group.querySelectorAll('[data-openwith-item]').forEach((item) => {
        const show = !q || item.dataset.openwithSearch.includes(q);
        item.hidden = !show;
        if (show) { groupVisible += 1; visible += 1; }
      });
      group.hidden = groupVisible === 0;
    });
    const empty = els['workspace-mount'].querySelector('[data-openwith-empty]');
    if (empty) empty.hidden = visible > 0;
  });
  els['workspace'].scrollIntoView({ block: 'start' });
  els['workspace-title'].focus({ preventScroll: true });
}

async function openFilesPicker(files, source) {
  const list = [...(files || [])].filter(Boolean);
  if (!list.length) return false;
  const entries = [];
  for (const file of list) entries.push({ file, kind: await detectFileKind(file) });
  setPending({ files: entries, share: null, source });
  const totalBytes = entries.reduce((sum, e) => sum + (e.file.size || 0), 0);
  const warning = sizeWarning(totalBytes);
  const kinds = [...new Set(entries.map((e) => KIND_LABELS[e.kind] || 'file'))];
  showPicker({
    title: entries.length === 1
      ? `📂 What do you want to do with this ${kinds[0]}?`
      : `📂 What do you want to do with these ${entries.length} files?`,
    introHtml: `<ul class="openwith-files">${entries.map((e) => `
      <li><strong>${esc(e.file.name || 'Unnamed file')}</strong>
      <span class="muted">· ${esc(KIND_LABELS[e.kind] || 'file')} · ${esc(formatSize(e.file.size))}${e.file.type ? ` · ${esc(e.file.type)}` : ''}</span></li>`).join('')}
      </ul>${warning ? `<p class="openwith-warn">⚠️ ${esc(warning)}</p>` : ''}`,
    groups: groupsForFiles(entries),
  });
  return true;
}

function openSharePicker(share, source) {
  if (!share?.combined) return false;
  setPending({ files: [], share, source });
  showPicker({
    title: share.isLink ? '🔗 What do you want to do with this link?' : '📝 What do you want to do with this text?',
    introHtml: `<ul class="openwith-files"><li><strong>${esc(share.isLink ? share.link : (share.title || 'Shared text'))}</strong>
      ${share.text && share.text !== share.link ? `<span class="muted">· ${esc(share.text.slice(0, 300))}</span>` : ''}</li></ul>`,
    groups: groupsForShare(share),
  });
  return true;
}

async function choosePendingTool(id) {
  const current = pending;
  const tool = byId.get(id);
  if (!tool) return;
  await openTool(id);
  if (!current) return;
  const root = els['workspace-mount'];
  let result = null;
  if (current.files.length) {
    result = injectFiles(root, current.files.map((e) => e.file));
    if (!result) {
      // Text-family files can also be pasted into text tools.
      const first = current.files[0];
      if (TEXT_KINDS.has(first.kind) && first.file.size <= 2 * 1024 * 1024) {
        try { result = injectText(root, await first.file.text()); } catch { result = null; }
      }
    }
    if (result) {
      setStatus(`Loaded ${current.files.map((e) => e.file.name).join(', ')} into ${toolName(tool)} — ready to go, nothing uploaded.`, 'ok');
      clearPending();
    } else {
      setStatus(`${toolName(tool)} has no file picker to pre-load into — the file details are in the picker if you go back, or choose the file inside the tool.`, 'error');
    }
  } else if (current.share) {
    // Link tools get the bare link; inspectors get everything shared.
    const bareLinkTools = new Set([198, 71, 51, 60, 193, 58]);
    const payload = bareLinkTools.has(tool.n) ? current.share.payload : (current.share.combined || current.share.payload);
    result = injectText(root, payload);
    if (result) {
      setStatus(`Loaded the shared ${current.share.isLink ? 'link' : 'text'} into ${toolName(tool)} — ready to go.`, 'ok');
      clearPending();
    } else {
      setStatus(`Could not pre-fill ${toolName(tool)} — paste it in manually: ${payload.slice(0, 200)}`, 'error');
    }
  }
}

// Files shared through the share sheet wait in a temporary cache the
// service worker filled; read them once, then delete the whole cache.
async function readSharedFiles() {
  if (!('caches' in window)) return null;
  try {
    const cache = await caches.open('vorhand-share-v1');
    const indexRes = await cache.match('/__vorhand_shared__/index');
    if (!indexRes) return null;
    const index = await indexRes.json();
    const files = [];
    for (let i = 0; i < (index.files || []).length; i++) {
      const res = await cache.match(`/__vorhand_shared__/file-${i}`);
      if (!res) continue;
      const blob = await res.blob();
      files.push(new File([blob], index.files[i].name || `shared-file-${i + 1}`,
        { type: index.files[i].type || blob.type || '' }));
    }
    await caches.delete('vorhand-share-v1');
    return { files, index };
  } catch {
    try { await caches.delete('vorhand-share-v1'); } catch { /* ignore */ }
    return null;
  }
}

function cleanLaunchQuery() {
  try { history.replaceState(null, '', location.pathname + location.hash); } catch { /* ignore */ }
}

async function handleLaunchQuery() {
  const params = new URLSearchParams(location.search);
  if (params.get('shared') === 'file') {
    cleanLaunchQuery();
    const shared = await readSharedFiles();
    if (shared?.files.length) return openFilesPicker(shared.files, 'share-target');
    if (shared?.index && (shared.index.text || shared.index.url)) {
      return openSharePicker(parseShareParams(new URLSearchParams({
        share: '1', title: shared.index.title || '', text: shared.index.text || '', url: shared.index.url || '',
      }).toString()), 'share-target');
    }
    return false;
  }
  if (params.has('share')) {
    if (params.get('share') === 'error') {
      cleanLaunchQuery();
      showPicker({
        title: '📂 That share did not arrive',
        introHtml: '<p>The shared file could not be read on this device. Try again, or use <strong>Open a file…</strong> on the tools page — same picker, same tools.</p>',
        groups: { best: [], more: [] },
      });
      return true;
    }
    const share = parseShareParams(location.search);
    cleanLaunchQuery();
    if (share.combined) return openSharePicker(share, 'share-target');
    return false;
  }
  if (params.get('open') === 'file') {
    // File Handling API launch: launchQueue delivers the file handles.
    // If nothing arrives (unsupported browser, stale shortcut), say so
    // honestly and point at the in-app button instead of a dead page.
    cleanLaunchQuery();
    window.setTimeout(() => {
      if (!pending && els['workspace'].hidden) {
        showPicker({
          title: '📂 Open a file with LAZER Tools',
          introHtml: '<p>No file arrived with that launch. “Open with” for web apps is desktop Chrome/Edge/ChromeOS only; on Android use <strong>Share → LAZER Tools</strong> from Gallery/Files after installing from Chrome, and on iPhone/iPad use the button below. Same picker, every tool that can use your file.</p><p><button class="btn btn-primary" type="button" data-open-file-btn>📂 Open a file…</button></p>',
          groups: { best: [], more: [] },
        });
      }
    }, 1500);
    return true;
  }
  return false;
}

function bindOpenFileInputs() {
  document.querySelectorAll('[data-open-file-input]').forEach((input) => {
    input.addEventListener('change', () => {
      const files = [...(input.files || [])];
      input.value = '';
      if (files.length) openFilesPicker(files, 'in-app');
    });
  });
  // Drag-and-drop a file onto the tools page (not while a tool is open,
  // so tools keep their own drop zones).
  document.addEventListener('dragover', (event) => {
    if (els['workspace'].hidden && event.dataTransfer?.types?.includes('Files')) event.preventDefault();
  });
  document.addEventListener('drop', (event) => {
    if (!els['workspace'].hidden) return;
    const files = [...(event.dataTransfer?.files || [])];
    if (files.length) { event.preventDefault(); openFilesPicker(files, 'drop'); }
  });
  // Paste a file, image, link or text anywhere on the tools list and
  // get the same every-relevant-tool picker. Never hijack paste
  // inside an open tool or an editable field.
  document.addEventListener('paste', (event) => {
    if (!els['workspace'].hidden) return;
    const target = event.target;
    if (target?.closest?.('input, textarea, [contenteditable="true"]')) return;
    const files = [...(event.clipboardData?.files || [])];
    if (files.length) { event.preventDefault(); openFilesPicker(files, 'paste'); return; }
    const text = event.clipboardData?.getData?.('text/plain')?.trim();
    if (text) {
      event.preventDefault();
      openSharePicker(parseShareParams(new URLSearchParams({ share: '1', text }).toString()), 'paste');
    }
  });
  // Tools that render extra file inputs after an action get the same
  // broadening + toggle without each category wiring it up.
  if (typeof MutationObserver !== 'undefined' && els['workspace-mount']) {
    new MutationObserver((records) => {
      const relevant = records.some((r) => [...r.addedNodes].some((n) =>
        n.nodeType === 1 && (n.matches?.('input[type="file"]') || n.querySelector?.('input[type="file"]'))));
      if (relevant) enhanceFileInputs(els['workspace-mount']);
    }).observe(els['workspace-mount'], { childList: true, subtree: true });
  }
}

window.__vorhandOpenWith = {
  pending: null,
  openFiles: (files) => openFilesPicker(files, 'api'),
  openShare: (share) => openSharePicker(share, 'api'),
  clear: clearPending,
};

/* ---------- init ---------- */

initTheme();
document.querySelectorAll('[data-total-count]').forEach((el) => { el.textContent = String(tools.length); });
document.querySelectorAll('[data-available-count]').forEach((el) => { el.textContent = String(availableTools.length); });
try { const catParam = new URLSearchParams(location.search).get('cat'); if (catParam && categories.some((c) => String(c.code) === catParam)) filter = { type: 'cat', value: catParam }; } catch { /* ignore */ }
renderPills();
renderBrowseSections();
renderResults();
if (filter.type === 'cat') document.getElementById('results-heading')?.scrollIntoView();

bindOpenFileInputs();
// "Open with" launches (installed PWA, desktop Chrome/Edge/ChromeOS
// only — Android uses Share instead): the OS hands file handles here.
installLaunchQueue(window, (files) => { openFilesPicker(files, 'file-handler'); });
handleLaunchQuery().then((handled) => {
  if (handled) return;
  if (!handleGoHash()) {
    const deepLinkId = toolIdFromHash();
    if (deepLinkId) openTool(deepLinkId, { pushHash: false, focus: false });
  }
});
