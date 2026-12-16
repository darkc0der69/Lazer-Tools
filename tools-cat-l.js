// Category L tools (166-185) Siddur, Zmanim & Jewish for vorhand.co.uk.
// Vanilla ES module, no dependencies. All computation is local: the Jewish
// calendar/zmanim engine (tools-jewish.js) and the Siddur text chunks
// (tools-siddur-*.js) are lazy-imported from this same site only when a
// Category L tool opens. Nothing is uploaded; geolocation is used only
// when the user clicks the button, and the coordinates stay on-device.
//
// IMPORTANT HONESTY NOTE: zmanim, candle-lighting, havdalah and fast times
// are calculated approximations that depend on location, elevation and
// halachic opinion. They are a helpful guide, not a psak — for practical
// halacha, follow your rav / local community calendar.

export const CAT_L_IDS = [
  'siddur-daily-prayers-reader',
  'jewish-zmanim-calculator',
  'minyan-times-helper',
  'shabbat-yom-tov-candle-havdalah',
  'hebrew-gregorian-date-converter',
  'sefirat-haomer-counter',
  'gematria-hebrew-inspector',
  'jewish-fasts-holidays-countdown',
  'yahrzeit-calculator',
  'bar-bat-mitzvah-date-calculator',
  'hebrew-birthday-age-finder',
  'shabbat-mode-pre-shabbat-checklist',
  'kosher-waiting-time-timers',
  'hebrew-keyboard-nikud-typer',
  'hebrew-transliteration-helper',
  'kiddush-levana-molad-calculator',
  'jewish-learning-tracker',
  'mezuzah-tefillin-checking-tracker',
  'challah-hafrasha-helper',
  'hebrew-date-name-spelling-helper',
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const escapeHtmlL = esc;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const pad2 = (n) => String(n).padStart(2, '0');

/* ================= pure Hebrew helpers (also used if engine fails) ================= */

// Standard (mispar hechrechi) values; final letters take the regular value.
export const HEBREW_VALUES = {
  'א': 1, 'ב': 2, 'ג': 3, 'ד': 4, 'ה': 5, 'ו': 6, 'ז': 7, 'ח': 8, 'ט': 9,
  'י': 10, 'כ': 20, 'ך': 20, 'ל': 30, 'מ': 40, 'ם': 40, 'נ': 50, 'ן': 50,
  'ס': 60, 'ע': 70, 'פ': 80, 'ף': 80, 'צ': 90, 'ץ': 90, 'ק': 100, 'ר': 200,
  'ש': 300, 'ת': 400,
};
// Mispar gadol: final letters continue 500-900.
export const HEBREW_VALUES_GADOL = { ...HEBREW_VALUES, 'ך': 500, 'ם': 600, 'ן': 700, 'ף': 800, 'ץ': 900 };
export const HEBREW_LETTER_NAMES = {
  'א': 'Alef', 'ב': 'Bet', 'ג': 'Gimel', 'ד': 'Dalet', 'ה': 'He', 'ו': 'Vav',
  'ז': 'Zayin', 'ח': 'Chet', 'ט': 'Tet', 'י': 'Yod', 'כ': 'Kaf', 'ך': 'Kaf sofit (final)',
  'ל': 'Lamed', 'מ': 'Mem', 'ם': 'Mem sofit (final)', 'נ': 'Nun', 'ן': 'Nun sofit (final)',
  'ס': 'Samech', 'ע': 'Ayin', 'פ': 'Pe', 'ף': 'Pe sofit (final)', 'צ': 'Tzadi',
  'ץ': 'Tzadi sofit (final)', 'ק': 'Kuf', 'ר': 'Resh', 'ש': 'Shin', 'ת': 'Tav',
};
const ALEF_BET = 'אבגדהוזחטיכלמנסעפצקרשת';
const FINAL_TO_REGULAR = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };

// Nikud (vowel points) + cantillation (teamim) ranges.
export function stripNikudLocal(text) {
  // Teamim (0591-05AF) + nikud points incl. shin/sin dots (05B0-05BD, 05BF, 05C1, 05C2, 05C4, 05C5, 05C7).
  return String(text ?? '').replace(/[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g, '');
}
export function stripTeamimLocal(text) {
  return String(text ?? '').replace(/[\u0591-\u05AF]/g, '');
}

export function hebrewLetterBreakdown(text) {
  const clean = stripNikudLocal(text);
  const rows = [];
  for (const ch of clean) {
    if (HEBREW_VALUES[ch] != null) {
      rows.push({ char: ch, name: HEBREW_LETTER_NAMES[ch] || ch, value: HEBREW_VALUES[ch], gadol: HEBREW_VALUES_GADOL[ch] });
    }
  }
  return rows;
}
export function gematriaTotal(text, gadol = false) {
  return hebrewLetterBreakdown(text).reduce((sum, r) => sum + (gadol ? r.gadol : r.value), 0);
}
function cipherMap(offsetFn) {
  const map = {};
  [...ALEF_BET].forEach((ch, i) => { map[ch] = ALEF_BET[offsetFn(i)]; });
  for (const [fin, reg] of Object.entries(FINAL_TO_REGULAR)) map[fin] = map[reg];
  return map;
}
const ATBASH_MAP = cipherMap((i) => 21 - i);          // alef<->tav, bet<->shin, ...
const ALBAM_MAP = cipherMap((i) => (i + 11) % 22);   // alef<->lamed, bet<->mem, ...
function applyCipher(text, map) {
  return [...stripNikudLocal(text)].map((ch) => map[ch] || ch).join('');
}
export const atbash = (text) => applyCipher(text, ATBASH_MAP);
export const albam = (text) => applyCipher(text, ALBAM_MAP);

// Honest shoresh (root) basics: no dictionary data ships with this tool, so
// this only strips very common prefixes/suffixes and labels the result a
// guess to check in a dictionary — never presented as a real root lookup.
export function shoreshGuess(word) {
  let w = stripNikudLocal(word).trim().replace(/[^א-ת]/g, '');
  const notes = [];
  const prefixes = [['וה', 'vav + he (and the)'], ['ו', 'vav (and)'], ['ה', 'he (the)'],
    ['ב', 'bet (in/with)'], ['כ', 'kaf (like/as)'], ['ל', 'lamed (to/for)'], ['מ', 'mem (from)'], ['ש', 'shin (that/which)']];
  for (const [p, label] of prefixes) {
    if (w.length > 3 && w.startsWith(p)) { notes.push(`stripped prefix ${p} — ${label}`); w = w.slice(p.length); break; }
  }
  const suffixes = [['ים', 'masculine plural -im'], ['ות', 'feminine plural -ot'], ['ה', 'feminine -ah ending'],
    ['י', 'my / adjectival -i'], ['ך', 'your (m.s.)'], ['ו', 'his'], ['ם', 'their (m.)'], ['ן', 'their (f.) / our']];
  for (const [s, label] of suffixes) {
    if (w.length > 3 && w.endsWith(s)) { notes.push(`stripped suffix ${s} — ${label}`); w = w.slice(0, -s.length); break; }
  }
  for (const [fin, reg] of Object.entries(FINAL_TO_REGULAR)) w = w.split(fin).join(reg);
  return { guess: w, notes };
}

export function omerWeeksDays(day) {
  const d = Number(day);
  if (!Number.isInteger(d) || d < 1 || d > 49) return null;
  return { day: d, weeks: Math.floor(d / 7), days: d % 7 };
}

export function formatCountdownMs(ms) {
  if (!Number.isFinite(ms)) return '';
  if (ms <= 0) return 'now';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (days > 0) return `${days}d ${h}h ${pad2(m)}m`;
  if (h > 0) return `${h}h ${pad2(m)}m ${pad2(s)}s`;
  if (m > 0) return `${m}m ${pad2(s)}s`;
  return `${s}s`;
}

/* ================= minyan schedule model (tool 168) ================= */

export const MINYAN_LS_KEY = 'vorhand-tools:minyan-schedules';
export function validateMinyanSchedule(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Schedule must be an object.');
  const name = String(raw.name || '').trim();
  if (!name) throw new Error('Give the minyan a name (e.g. "Shacharis — weekday").');
  const days = [...new Set((Array.isArray(raw.days) ? raw.days : [])
    .map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  if (!days.length) throw new Error('Tick at least one day of the week.');
  const times = [...new Set((Array.isArray(raw.times) ? raw.times : [raw.time])
    .map((t) => String(t || '').trim())
    .filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))].sort();
  if (!times.length) throw new Error('Add at least one time as HH:MM (24-hour).');
  return {
    name,
    service: String(raw.service || 'Shacharis').trim() || 'Shacharis',
    days,
    times,
    nusach: String(raw.nusach || '').trim(),
    notes: String(raw.notes || '').trim(),
  };
}
export function nextMinyanOccurrence(schedules, now = new Date()) {
  let best = null;
  for (const raw of schedules || []) {
    let sched;
    try { sched = validateMinyanSchedule(raw); } catch { continue; }
    for (let add = 0; add < 8; add++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add);
      if (!sched.days.includes(day.getDay())) continue;
      for (const t of sched.times) {
        const [hh, mm] = t.split(':').map(Number);
        const when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hh, mm);
        if (when > now && (!best || when < best.when)) best = { schedule: sched, when, time: t };
      }
    }
  }
  return best;
}
export function parseMinyanImport(text) {
  const parsed = JSON.parse(String(text || ''));
  const list = Array.isArray(parsed) ? parsed : parsed?.schedules;
  if (!Array.isArray(list)) throw new Error('Import JSON must be an array of schedules (or {"schedules":[...]}).');
  return list.map(validateMinyanSchedule);
}

/* ================= engine loading + shape normalisation =================
   The engine lives in tools-jewish.js (same site, lazy chunk). We import it
   dynamically so a missing/failed chunk degrades gracefully instead of
   breaking the whole category, and so the Siddur/gematria/minyan tools can
   still do their local work. Return shapes are normalised defensively. */

let enginePromise = null;
function loadEngine() {
  if (!enginePromise) {
    enginePromise = import('./tools-jewish.js?v=1.73.0')
      .then((mod) => mod)
      .catch((err) => { enginePromise = null; throw err; });
  }
  return enginePromise;
}

const FALLBACK_CITIES = [
  { name: 'London, UK', lat: 51.5074, lon: -0.1278, tz: 'Europe/London' },
  { name: 'Manchester, UK', lat: 53.4808, lon: -2.2426, tz: 'Europe/London' },
  { name: 'Jerusalem, Israel', lat: 31.7683, lon: 35.2137, tz: 'Asia/Jerusalem' },
  { name: 'Tel Aviv, Israel', lat: 32.0853, lon: 34.7818, tz: 'Asia/Jerusalem' },
  { name: 'New York, USA', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
  { name: 'Los Angeles, USA', lat: 34.0522, lon: -118.2437, tz: 'America/Los_Angeles' },
];
export function normalizeCities(engine) {
  const raw = engine?.CITIES;
  if (!Array.isArray(raw) || !raw.length) return FALLBACK_CITIES;
  const cities = raw.map((c) => ({
    name: String(c?.name || c?.label || c?.city || 'City'),
    lat: Number(c?.lat ?? c?.latitude),
    lon: Number(c?.lon ?? c?.lng ?? c?.longitude),
    tz: String(c?.tz || c?.timeZone || c?.timezone || 'UTC'),
    candleMinutes: Number(c?.candleMinutes) || null,
  })).filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lon));
  return cities.length ? cities : FALLBACK_CITIES;
}

export function normYMD(v) {
  if (!v) return null;
  if (v instanceof Date && !Number.isNaN(v)) return { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate() };
  if (typeof v === 'string') {
    const m = v.match(/(\d{4})-(\d{2})-(\d{2})/);
    return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  }
  const y = Number(v.y ?? v.year); const m = Number(v.m ?? v.month); const d = Number(v.d ?? v.day);
  return [y, m, d].every(Number.isFinite) ? { y, m, d } : null;
}
const isoOf = ({ y, m, d }) => `${y}-${pad2(m)}-${pad2(d)}`;
function parseIsoDate(value) {
  const m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}
function addDays(parts, days) {
  const dt = new Date(Date.UTC(parts.y, parts.m - 1, parts.d + days));
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}
function todayParts(tz) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date());
    const get = (t) => Number(parts.find((p) => p.type === t)?.value);
    return { y: get('year'), m: get('month'), d: get('day') };
  } catch {
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  }
}
const hebObj = (h) => (h ? { year: h.y ?? h.year, month: h.m ?? h.month, day: h.d ?? h.day } : h);
const prettyGregorian = (parts) => new Date(Date.UTC(parts.y, parts.m - 1, parts.d))
  .toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Engine times may be Date, epoch ms, ISO string, or "HH:MM".
export function timeToEpoch(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const t = Date.parse(value);
    if (Number.isFinite(t) && /[-T:]/.test(value) && value.length > 5) return t;
  }
  return null;
}
export function formatTime(value, tz) {
  if (value == null || value === '') return '—';
  if (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value.trim())) {
    return value.trim().slice(0, 5);
  }
  const epoch = timeToEpoch(value);
  if (epoch == null) return String(value);
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, hour: '2-digit', minute: '2-digit', hour12: false })
      .format(new Date(epoch));
  } catch {
    return new Date(epoch).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
}
const eventName = (ev) => String(ev?.name || ev?.title || ev?.holiday || ev?.label || ev || '');
const eventType = (ev) => String(ev?.type || ev?.kind || ev?.category || '');
const eventParts = (ev) => normYMD(ev?.date ?? ev?.gregorian ?? ev?.gregorianDate ?? ev);
function nameOf(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  return String(v.name || v.title || v.parasha || v.label || '');
}
function tryCall(fn, ...args) {
  try { return typeof fn === 'function' ? fn(...args) : null; } catch { return null; }
}
// Some engine functions may take {y,m,d}, others a Date — try parts first.
function callWithDate(fn, parts, ...rest) {
  if (typeof fn !== 'function') return null;
  try { const r = fn(parts, ...rest); if (r != null) return r; } catch { /* fall through */ }
  try { return fn(new Date(Date.UTC(parts.y, parts.m - 1, parts.d, 12)), ...rest); } catch { return null; }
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
const dateIn = (uid, key, label, value, hint = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="date" value="${esc(value)}">`, hint);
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
const btnRow = (buttons) => `<div class="row jewish-btn-row">${buttons}</div>`;
const outputBox = (uid, label = 'Output (copy / download)', rows = 8, filename = '') => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output${filename ? ` data-filename="${esc(filename)}"` : ''} rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const previewBox = (label) => `<div class="field"><label>${esc(label)}</label><div class="jewish-preview" data-preview aria-live="polite"></div></div>`;
const statsBox = () => '<div class="stats" data-stats></div>';
function setStats(root, items) {
  const box = q(root, '[data-stats]');
  if (box) box.innerHTML = items.map(([l, v]) => `<div class="stat"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join('');
}
const setOutput = (root, text) => { const out = q(root, '[data-output]'); if (out) out.value = String(text ?? ''); };
const setPreview = (root, html) => { const box = q(root, '[data-preview]'); if (box) box.innerHTML = html; };

const DISCLAIMER = '<p class="jewish-note" role="note">🕯️ Calculated times are a guide, not a psak. '
  + 'Zmanim vary by exact location, elevation and halachic opinion — for practical halacha, '
  + 'follow your rav and your local community calendar. Everything is calculated on this device.</p>';
const engineErrorHtml = (err) => '<p class="error">The Jewish calendar engine (tools-jewish.js) could not be loaded'
  + (err?.message ? ` (${esc(err.message)})` : '')
  + '. Controls are shown so you can see what this tool does, but calendar/zmanim results need that file — check your connection and reopen the tool.</p>';

/* ---------- shared location picker ---------- */

const LOC_LS_KEY = 'vorhand-tools:jewish-location';
const COMMON_TZ = ['Europe/London', 'Europe/Dublin', 'Europe/Paris', 'Europe/Berlin', 'Europe/Zurich',
  'Asia/Jerusalem', 'Asia/Tel_Aviv', 'America/New_York', 'America/Toronto', 'America/Chicago',
  'America/Denver', 'America/Los_Angeles', 'America/Sao_Paulo', 'Africa/Johannesburg',
  'Asia/Dubai', 'Asia/Mumbai', 'Asia/Singapore', 'Australia/Sydney', 'Australia/Melbourne',
  'Pacific/Auckland', 'UTC'];
function loadSavedLocation(cities) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(LOC_LS_KEY) || 'null'); } catch { saved = null; }
  const fallbackCity = cities[0] || FALLBACK_CITIES[0];
  if (saved && Number.isFinite(Number(saved.lat)) && Number.isFinite(Number(saved.lon))) {
    return { city: String(saved.city ?? 'custom'), lat: Number(saved.lat), lon: Number(saved.lon), tz: String(saved.tz || fallbackCity.tz) };
  }
  return { city: '0', lat: fallbackCity.lat, lon: fallbackCity.lon, tz: fallbackCity.tz };
}
function saveLocation(loc) {
  try { localStorage.setItem(LOC_LS_KEY, JSON.stringify(loc)); } catch { /* private mode */ }
}
function locationPickerHtml(uid, cities, loc) {
  const cityOptions = cities.map((c, i) => [String(i), c.name]).concat([['custom', 'Custom coordinates…']]);
  const tzOptions = [...new Set([loc.tz, ...COMMON_TZ])].map((tz) => [tz, tz.replace(/_/g, ' ')]);
  return '<fieldset class="jewish-location"><legend>Location</legend>'
    + selectIn(uid, 'city', 'City preset', cityOptions, loc.city)
    + '<div class="jewish-grid-3">'
    + numIn(uid, 'lat', 'Latitude', loc.lat, 'step="any" min="-90" max="90"')
    + numIn(uid, 'lon', 'Longitude', loc.lon, 'step="any" min="-180" max="180"')
    + selectIn(uid, 'tz', 'Time zone', tzOptions, loc.tz)
    + '</div>'
    + btnRow(btn('geo', '📍 Use my location (only on click)'))
    + '<p class="field-hint">Presets fill the coordinates; edit them for your exact spot. '
    + 'Your location is remembered only in this browser and never uploaded.</p></fieldset>';
}
function readLocation(root) {
  const lat = Number(val(root, 'lat'));
  const lon = Number(val(root, 'lon'));
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new Error('Latitude must be a number between -90 and 90.');
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) throw new Error('Longitude must be a number between -180 and 180.');
  const tz = String(val(root, 'tz') || 'UTC');
  const loc = { city: String(val(root, 'city') || 'custom'), lat, lon, tz };
  saveLocation(loc);
  return loc;
}
// Wire city-preset + geolocation behaviour. onChange() recomputes the tool.
function wireLocation(root, cities, helpers, onChange) {
  const citySel = q(root, '[data-field="city"]');
  citySel?.addEventListener('change', () => {
    const city = cities[Number(citySel.value)];
    if (city) {
      q(root, '[data-field="lat"]').value = String(city.lat);
      q(root, '[data-field="lon"]').value = String(city.lon);
      const tzSel = q(root, '[data-field="tz"]');
      if (tzSel && ![...tzSel.options].some((o) => o.value === city.tz)) {
        const opt = document.createElement('option');
        opt.value = city.tz; opt.textContent = city.tz.replace(/_/g, ' ');
        tzSel.appendChild(opt);
      }
      if (tzSel) tzSel.value = city.tz;
    }
    onChange();
  });
  q(root, '[data-action="geo"]')?.addEventListener('click', () => {
    if (!navigator?.geolocation) { helpers.setStatus('Geolocation is not available in this browser — type coordinates instead.', 'error'); return; }
    helpers.setStatus('Asking your browser for your location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        q(root, '[data-field="lat"]').value = String(Math.round(pos.coords.latitude * 1e6) / 1e6);
        q(root, '[data-field="lon"]').value = String(Math.round(pos.coords.longitude * 1e6) / 1e6);
        const cityEl = q(root, '[data-field="city"]');
        if (cityEl) cityEl.value = 'custom';
        try {
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
          const tzSel = q(root, '[data-field="tz"]');
          if (tz && tzSel && [...tzSel.options].some((o) => o.value === tz)) tzSel.value = tz;
        } catch { /* keep chosen tz */ }
        helpers.setStatus('Location set from your device — coordinates stayed on this device.', 'ok');
        onChange();
      },
      (err) => helpers.setStatus(`Could not get your location (${err?.message || 'permission denied'}) — type coordinates instead.`, 'error'),
      { timeout: 10000 },
    );
  });
}

/* ---------- per-mount context: intervals + cancellation ---------- */

function makeCtx() {
  const intervals = [];
  let cancelled = false;
  return {
    get cancelled() { return cancelled; },
    every(ms, fn) { const id = setInterval(fn, ms); intervals.push(id); return id; },
    cleanup() { cancelled = true; intervals.forEach(clearInterval); intervals.length = 0; },
  };
}
// Standard live-tool wiring: recompute on input/change, dispatch data-action clicks.
function wireLive(root, helpers, compute, actions = {}) {
  const update = () => {
    try { compute(); } catch (e) { helpers.setStatus(e.message, 'error'); }
  };
  root.addEventListener('input', update);
  root.addEventListener('change', update);
  root.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-action]');
    if (!b || b.dataset.action === 'geo') return; // geo wired separately
    try {
      if (b.dataset.action === 'copyOutput') await helpers.copy();
      else if (b.dataset.action === 'downloadOutput') helpers.download();
      else if (actions[b.dataset.action]) await actions[b.dataset.action](b, update);
    } catch (err) { helpers.setStatus(err.message, 'error'); }
  });
  return update;
}
const copyDownloadRow = () => btnRow(btn('copyOutput', 'Copy output', true) + btn('downloadOutput', 'Download output'));

// Render a zmanim-style row list as a table + plain-text lines.
function zmanimTableHtml(rows, tz, highlightId = '') {
  if (!rows.length) return '<p class="muted">No times returned for this date/location.</p>';
  const body = rows.map((r) => `<tr${r.id && r.id === highlightId ? ' class="jewish-next"' : ''}>`
    + `<td>${esc(r.name || r.id || 'Zman')}${r.hebrew ? ` <span class="jewish-he" dir="rtl" lang="he">${esc(r.hebrew)}</span>` : ''}</td>`
    + `<td class="jewish-time">${esc(formatTime(r.time, tz))}</td>`
    + `<td>${esc(r.opinion || '')}</td>`
    + `<td class="muted small">${esc(r.note || '')}</td></tr>`).join('');
  return '<div class="jewish-table-wrap"><table class="jewish-table"><thead><tr>'
    + '<th scope="col">Zman</th><th scope="col">Time</th><th scope="col">Opinion</th><th scope="col">Note</th>'
    + `</tr></thead><tbody>${body}</tbody></table></div>`;
}
const zmanimTextLines = (rows, tz) => rows.map((r) =>
  `${r.name || r.id}: ${formatTime(r.time, tz)}${r.opinion ? ` (${r.opinion})` : ''}`);
function findZman(rows, patterns) {
  for (const p of patterns) {
    const hit = rows.find((r) => p.test(`${r.id || ''} ${r.name || ''}`));
    if (hit) return hit;
  }
  return null;
}
function getZmanim(engine, parts, loc, opts) {
  if (typeof engine?.zmanim !== 'function') return [];
  const rows = engine.zmanim(parts, loc.lat, loc.lon, loc.tz, opts || {});
  return Array.isArray(rows) ? rows : [];
}

/* ================= 166 Siddur & Daily Prayers Reader ================= */

const NUSACH_CHUNKS = [
  ['ashkenaz', 'Ashkenaz (אשכנז)', './tools-siddur-ashkenaz.js?v=1.73.0'],
  ['sefard', 'Nusach Sefard (נוסח ספרד)', './tools-siddur-sefard.js?v=1.73.0'],
  ['edot-hamizrach', 'Edot HaMizrach (עדות המזרח)', './tools-siddur-edot-hamizrach.js?v=1.73.0'],
];
const NUSACH_LS = 'vorhand-jewish:nusach';
const savedNusachL = () => {
  try { const v = localStorage.getItem(NUSACH_LS); if (NUSACH_CHUNKS.some(([id]) => id === v)) return v; } catch { /* ignore */ }
  return 'ashkenaz';
};
const saveNusachL = (id) => { try { localStorage.setItem(NUSACH_LS, id); } catch { /* ignore */ } };
const nusachLabelL = (id) => NUSACH_CHUNKS.find(([x]) => x === id)?.[1] || id;
const SERVICE_LABELS = {
  'birchot-hashachar': 'Birchot HaShachar (morning blessings)',
  shacharit: 'Shacharis (morning)', shacharis: 'Shacharis (morning)',
  mincha: 'Mincha (afternoon)', minchah: 'Mincha (afternoon)',
  maariv: 'Maariv / Arvit (evening)', arvit: 'Maariv / Arvit (evening)',
  'kriat-shema': 'Kriat Shema', 'shema': 'Kriat Shema',
  'birkat-hamazon': 'Birkat HaMazon (bentching)', bentching: 'Birkat HaMazon (bentching)',
  'kiddush': 'Kiddush', 'havdalah': 'Havdalah', 'tefillat-haderech': 'Tefillat HaDerech',
  'bedtime-shema': 'Bedtime Shema', 'omer': 'Sefirat HaOmer', 'misc': 'Other prayers',
  bentcher: 'Bentcher (after meals)', bedtime: 'Bedtime', shabbat: 'Shabbat',
  brachot: 'Brachot', festivals: 'Festivals', kaddish: 'Kaddish',
};
const serviceLabel = (s) => SERVICE_LABELS[String(s || '').toLowerCase()]
  || String(s || 'Prayers').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

async function loadSiddurChunk(path) {
  const mod = await import(path);
  const sections = Array.isArray(mod?.SECTIONS) ? mod.SECTIONS : [];
  if (!sections.length) throw new Error('no sections in chunk');
  return { meta: mod.SIDDUR_META || {}, sections };
}
function siddurMetaNote(meta, nusachLabel) {
  const bits = [];
  const pick = (...keys) => keys.map((k) => meta?.[k]).find((v) => typeof v === 'string' && v.trim());
  bits.push(`Nusach: ${pick('nusach', 'name', 'title') || nusachLabel}.`);
  const coverage = pick('coverage', 'contents', 'includes');
  bits.push(coverage ? `Coverage: ${coverage}` : 'Coverage: the sections listed here are what this chunk contains — it may not be a complete siddur.');
  const licence = pick('licence', 'license');
  if (licence) bits.push(`Licence: ${licence}.`);
  const attribution = pick('attribution', 'source');
  if (attribution) bits.push(`Attribution / source: ${attribution}`);
  const gaps = pick('gaps', 'missing', 'notes', 'limitations');
  if (gaps) bits.push(`Known gaps: ${gaps}`);
  bits.push('If a prayer you need is not listed, it is not in this chunk yet — use your printed siddur. '
    + 'Wording can differ between communities; follow your own minhag.');
  return bits.join(' ');
}

function mountSiddur(root, helpers, uid, ctx) {
  const prefsKey = 'vorhand-tools:siddur-prefs';
  let prefs = { nikud: true, translation: true, font: 125, spacing: 170 };
  try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(prefsKey) || '{}') }; } catch { /* defaults */ }
  const savePrefs = () => { try { localStorage.setItem(prefsKey, JSON.stringify(prefs)); } catch { /* ignore */ } };

  root.innerHTML = '<p class="muted small">Choose your nusach, then read its daily prayers in Hebrew first '
    + '(right-to-left, with nikud) from that nusach\'s established siddur edition. English underneath is '
    + 'secondary translation only — never a machine translation. Text loads from this site only.</p>'
    + selectIn(uid, 'nusach', 'Nusach (prayer version)', NUSACH_CHUNKS.map(([id, label]) => [id, label]), savedNusachL())
    + '<div class="jewish-tabs" data-tabs role="tablist" aria-label="Prayer service"></div>'
    + selectIn(uid, 'section', 'Jump to section', [['', 'Loading siddur text…']], '')
    + '<div class="jewish-checks">'
    + checkIn('nikud', 'Show nikud (vowel points)', prefs.nikud)
    + checkIn('translation', 'Show English translation (where available)', prefs.translation)
    + '</div>'
    + '<div class="jewish-grid-2">'
    + field(uid, 'font', `Hebrew text size (${prefs.font}%)`,
      `<input id="${uid}-font" class="range" data-field="font" type="range" min="90" max="220" step="5" value="${esc(prefs.font)}">`)
    + field(uid, 'spacing', `Line spacing (${prefs.spacing}%)`,
      `<input id="${uid}-spacing" class="range" data-field="spacing" type="range" min="130" max="240" step="5" value="${esc(prefs.spacing)}">`)
    + '</div>'
    + btnRow(btn('copySection', 'Copy this section', true) + btn('printSection', '🖨 Print'))
    + previewBox('Prayer text')
    + outputBox(uid, 'Section text (for copy / download)', 6, 'siddur-section.txt')
    + '<p class="jewish-note" data-meta-note>Loading siddur text…</p>'
    + DISCLAIMER;

  const state = { chunks: new Map(), nusach: savedNusachL(), service: null, sectionId: null };
  const strip = (t) => stripNikudLocal(t);

  function currentSections() { return state.chunks.get(state.nusach)?.sections || []; }
  function renderTabsAndSections() {
    const sections = currentSections();
    const services = [...new Set(sections.map((s) => s.service || 'misc'))];
    if (!services.includes(state.service)) state.service = services[0] || null;
    const tabs = q(root, '[data-tabs]');
    if (tabs) {
      tabs.innerHTML = services.map((s) => `<button type="button" class="pill" role="tab" data-service="${esc(s)}" `
        + `aria-selected="${s === state.service}" aria-pressed="${s === state.service}">${esc(serviceLabel(s))}</button>`).join('');
    }
    const inService = sections.filter((s) => (s.service || 'misc') === state.service);
    if (!inService.some((s) => s.id === state.sectionId)) state.sectionId = inService[0]?.id || null;
    const sel = q(root, '[data-field="section"]');
    if (sel) {
      sel.innerHTML = inService.map((s) => `<option value="${esc(s.id)}"${s.id === state.sectionId ? ' selected' : ''}>`
        + `${esc(s.titleEn || s.id)}${s.titleHe ? ` — ${esc(strip(s.titleHe))}` : ''}</option>`).join('')
        || '<option value="">No sections in this service</option>';
      sel.value = state.sectionId || '';
    }
  }
  function renderSection() {
    const section = currentSections().find((s) => s.id === state.sectionId);
    if (!section) {
      setPreview(root, '<p class="muted">No section selected (the siddur text may still be loading, or failed to load).</p>');
      setOutput(root, '');
      return;
    }
    const heParas = (Array.isArray(section.he) ? section.he : [section.he]).filter(Boolean);
    const enParas = Array.isArray(section.en) ? section.en.filter(Boolean) : (section.en ? [section.en] : []);
    const showNikud = checked(root, 'nikud');
    const showEn = checked(root, 'translation') && enParas.length > 0;
    const font = clamp(Number(val(root, 'font')) || 125, 90, 220);
    const spacing = clamp(Number(val(root, 'spacing')) || 170, 130, 240);
    prefs = { nikud: showNikud, translation: checked(root, 'translation'), font, spacing };
    savePrefs();
    const heHtml = heParas.map((p) => `<p class="jewish-prayer-he" dir="rtl" lang="he" `
      + `style="font-size:${font}%;line-height:${spacing / 100}">${esc(showNikud ? p : strip(p))}</p>`).join('');
    const enHtml = showEn
      ? `<div class="jewish-prayer-en"><p class="muted small"><strong>English translation (secondary — the prayer is the Hebrew above):</strong></p>${enParas.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`
      : (checked(root, 'translation') && !enParas.length
        ? '<p class="muted small">No English translation is included for this section in this text chunk.</p>' : '');
    setPreview(root, `<article class="jewish-section">`
      + `<h3 class="jewish-section-title">`
      + (section.titleHe ? `<span class="jewish-he" dir="rtl" lang="he">${esc(showNikud ? section.titleHe : strip(section.titleHe))}</span> ` : '')
      + `${esc(section.titleEn || section.id)}</h3>`
      + `<p class="muted small">${esc(serviceLabel(section.service))} · Nusach: ${esc(section.nusach || nusachLabelL(state.nusach))}`
      + `${section.source ? ` · Source: ${esc(section.source)}` : ''}${section.licence ? ` · ${esc(section.licence)}` : ''}</p>${heHtml}${enHtml}</article>`);
    setOutput(root, [
      `Nusach: ${section.nusach || nusachLabelL(state.nusach)}`,
      `${section.titleHe ? `${showNikud ? section.titleHe : strip(section.titleHe)} — ` : ''}${section.titleEn || section.id}`,
      ...(section.source ? [`Source: ${section.source}${section.licence ? ` · ${section.licence}` : ''}`] : []),
      ...heParas.map((p) => (showNikud ? p : strip(p))),
      ...(showEn ? ['', 'English translation (secondary):', ...enParas] : []),
    ].join('\n\n'));
  }
  function refreshMeta() {
    const chunk = state.chunks.get(state.nusach);
    const note = q(root, '[data-meta-note]');
    if (!note) return;
    const label = NUSACH_CHUNKS.find(([id]) => id === state.nusach)?.[1] || state.nusach;
    note.textContent = chunk ? siddurMetaNote(chunk.meta, label)
      : 'Siddur text could not be loaded. Check your connection and reopen the tool; no text is faked here.';
  }
  const update = () => { renderTabsAndSections(); renderSection(); refreshMeta(); };

  root.addEventListener('click', (e) => {
    const tab = e.target.closest?.('[data-service]');
    if (tab) { state.service = tab.dataset.service; state.sectionId = null; update(); }
  });
  wireLive(root, helpers, () => {
    state.nusach = String(val(root, 'nusach') || 'ashkenaz');
    const selId = String(val(root, 'section') || '');
    if (selId) state.sectionId = selId;
    update();
  }, {
    copySection: async () => { await helpers.copy(); helpers.setStatus('Section copied.', 'ok'); },
    printSection: () => { if (typeof window !== 'undefined' && window.print) window.print(); },
  });

  let loadToken = 0;
  async function loadNusach(id) {
    if (state.chunks.has(id)) { update(); return; }
    const token = ++loadToken;
    const entry = NUSACH_CHUNKS.find(([x]) => x === id) || NUSACH_CHUNKS[0];
    try {
      const chunk = await loadSiddurChunk(entry[2]);
      if (ctx.cancelled || token !== loadToken) return;
      state.chunks.set(id, chunk);
      helpers.setStatus(`Siddur loaded (${entry[1]}, ${chunk.sections.length} sections).`, 'ok');
    } catch {
      if (!ctx.cancelled && token === loadToken) helpers.setStatus('Siddur text failed to load — nothing is faked; try again when online.', 'error');
    }
    if (!ctx.cancelled) update();
  }
  q(root, '[data-field="nusach"]')?.addEventListener('change', () => {
    state.nusach = String(val(root, 'nusach') || 'ashkenaz');
    saveNusachL(state.nusach);
    state.service = null; state.sectionId = null;
    loadNusach(state.nusach);
  });
  loadNusach(state.nusach);
  update();
}

/* ================= 167 Jewish Zmanim Calculator ================= */

function mountZmanim(root, helpers, uid, ctx, engine, engineErr) {
  const cities = normalizeCities(engine);
  const loc0 = loadSavedLocation(cities);
  root.innerHTML = '<p class="muted small">Halachic times of day (zmanim) for any date and place — '
    + 'dawn, sunrise, latest Shema and tefillah, midday, Mincha, sunset and nightfall, each labelled '
    + 'with the opinion it follows.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + locationPickerHtml(uid, cities, loc0)
    + dateIn(uid, 'date', 'Date', isoOf(todayParts(loc0.tz)))
    + '<p class="jewish-countdown" data-countdown aria-live="polite"></p>'
    + btnRow(btn('alertNextZman', '🔔 Alert me at the next zman (keep app open)'))
    + statsBox()
    + previewBox('Zmanim for the day')
    + outputBox(uid, 'Zmanim (copy / download)', 10, 'zmanim.txt')
    + copyDownloadRow()
    + DISCLAIMER;

  let nextZman = null; // {name, epoch, label}
  function compute() {
    const loc = readLocation(root);
    const parts = parseIsoDate(val(root, 'date')) || todayParts(loc.tz);
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    const rows = getZmanim(engine, parts, loc);
    const hebrew = normYMD(tryCall(engine.gregorianToHebrew, parts.y, parts.m, parts.d));
    const hebrewStr = hebrew ? (tryCall(engine.hebrewDateString, hebObj(hebrew)) || '') : '';
    const now = Date.now();
    const upcoming = rows.map((r) => ({ ...r, epoch: timeToEpoch(r.time) }))
      .filter((r) => r.epoch != null && r.epoch > now).sort((a, b) => a.epoch - b.epoch);
    nextZman = null;
    if (isoOf(parts) === isoOf(todayParts(loc.tz)) && upcoming.length) {
      nextZman = { name: upcoming[0].name || upcoming[0].id, epoch: upcoming[0].epoch, id: upcoming[0].id, when: 'today' };
    } else if (isoOf(parts) === isoOf(todayParts(loc.tz))) {
      const tomorrow = addDays(parts, 1);
      const tRows = getZmanim(engine, tomorrow, loc)
        .map((r) => ({ ...r, epoch: timeToEpoch(r.time) }))
        .filter((r) => r.epoch != null).sort((a, b) => a.epoch - b.epoch);
      if (tRows.length) nextZman = { name: tRows[0].name || tRows[0].id, epoch: tRows[0].epoch, id: '', when: 'tomorrow' };
    }
    setStats(root, [
      ['Date', prettyGregorian(parts)],
      ['Hebrew date', hebrewStr || '—'],
      ['Location', `${loc.lat.toFixed(3)}, ${loc.lon.toFixed(3)}`],
      ['Time zone', loc.tz.replace(/_/g, ' ')],
    ]);
    setPreview(root, zmanimTableHtml(rows, loc.tz, nextZman?.id || ''));
    setOutput(root, [`Zmanim — ${prettyGregorian(parts)}${hebrewStr ? ` (${hebrewStr})` : ''}`,
      `Location ${loc.lat}, ${loc.lon} (${loc.tz})`, '', ...zmanimTextLines(rows, loc.tz),
      '', 'Calculated guide only — opinions differ; follow your rav/local calendar.'].join('\n'));
    tickCountdown();
  }
  function tickCountdown() {
    const el = q(root, '[data-countdown]');
    if (!el) return;
    el.textContent = nextZman
      ? `⏳ Next zman: ${nextZman.name} (${nextZman.when}) in ${formatCountdownMs(nextZman.epoch - Date.now())}`
      : '';
  }
  let cancelAlert = null;
  const update = wireLive(root, helpers, compute, {
    alertNextZman: () => {
      if (!nextZman) throw new Error('No upcoming zman found for this date/place.');
      if (cancelAlert) cancelAlert();
      cancelAlert = helpers.scheduleAlert?.({
        at: nextZman.epoch,
        title: `🕯️ ${nextZman.name}`,
        body: `It is time for ${nextZman.name}. Calculated guide — follow your local calendar.`,
        tag: 'lazer-zman',
        onFire: () => helpers.alarm?.({ title: `🕯️ ${nextZman.name}`, body: 'The zman has arrived.', style: 'gentle' }),
      });
      helpers.setStatus(`Alert set for ${nextZman.name}. Keep LAZER Tools open or recently backgrounded — a closed web app cannot ring (no push server).`, 'ok');
    },
  });
  wireLocation(root, cities, helpers, update);
  ctx.every(1000, tickCountdown);
  update();
}

/* ================= 168 Minyan Times & Prayer Window Helper ================= */

function mountMinyan(root, helpers, uid, ctx, engine, engineErr) {
  const cities = normalizeCities(engine);
  const loc0 = loadSavedLocation(cities);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  root.innerHTML = '<p class="muted small">See today\'s prayer windows from the zmanim, and keep your own '
    + 'minyan schedule (shul, yeshiva, home) saved in this browser with a live countdown to the next one.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + locationPickerHtml(uid, cities, loc0)
    + '<p class="jewish-countdown" data-countdown aria-live="polite"></p>'
    + btnRow(btn('alertNextMinyan', '🔔 Alert me 10 minutes before the next minyan (keep app open)'))
    + previewBox('Today\'s prayer windows + your schedule')
    + '<h3 class="jewish-subhead">Add / edit a minyan</h3>'
    + textIn(uid, 'schedName', 'Name', '', 'placeholder="e.g. Shacharis — weekday"')
    + selectIn(uid, 'schedService', 'Service', [['Shacharis', 'Shacharis'], ['Mincha', 'Mincha'],
      ['Maariv', 'Maariv / Arvit'], ['Mincha & Maariv', 'Mincha & Maariv'], ['Other', 'Other']], 'Shacharis')
    + `<div class="field"><label>Days</label><div class="jewish-checks">${dayNames.map((d, i) =>
      `<label class="check"><input type="checkbox" data-day="${i}"${i >= 1 && i <= 5 ? ' checked' : ''}> ${d}</label>`).join('')}</div></div>`
    + textIn(uid, 'schedTimes', 'Time(s), 24-hour, comma-separated', '', 'placeholder="07:00, 08:00"')
    + textIn(uid, 'schedNusach', 'Nusach (optional)', '', 'placeholder="Ashkenaz / Sefard / …"')
    + textIn(uid, 'schedNotes', 'Notes (optional)', '', 'placeholder="e.g. upstairs beis medrash"')
    + btnRow(btn('addSchedule', 'Add minyan', true) + btn('clearSchedules', 'Delete all'))
    + areaIn(uid, 'importJson', 'Export / import (JSON)', '', 5, 'spellcheck="false" placeholder="Export fills this box; paste JSON here and press Import."')
    + btnRow(btn('exportSchedules', 'Export JSON') + btn('importSchedules', 'Import JSON (replaces list)'))
    + outputBox(uid, 'Schedule summary (copy / download)', 8, 'minyan-schedule.txt')
    + copyDownloadRow()
    + DISCLAIMER;

  const loadSchedules = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(MINYAN_LS_KEY) || '[]');
      return Array.isArray(parsed) ? parsed.map((s) => { try { return validateMinyanSchedule(s); } catch { return null; } }).filter(Boolean) : [];
    } catch { return []; }
  };
  let schedules = loadSchedules();
  const saveSchedules = () => { try { localStorage.setItem(MINYAN_LS_KEY, JSON.stringify(schedules)); } catch { /* ignore */ } };

  function prayerWindows(loc) {
    if (!engine) return '<p class="muted">Prayer windows need the calendar engine (see note above).</p>';
    const parts = todayParts(loc.tz);
    const rows = getZmanim(engine, parts, loc);
    const t = (patterns) => { const r = findZman(rows, patterns); return r ? formatTime(r.time, loc.tz) : '—'; };
    const windows = [
      ['Shacharis', `${t([/alot|dawn/i])} (alot hashachar) / ${t([/sunrise|hanetz/i])} (sunrise)`,
        `latest Shema ${t([/sof-shema-gra/i, /shema/i])} (GRA), latest tefillah ${t([/sof-tefillah-gra/i, /tefillah|tefila/i])} (GRA)`],
      ['Mincha', `from ${t([/mincha gedola|mincha_gedola/i])} (mincha gedola)`,
        `plag hamincha ${t([/plag/i])}, sunset ${t([/sunset|shkia/i])}`],
      ['Maariv / Arvit', `from ${t([/tzeit-42/i, /tzeit|nightfall|tzeis/i])} (tzeit hakochavim, 42 min)`,
        `sunset ${t([/sunset|shkia/i])} — some daven Maariv from plag hamincha; ask your rav`],
    ];
    return '<h3 class="jewish-subhead">Today\'s prayer windows</h3><div class="jewish-table-wrap"><table class="jewish-table">'
      + '<thead><tr><th scope="col">Service</th><th scope="col">Window opens</th><th scope="col">Key limits</th></tr></thead><tbody>'
      + windows.map(([s, a, b]) => `<tr><td>${esc(s)}</td><td class="jewish-time">${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')
      + '</tbody></table></div><p class="muted small">Windows are calculated guides; opinions differ (e.g. GRA vs Magen Avraham for latest Shema).</p>';
  }
  function scheduleListHtml() {
    if (!schedules.length) return '<h3 class="jewish-subhead">Your minyanim</h3><p class="muted">None saved yet — add one below. Saved only in this browser.</p>';
    return '<h3 class="jewish-subhead">Your minyanim</h3><ul class="jewish-list">'
      + schedules.map((s, i) => `<li><strong>${esc(s.name)}</strong> — ${esc(s.service)} · `
        + `${s.days.map((d) => dayNames[d]).join(' ')} · ${s.times.join(', ')}`
        + (s.nusach ? ` · ${esc(s.nusach)}` : '') + (s.notes ? ` · ${esc(s.notes)}` : '')
        + ` <button type="button" class="btn btn-ghost jewish-mini-btn" data-action="deleteSchedule" data-idx="${i}">Delete</button></li>`).join('')
      + '</ul>';
  }
  function compute() {
    const loc = readLocation(root);
    setPreview(root, prayerWindows(loc) + scheduleListHtml());
    const next = nextMinyanOccurrence(schedules, new Date());
    const el = q(root, '[data-countdown]');
    if (el) {
      el.textContent = next
        ? `⏳ Next minyan: ${next.schedule.name} at ${next.time} (${next.when.toLocaleDateString('en-GB', { weekday: 'long' })}) in ${formatCountdownMs(next.when - Date.now())}`
        : 'No upcoming minyan saved yet.';
    }
    setOutput(root, schedules.length
      ? schedules.map((s) => `${s.name} — ${s.service}, ${s.days.map((d) => dayNames[d]).join('/')} ${s.times.join(', ')}${s.nusach ? ` (${s.nusach})` : ''}${s.notes ? ` — ${s.notes}` : ''}`).join('\n')
      : 'No minyanim saved yet.');
  }
  let cancelMinyanAlert = null;
  const update = wireLive(root, helpers, compute, {
    alertNextMinyan: () => {
      const next = nextMinyanOccurrence(schedules, new Date());
      if (!next) throw new Error('Save a minyan schedule first, then set the alert.');
      if (cancelMinyanAlert) cancelMinyanAlert();
      const at = Math.max(Date.now() + 1000, next.when.getTime() - 10 * 60000);
      cancelMinyanAlert = helpers.scheduleAlert?.({
        at,
        title: `🕍 ${next.schedule.name} in 10 minutes`,
        body: `${next.schedule.service} at ${next.time}.`,
        tag: 'lazer-minyan',
        onFire: () => helpers.alarm?.({
          title: `🕍 ${next.schedule.name} in 10 minutes`,
          body: `${next.schedule.service} at ${next.time}.`,
          style: 'gentle',
        }),
      });
      helpers.setStatus(`Alert set for 10 minutes before ${next.schedule.name} (${next.time}). Keep LAZER Tools open or recently backgrounded — a closed web app cannot ring (no push server).`, 'ok');
    },
    addSchedule: () => {
      const days = qa(root, '[data-day]').filter((el) => el.checked).map((el) => Number(el.dataset.day));
      const sched = validateMinyanSchedule({
        name: val(root, 'schedName'), service: val(root, 'schedService'), days,
        times: String(val(root, 'schedTimes')).split(',').map((s) => s.trim()).filter(Boolean),
        nusach: val(root, 'schedNusach'), notes: val(root, 'schedNotes'),
      });
      schedules.push(sched);
      saveSchedules();
      q(root, '[data-field="schedName"]').value = '';
      q(root, '[data-field="schedTimes"]').value = '';
      helpers.setStatus(`Added "${sched.name}".`, 'ok');
      compute();
    },
    deleteSchedule: (b) => {
      const [removed] = schedules.splice(Number(b.dataset.idx), 1);
      saveSchedules();
      helpers.setStatus(removed ? `Deleted "${removed.name}".` : 'Deleted.', 'ok');
      compute();
    },
    clearSchedules: () => { schedules = []; saveSchedules(); helpers.setStatus('All saved minyanim deleted.', 'ok'); compute(); },
    exportSchedules: () => {
      q(root, '[data-field="importJson"]').value = JSON.stringify(schedules, null, 2);
      helpers.setStatus('Exported JSON into the box — copy it somewhere safe as a backup.', 'ok');
    },
    importSchedules: () => {
      schedules = parseMinyanImport(val(root, 'importJson'));
      saveSchedules();
      helpers.setStatus(`Imported ${schedules.length} minyan schedule(s).`, 'ok');
      compute();
    },
  });
  wireLocation(root, cities, helpers, update);
  ctx.every(1000, () => {
    const el = q(root, '[data-countdown]');
    const next = nextMinyanOccurrence(schedules, new Date());
    if (el && next) el.textContent = `⏳ Next minyan: ${next.schedule.name} at ${next.time} `
      + `(${next.when.toLocaleDateString('en-GB', { weekday: 'long' })}) in ${formatCountdownMs(next.when - Date.now())}`;
  });
  update();
}

/* ================= 169 Shabbat, Yom Tov, Candle Lighting & Havdalah ================= */

function shabbatRow(engine, friday, loc, candleMinutes, havdalahChoice, israel) {
  const opts = {
    candleMinutes, candleLightingMinutes: candleMinutes,
    havdalah: havdalahChoice,
    havdalahMinutes: /^\d+$/.test(havdalahChoice) ? Number(havdalahChoice) : null,
    israel,
  };
  let result = null;
  if (typeof engine?.shabbatTimes === 'function') {
    try { result = engine.shabbatTimes(friday, loc.lat, loc.lon, loc.tz, opts); } catch { result = null; }
    if (result == null) {
      try { result = engine.shabbatTimes(friday, loc.lat, loc.lon, loc.tz); } catch { result = null; }
    }
  }
  let candle = null; let havdalah = null; let sunset = null;
  if (Array.isArray(result)) {
    candle = findZman(result, [/candle/i])?.time;
    havdalah = findZman(result, [/havdalah|havdala/i])?.time;
    sunset = findZman(result, [/sunset|shkia/i])?.time;
  } else if (result && typeof result === 'object') {
    for (const [k, v] of Object.entries(result)) {
      if (/^candle(lighting)?$/i.test(k)) candle = v?.time ?? v;
      else if (/^havdalah$/i.test(k)) havdalah = v?.time ?? v;
      else if (/^sunset(friday)?$/i.test(k) || /^shkia/i.test(k)) sunset = v?.time ?? v;
    }
  }
  if (candle == null || havdalah == null) {
    // Fall back to the day's zmanim: candle lighting = sunset - minutes;
    // havdalah = sunset + chosen minutes (Rabbeinu Tam = 72).
    const friRows = getZmanim(engine, friday, loc);
    const satRows = getZmanim(engine, addDays(friday, 1), loc);
    const friSunset = timeToEpoch(findZman(friRows, [/sunset|shkia/i])?.time);
    const satSunset = timeToEpoch(findZman(satRows, [/sunset|shkia/i])?.time);
    if (candle == null && friSunset != null) candle = friSunset - candleMinutes * 60000;
    if (sunset == null && friSunset != null) sunset = friSunset;
    const havMinutes = havdalahChoice === 'rt' ? 72 : Number(havdalahChoice) || 42;
    if (havdalah == null && satSunset != null) havdalah = satSunset + havMinutes * 60000;
  }
  const parasha = nameOf(callWithDate(engine?.parashaForShabbat, addDays(friday, 1), { israel }));
  const events = (tryCall(engine?.upcomingEvents, friday, 3, { israel }) || [])
    .map((ev) => eventName(ev)).filter(Boolean);
  return { friday, saturday: addDays(friday, 1), candle, havdalah, sunset, parasha, events };
}

function mountShabbat(root, helpers, uid, ctx, engine, engineErr) {
  const cities = normalizeCities(engine);
  const loc0 = loadSavedLocation(cities);
  const today = todayParts(loc0.tz);
  const dow = new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay();
  const nextFriday = addDays(today, (5 - dow + 7) % 7);
  root.innerHTML = '<p class="muted small">Candle-lighting and havdalah times for the coming eight Shabbatot, '
    + 'with the parasha and any Yom Tov falling that weekend. Choose your candle-lighting custom '
    + '(18 minutes before sunset in most places, 40 in Jerusalem) and havdalah opinion.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + locationPickerHtml(uid, cities, loc0)
    + '<div class="jewish-grid-3">'
    + dateIn(uid, 'date', 'First Friday (or any date that week)', isoOf(nextFriday))
    + numIn(uid, 'candleMinutes', 'Candle lighting: minutes before sunset', 18, 'min="0" max="120" step="1"')
    + selectIn(uid, 'havdalah', 'Havdalah opinion', [
      ['42', '42 minutes after sunset'], ['50', '50 minutes after sunset'],
      ['72', '72 minutes after sunset'], ['rt', 'Rabbeinu Tam (72 min)'],
    ], '42')
    + '</div>'
    + '<div class="jewish-checks">' + checkIn('israel', 'Israel (one-day Yom Tov) — untick for Diaspora', false) + '</div>'
    + previewBox('Next 8 Shabbatot')
    + outputBox(uid, 'Shabbat times (copy / download)', 10, 'shabbat-times.txt')
    + copyDownloadRow()
    + DISCLAIMER;

  function compute() {
    const loc = readLocation(root);
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    const chosen = parseIsoDate(val(root, 'date')) || todayParts(loc.tz);
    const chosenDow = new Date(Date.UTC(chosen.y, chosen.m - 1, chosen.d)).getUTCDay();
    const firstFriday = addDays(chosen, (5 - chosenDow + 7) % 7);
    const candleMinutes = clamp(Number(val(root, 'candleMinutes')) || 18, 0, 120);
    const havdalahChoice = String(val(root, 'havdalah') || '42');
    const israel = checked(root, 'israel');
    const weeks = Array.from({ length: 8 }, (_, i) =>
      shabbatRow(engine, addDays(firstFriday, i * 7), loc, candleMinutes, havdalahChoice, israel));
    const rowsHtml = weeks.map((w) => '<tr>'
      + `<td>${esc(prettyGregorian(w.friday))}${w.parasha ? `<br><span class="muted small">Parashat ${esc(w.parasha)}</span>` : ''}`
      + (w.events.length ? `<br><span class="jewish-event">${esc(w.events.join(' · '))}</span>` : '') + '</td>'
      + `<td class="jewish-time">🕯️ ${esc(formatTime(w.candle, loc.tz))}</td>`
      + `<td class="jewish-time">${esc(formatTime(w.sunset, loc.tz))}</td>`
      + `<td class="jewish-time">✨ ${esc(formatTime(w.havdalah, loc.tz))}<br><span class="muted small">${esc(prettyGregorian(w.saturday))}</span></td></tr>`).join('');
    setPreview(root, '<div class="jewish-table-wrap"><table class="jewish-table"><thead><tr>'
      + '<th scope="col">Friday</th><th scope="col">Candle lighting</th><th scope="col">Sunset</th><th scope="col">Havdalah (Motzei Shabbat)</th>'
      + `</tr></thead><tbody>${rowsHtml}</tbody></table></div>`
      + '<p class="muted small">When Yom Tov falls on or next to Shabbat, candle-lighting and havdalah '
      + 'arrangements change (e.g. lighting from an existing flame, havdalah/kiddush combined) — check your local calendar.</p>');
    setOutput(root, weeks.map((w) => `${prettyGregorian(w.friday)}${w.parasha ? ` (Parashat ${w.parasha})` : ''}: `
      + `candles ${formatTime(w.candle, loc.tz)}, sunset ${formatTime(w.sunset, loc.tz)}, `
      + `havdalah ${formatTime(w.havdalah, loc.tz)} ${prettyGregorian(w.saturday)}`
      + (w.events.length ? ` — ${w.events.join(', ')}` : '')).join('\n')
      + '\n\nCalculated guide only — follow your rav/local calendar.');
  }
  const update = wireLive(root, helpers, compute);
  wireLocation(root, cities, helpers, update);
  q(root, '[data-field="city"]')?.addEventListener('change', (e) => {
    const city = cities[Number(e.target.value)];
    if (city?.candleMinutes) {
      q(root, '[data-field="candleMinutes"]').value = String(city.candleMinutes);
      update();
    }
  });
  update();
}

/* ================= 170 Hebrew ↔ Gregorian Date Converter ================= */

function mountConverter(root, helpers, uid, ctx, engine, engineErr) {
  const today = todayParts(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const hebrewToday = engine ? normYMD(tryCall(engine.gregorianToHebrew, today.y, today.m, today.d)) : null;
  root.innerHTML = '<p class="muted small">Convert dates both ways between the Gregorian and Hebrew calendars, '
    + 'with today\'s Hebrew date, the coming parasha, Daf Yomi and upcoming holidays.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + statsBox()
    + '<h3 class="jewish-subhead">Gregorian → Hebrew</h3>'
    + dateIn(uid, 'gregDate', 'Gregorian date', isoOf(today))
    + '<h3 class="jewish-subhead">Hebrew → Gregorian</h3>'
    + '<div class="jewish-grid-3">'
    + numIn(uid, 'hebDay', 'Hebrew day (1-30)', hebrewToday?.d || 1, 'min="1" max="30"')
    + selectIn(uid, 'hebMonth', 'Hebrew month', [[String(hebrewToday?.m || 7), 'Loading…']], String(hebrewToday?.m || 7))
    + numIn(uid, 'hebYear', 'Hebrew year', hebrewToday?.y || 5786, 'min="1"')
    + '</div>'
    + '<div class="jewish-checks">' + checkIn('israel', 'Israel (one-day Yom Tov) — untick for Diaspora', false) + '</div>'
    + previewBox('Conversion results')
    + outputBox(uid, 'Results (copy / download)', 10, 'hebrew-date.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">Note: a Hebrew day begins at sunset, so after nightfall the Hebrew date '
    + 'is already the next day. Month numbering here follows Nisan = 1 … Tishrei = 7 … Adar = 12 (Adar II = 13 in a leap year).</p>'
    + DISCLAIMER;

  function refreshMonthOptions() {
    const sel = q(root, '[data-field="hebMonth"]');
    if (!sel || !engine) return;
    const year = Number(val(root, 'hebYear')) || hebrewToday?.y || 5786;
    const leap = Boolean(tryCall(engine.isHebrewLeapYear, year));
    const current = Number(sel.value) || hebrewToday?.m || 7;
    const maxMonth = leap ? 13 : 12;
    sel.innerHTML = Array.from({ length: maxMonth }, (_, i) => i + 1).map((m) => {
      const name = tryCall(engine.monthName, year, m) || `Month ${m}`;
      const len = tryCall(engine.hebrewMonthLength, year, m);
      return `<option value="${m}"${m === current ? ' selected' : ''}>${esc(name)} (${m}${len ? `, ${len} days` : ''})</option>`;
    }).join('');
    sel.value = String(clamp(current, 1, maxMonth));
  }
  function compute() {
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    refreshMonthOptions();
    const israel = checked(root, 'israel');
    const greg = parseIsoDate(val(root, 'gregDate')) || today;
    const hebFromGreg = normYMD(tryCall(engine.gregorianToHebrew, greg.y, greg.m, greg.d));
    const hebStr = hebFromGreg ? (tryCall(engine.hebrewDateString, hebObj(hebFromGreg)) || '') : '';
    const holidays = hebFromGreg
      ? (tryCall(engine.holidaysOnHebrewDate, hebObj(hebFromGreg), { israel }) || []).map(eventName).filter(Boolean) : [];
    const hebIn = { y: Number(val(root, 'hebYear')), m: Number(val(root, 'hebMonth')), d: Number(val(root, 'hebDay')) };
    let gregFromHeb = null; let hebInError = '';
    try { gregFromHeb = normYMD(engine.hebrewToGregorian(hebIn.y, hebIn.m, hebIn.d)); }
    catch (e) { hebInError = e.message; }
    const hebInStr = tryCall(engine.hebrewDateString, hebObj(hebIn)) || `${hebIn.d}/${hebIn.m}/${hebIn.y}`;
    const dow = new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay();
    const nextShabbat = addDays(today, (6 - dow + 7) % 7);
    const parasha = nameOf(callWithDate(engine.parashaForShabbat, nextShabbat, { israel }));
    const dafRaw = callWithDate(engine.dafYomi, today);
    const daf = typeof dafRaw === 'string' ? dafRaw
      : dafRaw ? [dafRaw.tractate || dafRaw.masechet, dafRaw.daf || dafRaw.page].filter(Boolean).join(' ') || nameOf(dafRaw) : '';
    const upcoming = (tryCall(engine.upcomingEvents, today, 90, { israel }) || []).slice(0, 12);
    setStats(root, [
      ['Today (Gregorian)', prettyGregorian(today)],
      ['Today (Hebrew)', hebrewToday ? (tryCall(engine.hebrewDateString, hebObj(hebrewToday)) || '—') : '—'],
      ['Parasha this Shabbat', parasha || '— (Yom Tov / no regular reading)'],
      ['Daf Yomi today', daf || '—'],
    ]);
    const upcomingHtml = upcoming.length
      ? '<h3 class="jewish-subhead">Coming up (next 90 days)</h3><ul class="jewish-list">'
        + upcoming.map((ev) => { const p = eventParts(ev); return `<li><strong>${esc(eventName(ev))}</strong>${p ? ` — ${esc(prettyGregorian(p))}` : ''}</li>`; }).join('')
        + '</ul>' : '';
    setPreview(root,
      `<p><strong>${esc(prettyGregorian(greg))}</strong> = <strong>${esc(hebStr || '—')}</strong>`
      + (holidays.length ? `<br><span class="jewish-event">${esc(holidays.join(' · '))}</span>` : '') + '</p>'
      + (gregFromHeb
        ? `<p><strong>${esc(hebInStr)}</strong> = <strong>${esc(prettyGregorian(gregFromHeb))}</strong></p>`
        : `<p class="error">That Hebrew date does not exist${hebInError ? ` (${esc(hebInError)})` : ''} — check the day against the month length.</p>`)
      + upcomingHtml);
    setOutput(root, [
      `${prettyGregorian(greg)} = ${hebStr}${holidays.length ? ` (${holidays.join(', ')})` : ''}`,
      gregFromHeb ? `${hebInStr} = ${prettyGregorian(gregFromHeb)}` : `${hebInStr} = (invalid date)`,
      `Today: ${prettyGregorian(today)} = ${hebrewToday ? tryCall(engine.hebrewDateString, hebObj(hebrewToday)) : '—'}`,
      parasha ? `Parasha this Shabbat (${prettyGregorian(nextShabbat)}): ${parasha}` : '',
      daf ? `Daf Yomi today: ${daf}` : '',
    ].filter(Boolean).join('\n'));
  }
  wireLive(root, helpers, compute);
  compute();
}

/* ================= 171 Sefirat HaOmer Counter ================= */

function mountOmer(root, helpers, uid, ctx, engine, engineErr) {
  const today = todayParts(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  root.innerHTML = '<p class="muted small">ספירת העומר — which day of the Omer is it? The bracha and count are '
    + 'shown in Hebrew first from your nusach\'s siddur edition, English meaning underneath. Count from the '
    + 'second night of Pesach (16 Nisan) to Shavuot — 49 days, seven complete weeks.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + selectIn(uid, 'nusach', 'Nusach (prayer version)', NUSACH_CHUNKS.map(([id, label]) => [id, label]), savedNusachL())
    + dateIn(uid, 'date', 'Date (the day whose evening count you want)', isoOf(today))
    + statsBox()
    + previewBox('The count')
    + outputBox(uid, 'Count text (copy / download)', 8, 'omer.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">🌙 The Omer is counted at night, after tzeit hakochavim. The count shown for a '
    + 'date is the count said on the evening that begins that Hebrew day — so during the daytime of, say, '
    + '17 Nisan you have already counted day 2 the night before. If you forgot at night, counting by day '
    + 'without a bracha and other details are questions for your rav.</p>'
    + DISCLAIMER;

  function compute() {
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    const parts = parseIsoDate(val(root, 'date')) || today;
    const hebrew = normYMD(tryCall(engine.gregorianToHebrew, parts.y, parts.m, parts.d));
    const hebrewStr = hebrew ? (tryCall(engine.hebrewDateString, hebObj(hebrew)) || '') : '';
    const rawDay = hebrew ? tryCall(engine.omerForHebrewDate, hebObj(hebrew)) : null;
    const day = typeof rawDay === 'number' ? rawDay : Number(rawDay?.day ?? rawDay?.count) || null;
    const wd = day ? omerWeeksDays(day) : null;
    setStats(root, [
      ['Date', prettyGregorian(parts)],
      ['Hebrew date', hebrewStr || '—'],
      ['Omer day', wd ? `${wd.day} of 49` : 'Not Omer season'],
      ['Weeks + days', wd ? `${wd.weeks} week${wd.weeks === 1 ? '' : 's'}, ${wd.days} day${wd.days === 1 ? '' : 's'}` : '—'],
    ]);
    if (!wd) {
      // Find the next day 1 (16 Nisan) by scanning forward.
      let next = null;
      for (let i = 1; i <= 400 && !next; i++) {
        const p = addDays(parts, i);
        const h = normYMD(tryCall(engine.gregorianToHebrew, p.y, p.m, p.d));
        const d = h ? tryCall(engine.omerForHebrewDate, hebObj(h)) : null;
        if ((typeof d === 'number' ? d : d?.day) === 1) next = p;
      }
      setPreview(root, `<p>🌾 <strong>${esc(prettyGregorian(parts))}</strong> (${esc(hebrewStr)}) is not during `
        + 'Sefirat HaOmer (16 Nisan – 5 Sivan).</p>'
        + (next ? `<p>The next count (day 1, said on the evening beginning 16 Nisan) falls on <strong>${esc(prettyGregorian(next))}</strong>.</p>` : ''));
      setOutput(root, `${prettyGregorian(parts)} (${hebrewStr}) — not Omer season.${next ? ` Next day 1: ${prettyGregorian(next)}.` : ''}`);
      return;
    }
    const nusach = String(val(root, 'nusach') || savedNusachL());
    saveNusachL(nusach);
    const oc = engine.omerCountText(wd.day, nusach);
    const numeral = tryCall(engine.hebrewNumeral, wd.day) || '';
    setPreview(root,
      `<p class="muted small">Nusach: ${esc(nusachLabelL(nusach))} — say the Hebrew bracha, then the Hebrew count. Day ${wd.day} of 49`
      + (numeral ? ` (<span class="jewish-he" dir="rtl" lang="he">${esc(numeral)}</span>)` : '')
      + ` — ${wd.weeks} complete week${wd.weeks === 1 ? '' : 's'} and ${wd.days} day${wd.days === 1 ? '' : 's'}.</p>`
      + `<p class="jewish-prayer-he" dir="rtl" lang="he">${esc(oc.bracha)}</p>`
      + `<p class="jewish-prayer-he" dir="rtl" lang="he">${esc(oc.hebrew)}</p>`
      + `<p class="muted small"><strong>English meaning (secondary):</strong> ${esc(oc.brachaEnglish || '')} ${esc(oc.english)}.</p>`);
    setOutput(root, [`Nusach: ${nusachLabelL(nusach)} — Day ${wd.day} of the Omer (${wd.weeks} weeks, ${wd.days} days) — ${prettyGregorian(parts)} (${hebrewStr})`,
      oc.bracha, oc.hebrew, `English meaning (secondary): ${oc.brachaEnglish || ''} ${oc.english}.`].filter(Boolean).join('\n\n'));
  }
  wireLive(root, helpers, compute);
  compute();
}

/* ================= 172 Gematria & Hebrew Inspector ================= */

function mountGematria(root, helpers, uid, ctx, engine, engineErr) {
  root.innerHTML = '<p class="muted small">Type or paste Hebrew to see its gematria (letter values), a '
    + 'letter-by-letter breakdown, Atbash and Albam ciphers, and what nikud (vowel points) it contains.</p>'
    + textIn(uid, 'hebrew', 'Hebrew text', 'שָׁלוֹם', 'dir="rtl" lang="he" spellcheck="false" autocomplete="off"',
      'Nikud is fine — values are counted on the letters. Final letters (ך ם ן ף ץ) count as their regular form unless you tick mispar gadol.')
    + '<div class="jewish-checks">' + checkIn('gadol', 'Mispar gadol (final letters = 500-900)', false) + '</div>'
    + statsBox()
    + previewBox('Breakdown, ciphers & nikud')
    + outputBox(uid, 'Result (copy / download)', 10, 'gematria.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">Root (shoresh) note: no Hebrew dictionary data ships with this tool, so the '
    + '"possible root" below is only a mechanical guess (common prefixes/suffixes stripped). '
    + 'Check it in a real dictionary before relying on it.</p>';

  function compute() {
    const input = String(val(root, 'hebrew') || '');
    const gadol = checked(root, 'gadol');
    const rows = hebrewLetterBreakdown(input);
    const total = gematriaTotal(input, gadol);
    const engineTotal = engine ? tryCall(engine.gematria, input) : null;
    const engineValue = typeof engineTotal === 'number' ? engineTotal
      : Number(engineTotal?.total ?? engineTotal?.value ?? engineTotal?.hechrachi) || null;
    const stripped = engine?.stripNikud ? tryCall(engine.stripNikud, input) : stripNikudLocal(input);
    const noTeamim = engine?.stripTeamim ? tryCall(engine.stripTeamim, input) : stripTeamimLocal(input);
    const nikudInfo = engine ? tryCall(engine.inspectNikud, input) : null;
    const firstWord = stripNikudLocal(input).trim().split(/\s+/)[0] || '';
    const rootGuess = firstWord ? shoreshGuess(firstWord) : null;
    setStats(root, [
      ['Gematria', rows.length ? String(total) : '—'],
      ['Letters', String(rows.length)],
      ['Atbash', atbash(input) || '—'],
      ['Albam', albam(input) || '—'],
    ]);
    const breakdown = rows.length
      ? '<div class="jewish-table-wrap"><table class="jewish-table"><thead><tr><th scope="col">Letter</th>'
        + '<th scope="col">Name</th><th scope="col">Value</th></tr></thead><tbody>'
        + rows.map((r) => `<tr><td class="jewish-he" dir="rtl" lang="he">${esc(r.char)}</td><td>${esc(r.name)}</td>`
          + `<td class="jewish-time">${gadol ? r.gadol : r.value}</td></tr>`).join('')
        + `</tbody></table></div><p><strong>Total: ${total}</strong>${gadol ? ' (mispar gadol)' : ''}`
        + (engineValue != null && !gadol && engineValue !== total
          ? ` <span class="muted small">(engine reports ${engineValue} — counting method may differ)</span>` : '')
        + '</p>'
      : '<p class="muted">No Hebrew letters yet — type some Hebrew above (e.g. שלום = 376, חי = 18).</p>';
    let nikudHtml = '';
    if (Array.isArray(nikudInfo) && nikudInfo.length) {
      nikudHtml = '<h3 class="jewish-subhead">Nikud found</h3><ul class="jewish-list">'
        + nikudInfo.map((n) => `<li>${esc(typeof n === 'string' ? n
          : [n.char || n.mark || n.symbol, n.name || n.label, n.codepoint || n.code].filter(Boolean).join(' — ') || JSON.stringify(n))}</li>`).join('')
        + '</ul>';
    } else if (nikudInfo && typeof nikudInfo === 'object' && Object.keys(nikudInfo).length) {
      const counts = nikudInfo.counts && typeof nikudInfo.counts === 'object' ? nikudInfo.counts : null;
      nikudHtml = '<h3 class="jewish-subhead">Nikud found</h3>'
        + (counts && Object.keys(counts).length
          ? '<ul class="jewish-list">' + Object.entries(counts).map(([k, v]) => `<li>${esc(k)} × ${esc(v)}</li>`).join('') + '</ul>'
          : `<p class="muted small">${esc(nikudInfo.nikud ?? 0)} nikud mark(s), ${esc(nikudInfo.teamim ?? 0)} teamim.</p>`);
    } else {
      const marks = [...input].filter((ch) => /[\u0591-\u05C7]/.test(ch));
      nikudHtml = `<p class="muted small">${marks.length
        ? `${marks.length} nikud/teamim mark(s) present.`
        : 'No nikud (vowel points) in this text.'}</p>`;
    }
    setPreview(root, breakdown
      + `<p>Atbash: <span class="jewish-he" dir="rtl" lang="he">${esc(atbash(input))}</span>`
      + ` · Albam: <span class="jewish-he" dir="rtl" lang="he">${esc(albam(input))}</span></p>`
      + `<p>Without nikud: <span class="jewish-he" dir="rtl" lang="he">${esc(stripped ?? '')}</span>`
      + ` · Without teamim only: <span class="jewish-he" dir="rtl" lang="he">${esc(noTeamim ?? '')}</span></p>`
      + nikudHtml
      + (rootGuess?.guess
        ? `<p>Possible root of <span class="jewish-he" dir="rtl" lang="he">${esc(firstWord)}</span>: `
          + `<strong class="jewish-he" dir="rtl" lang="he">${esc(rootGuess.guess)}</strong>`
          + (rootGuess.notes.length ? ` <span class="muted small">(${esc(rootGuess.notes.join('; '))})</span>` : '')
          + ' <span class="muted small">— mechanical guess only, verify in a dictionary.</span></p>' : ''));
    setOutput(root, rows.length ? [
      `${stripNikudLocal(input)} = ${total}${gadol ? ' (mispar gadol)' : ''}`,
      rows.map((r) => `${r.char} ${r.name} ${gadol ? r.gadol : r.value}`).join(' + '),
      `Atbash: ${atbash(input)}`, `Albam: ${albam(input)}`,
      `Without nikud: ${stripped ?? ''}`,
    ].join('\n') : 'No Hebrew letters entered.');
  }
  wireLive(root, helpers, compute);
  compute();
}

/* ================= 173 Fasts, Rosh Chodesh & Yom Tov Countdown ================= */

function mountCountdown(root, helpers, uid, ctx, engine, engineErr) {
  const cities = normalizeCities(engine);
  const loc0 = loadSavedLocation(cities);
  root.innerHTML = '<p class="muted small">What\'s coming up in the Jewish calendar — fasts, Rosh Chodesh and '
    + 'Yom Tov — with countdowns, and fast start/end times for your location.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + locationPickerHtml(uid, cities, loc0)
    + '<div class="jewish-checks">' + checkIn('israel', 'Israel (one-day Yom Tov) — untick for Diaspora', false) + '</div>'
    + selectIn(uid, 'filter', 'Show', [['all', 'Everything'], ['fast', 'Fasts only'],
      ['rosh-chodesh', 'Rosh Chodesh only'], ['holiday', 'Yom Tov / holidays only']], 'all')
    + statsBox()
    + previewBox('Upcoming events')
    + outputBox(uid, 'Upcoming events (copy / download)', 12, 'jewish-calendar.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">Fast times: minor fasts run from alot hashachar (dawn) to tzeit hakochavim '
    + '(nightfall) on the day; Yom Kippur and Tisha B\'Av begin before sunset the evening before. '
    + 'Opinions differ — follow your rav/local calendar, and ask a rav about fasting if you are unwell, '
    + 'pregnant, nursing or on medication.</p>'
    + DISCLAIMER;

  const classify = (ev) => {
    const text = `${eventType(ev)} ${eventName(ev)}`.toLowerCase();
    if (/fast|tzom|taanit|yom kippur|tisha/.test(text)) return 'fast';
    if (/rosh chodesh|rosh hodesh/.test(text)) return 'rosh-chodesh';
    return 'holiday';
  };
  function fastTimes(parts, loc) {
    const rows = getZmanim(engine, parts, loc);
    const dawn = findZman(rows, [/alot|dawn/i]);
    const tzeit = findZman(rows, [/tzeit-42/i, /tzeit|nightfall|tzeis/i]);
    const eveRows = getZmanim(engine, addDays(parts, -1), loc);
    const eveSunset = findZman(eveRows, [/sunset|shkia/i]);
    return {
      dawn: dawn ? formatTime(dawn.time, loc.tz) : '—',
      tzeit: tzeit ? formatTime(tzeit.time, loc.tz) : '—',
      eveSunset: eveSunset ? formatTime(eveSunset.time, loc.tz) : '—',
    };
  }
  function compute() {
    const loc = readLocation(root);
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    const israel = checked(root, 'israel');
    const filter = String(val(root, 'filter') || 'all');
    const today = todayParts(loc.tz);
    const hebrewToday = normYMD(tryCall(engine.gregorianToHebrew, today.y, today.m, today.d));
    const events = (tryCall(engine.upcomingEvents, today, 400, { israel }) || [])
      .map((ev) => ({ ev, parts: eventParts(ev), name: eventName(ev), kind: classify(ev) }))
      .filter((e) => e.parts && e.name && (filter === 'all' || e.kind === filter))
      .slice(0, 40);
    const daysUntil = (parts) => Math.round(
      (Date.UTC(parts.y, parts.m - 1, parts.d) - Date.UTC(today.y, today.m - 1, today.d)) / 86400000);
    const nextFast = events.find((e) => e.kind === 'fast');
    setStats(root, [
      ['Today', prettyGregorian(today)],
      ['Hebrew date', hebrewToday ? (tryCall(engine.hebrewDateString, hebObj(hebrewToday)) || '—') : '—'],
      ['Next event', events[0] ? `${events[0].name} (${daysUntil(events[0].parts)}d)` : '—'],
      ['Next fast', nextFast ? `${nextFast.name} (${daysUntil(nextFast.parts)}d)` : '—'],
    ]);
    const lines = [];
    const html = events.length ? '<ul class="jewish-list jewish-events">' + events.map((e) => {
      const days = daysUntil(e.parts);
      const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
      let extra = '';
      if (e.kind === 'fast') {
        const ft = fastTimes(e.parts, loc);
        const major = /yom kippur|tisha/i.test(e.name);
        extra = major
          ? ` — begins before sunset ${ft.eveSunset} the evening before, ends ${ft.tzeit}`
          : ` — ${ft.dawn} (dawn) to ${ft.tzeit} (nightfall)`;
      }
      lines.push(`${e.name} — ${prettyGregorian(e.parts)} (${when})${extra}`);
      return `<li><strong>${esc(e.name)}</strong> <span class="jewish-count-badge">${esc(when)}</span><br>`
        + `<span class="muted small">${esc(prettyGregorian(e.parts))}${esc(extra)}</span></li>`;
    }).join('') + '</ul>'
      : '<p class="muted">No events returned — try a different filter.</p>';
    setPreview(root, html);
    setOutput(root, lines.join('\n') || 'No upcoming events returned.');
  }
  const update = wireLive(root, helpers, compute);
  wireLocation(root, cities, helpers, update);
  update();
}

/* ================= shared helpers for tools 174-185 ================= */

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Shabbat (Saturday)'];
const loadJSON = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v ?? fallback; } catch { return fallback; }
};
const saveJSON = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
const gregParts = (g) => normYMD(g);
const gregLabel = (g) => { const p = gregParts(g); return p ? prettyGregorian(p) : '—'; };
const hebLabel = (engine, h) => (h ? (tryCall(engine?.hebrewDateString, hebObj(normYMD(h) || h)) || `${h.day} ${h.monthName || ''} ${h.year}`) : '—');
const daysBetweenParts = (a, b) => Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000);

// Hebrew day/month/year field trio. Month options are refreshed from the
// engine for the chosen year (Adar I/II + month lengths).
function hebrewDateFieldsHtml(uid, prefix, label, initial) {
  return `<fieldset class="jewish-location"><legend>${esc(label)}</legend><div class="jewish-grid-3">`
    + numIn(uid, `${prefix}Day`, 'Hebrew day (1-30)', initial?.d || 1, 'min="1" max="30"')
    + selectIn(uid, `${prefix}Month`, 'Hebrew month', [[String(initial?.m || 7), 'Loading…']], String(initial?.m || 7))
    + numIn(uid, `${prefix}Year`, 'Hebrew year', initial?.y || 5786, 'min="1"')
    + '</div></fieldset>';
}
function refreshHebrewMonthOptions(root, engine, prefix) {
  const sel = q(root, `[data-field="${prefix}Month"]`);
  if (!sel || !engine) return;
  const year = Number(val(root, `${prefix}Year`)) || 5786;
  const leap = Boolean(tryCall(engine.isHebrewLeapYear, year));
  const current = Number(sel.value) || 7;
  const maxMonth = leap ? 13 : 12;
  sel.innerHTML = Array.from({ length: maxMonth }, (_, i) => i + 1).map((m) => {
    const name = tryCall(engine.monthName, year, m) || `Month ${m}`;
    const len = tryCall(engine.hebrewMonthLength, year, m);
    return `<option value="${m}"${m === current ? ' selected' : ''}>${esc(name)} (${m}${len ? `, ${len} days` : ''})</option>`;
  }).join('');
  sel.value = String(clamp(current, 1, maxMonth));
}
const readHebrewFields = (root, prefix) => ({
  year: Number(val(root, `${prefix}Year`)),
  month: Number(val(root, `${prefix}Month`)),
  day: Number(val(root, `${prefix}Day`)),
});
const todayLocalParts = () => todayParts(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

// Minimal ICS (RFC 5545) builder for all-day events. Pure + tested.
export function buildIcs(events, calName = 'LAZER Tools') {
  const escIcs = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//vorhand.co.uk//LAZER Tools//EN', `X-WR-CALNAME:${escIcs(calName)}`];
  (events || []).forEach((ev, i) => {
    const p = normYMD(ev.date ?? ev);
    if (!p) return;
    const start = `${p.y}${pad2(p.m)}${pad2(p.d)}`;
    const endP = addDays(p, 1);
    const end = `${endP.y}${pad2(endP.m)}${pad2(endP.d)}`;
    lines.push('BEGIN:VEVENT', `UID:lazer-tools-${start}-${i}@vorhand.co.uk`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`, `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${escIcs(ev.title || ev.summary || 'Event')}`);
    if (ev.description) lines.push(`DESCRIPTION:${escIcs(ev.description)}`);
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/* ================= 174 Yahrzeit Calculator ================= */

function mountYahrzeit(root, helpers, uid, ctx, engine, engineErr) {
  const today = todayLocalParts();
  const hebToday = engine ? normYMD(tryCall(engine.gregorianToHebrew, today.y, today.m, today.d)) : null;
  root.innerHTML = '<p class="muted small">Work out the next ten yahrzeit dates (anniversary of a passing, '
    + 'by the Hebrew date) from either the Gregorian or Hebrew date of passing, with the Adar leap-year '
    + 'and 30 Cheshvan/Kislev cases explained. Export them as a calendar (.ics) file.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + textIn(uid, 'name', 'Name (optional, for the calendar export)', '', 'placeholder="e.g. Zeidy"')
    + selectIn(uid, 'inputKind', 'Date of passing given as', [['gregorian', 'Gregorian date'], ['hebrew', 'Hebrew date']], 'gregorian')
    + dateIn(uid, 'gregDate', 'Gregorian date of passing', isoOf(addDays(today, -365)),
      'If the passing was after sunset, the Hebrew date is already the next day — check which Hebrew date applies.')
    + hebrewDateFieldsHtml(uid, 'heb', 'Hebrew date of passing', hebToday ? { ...hebToday, y: hebToday.y - 1 } : null)
    + '<div class="jewish-checks">' + checkIn('afterSunset', 'Passing was after sunset (Hebrew date is the next day)', false) + '</div>'
    + statsBox()
    + previewBox('Next 10 yahrzeits')
    + outputBox(uid, 'Yahrzeit dates / ICS (copy or download .ics)', 12, 'yahrzeits.ics')
    + btnRow(btn('showIcs', 'Show ICS calendar text', true) + btn('downloadOutput', 'Download .ics')
      + btn('showList', 'Show plain list') + btn('copyOutput', 'Copy output'))
    + '<p class="jewish-note">🕯️ Customs vary: candle-lighting (from the evening before), Kaddish, '
    + 'learning Mishnayos and visiting the kever are common minhagim; the exact observance — especially '
    + 'Adar I vs Adar II and 30 Cheshvan/Kislev cases — should follow your family custom / ask a rav. '
    + 'This calculator is a guide, not a psak.</p>'
    + DISCLAIMER;

  let mode = 'list';
  let lastEvents = [];
  let lastLines = [];
  function compute() {
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    refreshHebrewMonthOptions(root, engine, 'heb');
    const kind = String(val(root, 'inputKind') || 'gregorian');
    let deathHebrew;
    if (kind === 'hebrew') {
      deathHebrew = readHebrewFields(root, 'heb');
      // Validate via engine (throws with a clear message if impossible).
      engine.hebrewToGregorian(deathHebrew.year, deathHebrew.month, deathHebrew.day);
    } else {
      const parts = parseIsoDate(val(root, 'gregDate'));
      if (!parts) throw new Error('Enter a valid Gregorian date of passing.');
      const shifted = checked(root, 'afterSunset') ? addDays(parts, 1) : parts;
      const h = normYMD(engine.gregorianToHebrew(shifted.y, shifted.m, shifted.d));
      deathHebrew = { year: h.y, month: h.m, day: h.d };
    }
    const name = String(val(root, 'name') || '').trim();
    const list = engine.yahrzeitDates(deathHebrew, 10, today);
    lastEvents = list.map((y) => ({
      date: y.gregorian,
      title: `Yahrzeit${name ? ` — ${name}` : ''} (${hebLabel(engine, y.hebrew)})`,
      description: `Yahrzeit, ${y.yearsSince} years. Hebrew date ${hebLabel(engine, y.hebrew)}.${y.note ? ` ${y.note}` : ''} Customs vary — check local custom.`,
    }));
    lastLines = list.map((y) => `${gregLabel(y.gregorian)} — ${hebLabel(engine, y.hebrew)} (${y.yearsSince} years)`
      + (y.note ? `\n    Note: ${y.note}` : '')
      + y.alternatives.map((a) => `\n    Alternative: ${a.label} — ${gregLabel(a.gregorian)} (${hebLabel(engine, a.hebrew)})`).join(''));
    setStats(root, [
      ['Hebrew date of passing', hebLabel(engine, deathHebrew)],
      ['Next yahrzeit', list[0] ? gregLabel(list[0].gregorian) : '—'],
      ['In', list[0] ? `${daysBetweenParts(today, gregParts(list[0].gregorian))} days` : '—'],
      ['Shown', 'next 10'],
    ]);
    setPreview(root, '<div class="jewish-table-wrap"><table class="jewish-table"><thead><tr>'
      + '<th scope="col">Yahrzeit</th><th scope="col">Gregorian</th><th scope="col">Hebrew</th><th scope="col">Notes</th></tr></thead><tbody>'
      + list.map((y) => `<tr><td>${y.yearsSince} years</td><td>${esc(gregLabel(y.gregorian))}</td>`
        + `<td>${esc(hebLabel(engine, y.hebrew))}</td><td class="muted small">${esc(y.note || '')}`
        + y.alternatives.map((a) => `<br>Alternative: ${esc(a.label)} — ${esc(gregLabel(a.gregorian))}`).join('')
        + '</td></tr>').join('')
      + '</tbody></table></div>'
      + '<p class="muted small">Adar rules: died in Adar II (leap year) → Adar in a common year; died in '
      + 'Adar I → Adar in a common year, Adar I in a leap year; died in Adar of a common year → shown in '
      + 'Adar II of a leap year, with Adar I listed as an alternative custom. 30 Cheshvan / 30 Kislev in a '
      + '29-day month year is shown on 1 Kislev / 1 Tevet with 29th listed as an alternative. '
      + 'Check your family custom.</p>');
    setOutput(root, mode === 'ics'
      ? buildIcs(lastEvents, `Yahrzeits${name ? ` — ${name}` : ''}`)
      : [`Yahrzeits${name ? ` — ${name}` : ''} (Hebrew date of passing: ${hebLabel(engine, deathHebrew)})`, '', ...lastLines,
        '', 'Customs vary — candle/Kaddish from the evening before; check local custom.'].join('\n'));
  }
  wireLive(root, helpers, compute, {
    showIcs: () => { mode = 'ics'; compute(); helpers.setStatus('ICS text shown — press Download .ics to save it.', 'ok'); },
    showList: () => { mode = 'list'; compute(); },
  });
  compute();
}

/* ================= 175 Bar/Bat Mitzvah Date Calculator ================= */

function mountBarBatMitzvah(root, helpers, uid, ctx, engine, engineErr) {
  const today = todayLocalParts();
  root.innerHTML = '<p class="muted small">Enter a birth date to find the Hebrew 13th birthday (bar mitzvah) '
    + 'or 12th birthday (bat mitzvah): the Gregorian date, the Shabbat on/after it and its parasha, and a countdown.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + dateIn(uid, 'birthDate', 'Gregorian birth date', isoOf(addDays(today, -365 * 12)),
      'Born after sunset? The Hebrew birth date is the next day — tick the box below.')
    + '<div class="jewish-checks">'
    + checkIn('afterSunset', 'Born after sunset (Hebrew date is the next day)', false)
    + checkIn('israel', 'Israel (one-day Yom Tov) — untick for Diaspora', false)
    + '</div>'
    + selectIn(uid, 'type', 'Bar or bat mitzvah', [['bar', 'Bar mitzvah (13th Hebrew birthday)'], ['bat', 'Bat mitzvah (12th Hebrew birthday)']], 'bar')
    + statsBox()
    + previewBox('Result')
    + outputBox(uid, 'Result (copy / download)', 8, 'bar-bat-mitzvah.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">A boy becomes bar mitzvah at the start of his 13th Hebrew birthday '
    + '(the evening before, at nightfall) and a girl bat mitzvah at her 12th; the celebration Shabbat is '
    + 'normally the first Shabbat on/after the birthday so he can be called up as an adult. Adar leap-year '
    + 'and 30 Cheshvan/Kislev birthdays follow the rules explained in the result — confirm with your rav/shul.</p>'
    + DISCLAIMER;

  function compute() {
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    const parts = parseIsoDate(val(root, 'birthDate'));
    if (!parts) throw new Error('Enter a valid birth date.');
    const shifted = checked(root, 'afterSunset') ? addDays(parts, 1) : parts;
    const h = normYMD(engine.gregorianToHebrew(shifted.y, shifted.m, shifted.d));
    const birthHebrew = { year: h.y, month: h.m, day: h.d };
    const result = engine.barBatMitzvah(birthHebrew, { type: String(val(root, 'type') || 'bar'), israel: checked(root, 'israel') });
    const days = daysBetweenParts(today, gregParts(result.gregorian));
    const parashaName = result.parasha?.parasha || '';
    setStats(root, [
      ['Hebrew birth date', hebLabel(engine, birthHebrew)],
      [`${result.type === 'bat' ? 'Bat' : 'Bar'} mitzvah date`, gregLabel(result.gregorian)],
      ['Hebrew date', hebLabel(engine, result.hebrew)],
      ['Countdown', days > 0 ? `${days} days` : days === 0 ? 'today!' : `${-days} days ago`],
    ]);
    setPreview(root,
      `<p>🎉 <strong>${result.type === 'bat' ? 'Bat' : 'Bar'} mitzvah:</strong> ${esc(gregLabel(result.gregorian))} `
      + `(${esc(hebLabel(engine, result.hebrew))}), turning ${result.age} by the Hebrew calendar.</p>`
      + `<p><strong>Shabbat on/after:</strong> ${esc(gregLabel(result.shabbat))}`
      + (parashaName ? ` — Parashat <strong>${esc(parashaName)}</strong>` : ' — a festival Shabbat (no regular parasha; check the shul calendar)')
      + '.</p>'
      + (result.note ? `<p class="muted small">${esc(result.note)}</p>` : '')
      + result.alternatives.map((a) => `<p class="muted small">Alternative: ${esc(a.label)} — ${esc(gregLabel(a.gregorian))}.</p>`).join(''));
    setOutput(root, [
      `${result.type === 'bat' ? 'Bat' : 'Bar'} mitzvah: ${gregLabel(result.gregorian)} (${hebLabel(engine, result.hebrew)})`,
      `Hebrew birth date: ${hebLabel(engine, birthHebrew)}`,
      `Shabbat on/after: ${gregLabel(result.shabbat)}${parashaName ? ` — Parashat ${parashaName}` : ''}`,
      days >= 0 ? `Countdown: ${days} days` : `Was ${-days} days ago`,
      result.note || '',
    ].filter(Boolean).join('\n'));
  }
  wireLive(root, helpers, compute);
  compute();
}

/* ================= 176 Hebrew Birthday & Age Finder ================= */

function mountHebrewBirthday(root, helpers, uid, ctx, engine, engineErr) {
  const today = todayLocalParts();
  root.innerHTML = '<p class="muted small">Find your Hebrew birth date, your age in Hebrew years, and your '
    + 'next Hebrew birthdays (they move around the Gregorian calendar, especially around Adar).</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + dateIn(uid, 'birthDate', 'Gregorian birth date', '2000-01-01',
      'Born after sunset? Tick below — the Hebrew date is then the next day.')
    + '<div class="jewish-checks">' + checkIn('afterSunset', 'Born after sunset (Hebrew date is the next day)', false) + '</div>'
    + statsBox()
    + previewBox('Hebrew birthdays')
    + outputBox(uid, 'Result (copy / download)', 10, 'hebrew-birthday.txt')
    + copyDownloadRow()
    + DISCLAIMER;

  function compute() {
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    const parts = parseIsoDate(val(root, 'birthDate'));
    if (!parts) throw new Error('Enter a valid birth date.');
    const shifted = checked(root, 'afterSunset') ? addDays(parts, 1) : parts;
    const h = normYMD(engine.gregorianToHebrew(shifted.y, shifted.m, shifted.d));
    const birthHebrew = { year: h.y, month: h.m, day: h.d };
    const upcoming = engine.hebrewBirthdayDates(birthHebrew, 8, today);
    const next = upcoming[0];
    const ageNow = next ? next.age - 1 : 0;
    const thisYear = engine.hebrewAnniversaryInYear(birthHebrew, next ? next.hebrewYear - 1 : h.y + 1, 'birthday');
    setStats(root, [
      ['Hebrew birth date', hebLabel(engine, birthHebrew)],
      ['Age (Hebrew years)', String(Math.max(ageNow, 0))],
      ['Next Hebrew birthday', next ? gregLabel(next.gregorian) : '—'],
      ['Turning', next ? String(next.age) : '—'],
    ]);
    setPreview(root,
      `<p>🎂 Born <strong>${esc(gregLabel(parts))}</strong> = <strong>${esc(hebLabel(engine, birthHebrew))}</strong>. `
      + `Most recent Hebrew birthday: ${esc(gregLabel(thisYear.gregorian))} (${esc(hebLabel(engine, thisYear.hebrew))}).</p>`
      + '<div class="jewish-table-wrap"><table class="jewish-table"><thead><tr><th scope="col">Turning</th>'
      + '<th scope="col">Gregorian</th><th scope="col">Hebrew</th><th scope="col">In</th></tr></thead><tbody>'
      + upcoming.map((b) => `<tr><td>${b.age}</td><td>${esc(gregLabel(b.gregorian))}</td>`
        + `<td>${esc(hebLabel(engine, b.hebrew))}</td><td>${daysBetweenParts(today, gregParts(b.gregorian))} days</td></tr>`).join('')
      + '</tbody></table></div>'
      + upcoming.filter((b) => b.note).map((b) => `<p class="muted small">Turning ${b.age}: ${esc(b.note)}</p>`).join(''));
    setOutput(root, [
      `Hebrew birth date: ${hebLabel(engine, birthHebrew)} (born ${gregLabel(parts)})`,
      `Age in Hebrew years: ${Math.max(ageNow, 0)}`,
      ...upcoming.map((b) => `Turning ${b.age}: ${gregLabel(b.gregorian)} (${hebLabel(engine, b.hebrew)})`),
    ].join('\n'));
  }
  wireLive(root, helpers, compute);
  compute();
}

/* ================= 177 Shabbat Mode & Pre-Shabbat Checklist ================= */

export const SHABBAT_CHECKLIST_DEFAULT = [
  'Set timers / lights for Shabbat',
  'Switch fridge/freezer to Shabbat mode (or tape the light switch)',
  'Hot plate / urn on and filled',
  'Challah, wine/grape juice and candles ready',
  'Candles + matches/lighter in place',
  'Tissues / toilet paper torn',
  'Shabbat clothes laid out, shoes polished',
  'Keys, siddur and tallit ready',
  'Phone/computer off or on silent, out of the way',
  'Eruv checked (if you rely on one)',
  'Guests / meals confirmed',
  'Last messages and calls done',
];
export const SHABBAT_CHECKLIST_LS_KEY = 'vorhand-tools:shabbat-checklist';

function mountShabbatChecklist(root, helpers, uid, ctx, engine, engineErr) {
  const cities = normalizeCities(engine);
  const loc0 = loadSavedLocation(cities);
  root.innerHTML = '<p class="muted small">A calm countdown to candle-lighting and havdalah for your city, '
    + 'with a pre-Shabbat checklist you can tick off, customise and print. Ticks and custom items are '
    + 'saved only in this browser.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + locationPickerHtml(uid, cities, loc0)
    + '<div class="jewish-grid-2">'
    + numIn(uid, 'candleMinutes', 'Candle lighting: minutes before sunset', 18, 'min="0" max="120"')
    + selectIn(uid, 'havdalah', 'Havdalah opinion', [['42', '42 minutes after sunset'], ['50', '50 minutes'], ['72', '72 minutes / Rabbeinu Tam']], '42')
    + '</div>'
    + '<p class="jewish-countdown" data-countdown aria-live="polite"></p>'
    + statsBox()
    + previewBox('Pre-Shabbat checklist')
    + textIn(uid, 'customItem', 'Add your own item', '', 'placeholder="e.g. Put the cholent on"')
    + btnRow(btn('addItem', 'Add item', true) + btn('resetTicks', 'Untick all') + btn('resetList', 'Reset to default list')
      + btn('printList', '🖨 Print checklist'))
    + outputBox(uid, 'Checklist + times (copy / download)', 12, 'shabbat-checklist.txt')
    + copyDownloadRow()
    + DISCLAIMER;

  let state = loadJSON(SHABBAT_CHECKLIST_LS_KEY, null);
  if (!state || !Array.isArray(state.items)) {
    state = { items: SHABBAT_CHECKLIST_DEFAULT.map((label) => ({ label, done: false, custom: false })) };
  }
  const save = () => saveJSON(SHABBAT_CHECKLIST_LS_KEY, state);
  let candleEpoch = null;
  let havdalahEpoch = null;
  let summaryLines = [];

  function compute() {
    const loc = readLocation(root);
    const candleMinutes = clamp(Number(val(root, 'candleMinutes')) || 18, 0, 120);
    const havdalahChoice = String(val(root, 'havdalah') || '42');
    let timesHtml = '';
    summaryLines = [];
    if (engine) {
      const today = todayParts(loc.tz);
      const dow = new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay();
      // This week's Friday, or next Friday if Shabbat has already ended.
      let friday = addDays(today, (5 - dow + 7) % 7);
      let row = shabbatRow(engine, friday, loc, candleMinutes, havdalahChoice, false);
      if (timeToEpoch(row.havdalah) != null && timeToEpoch(row.havdalah) < Date.now()) {
        friday = addDays(friday, 7);
        row = shabbatRow(engine, friday, loc, candleMinutes, havdalahChoice, false);
      }
      candleEpoch = timeToEpoch(row.candle);
      havdalahEpoch = timeToEpoch(row.havdalah);
      setStats(root, [
        ['Candle lighting', `${formatTime(row.candle, loc.tz)} ${gregLabel(row.friday)}`],
        ['Sunset Friday', formatTime(row.sunset, loc.tz)],
        ['Havdalah', `${formatTime(row.havdalah, loc.tz)} ${gregLabel(row.saturday)}`],
        ['Parasha', row.parasha || '—'],
      ]);
      summaryLines = [
        `Candle lighting: ${formatTime(row.candle, loc.tz)} ${gregLabel(row.friday)} (${candleMinutes} min before sunset)`,
        `Havdalah: ${formatTime(row.havdalah, loc.tz)} ${gregLabel(row.saturday)} (${havdalahChoice} min opinion)`,
        row.parasha ? `Parashat ${row.parasha}` : '',
      ].filter(Boolean);
      timesHtml = `<p>🕯️ <strong>Candles ${esc(formatTime(row.candle, loc.tz))}</strong> ${esc(gregLabel(row.friday))}`
        + ` · ✨ <strong>Havdalah ${esc(formatTime(row.havdalah, loc.tz))}</strong> ${esc(gregLabel(row.saturday))}`
        + (row.parasha ? ` · Parashat ${esc(row.parasha)}` : '') + '</p>';
    } else {
      timesHtml = '<p class="muted">Engine unavailable — checklist still works; times need the engine.</p>';
    }
    const doneCount = state.items.filter((i) => i.done).length;
    setPreview(root, timesHtml
      + `<h3 class="jewish-subhead">Pre-Shabbat checklist</h3><p class="muted small">${doneCount} of ${state.items.length} done. Good Shabbos!</p>`
      + '<ul class="jewish-list jewish-checklist">'
      + state.items.map((item, i) => `<li><label class="check"><input type="checkbox" data-check-idx="${i}"${item.done ? ' checked' : ''}> `
        + `${item.done ? `<s>${esc(item.label)}</s>` : esc(item.label)}</label>`
        + (item.custom ? ` <button type="button" class="btn btn-ghost jewish-mini-btn" data-action="deleteItem" data-idx="${i}">Delete</button>` : '')
        + '</li>').join('')
      + '</ul>');
    setOutput(root, [...summaryLines, '', 'Pre-Shabbat checklist:',
      ...state.items.map((i) => `${i.done ? '[x]' : '[ ]'} ${i.label}`)].join('\n'));
    tick();
  }
  function tick() {
    const el = q(root, '[data-countdown]');
    if (!el) return;
    const now = Date.now();
    if (candleEpoch && now < candleEpoch) el.textContent = `🕯️ Candle-lighting in ${formatCountdownMs(candleEpoch - now)}`;
    else if (havdalahEpoch && now < havdalahEpoch) el.textContent = `✨ Shabbat — havdalah in ${formatCountdownMs(havdalahEpoch - now)}. Good Shabbos!`;
    else el.textContent = '';
  }
  const update = wireLive(root, helpers, compute, {
    addItem: () => {
      const label = String(val(root, 'customItem') || '').trim();
      if (!label) throw new Error('Type an item first.');
      state.items.push({ label, done: false, custom: true });
      save();
      q(root, '[data-field="customItem"]').value = '';
      helpers.setStatus(`Added "${label}".`, 'ok');
      compute();
    },
    deleteItem: (b) => { state.items.splice(Number(b.dataset.idx), 1); save(); compute(); },
    resetTicks: () => { state.items.forEach((i) => { i.done = false; }); save(); compute(); },
    resetList: () => {
      state = { items: SHABBAT_CHECKLIST_DEFAULT.map((label) => ({ label, done: false, custom: false })) };
      save(); helpers.setStatus('Checklist reset to defaults.', 'ok'); compute();
    },
    printList: () => { if (typeof window !== 'undefined' && window.print) window.print(); },
  });
  root.addEventListener('change', (e) => {
    const box = e.target.closest?.('[data-check-idx]');
    if (box) {
      state.items[Number(box.dataset.checkIdx)].done = Boolean(box.checked);
      save();
      compute();
    }
  });
  wireLocation(root, cities, helpers, update);
  ctx.every(1000, tick);
  update();
}

/* ================= 178 Kosher Waiting-Time Timers ================= */

// Customs for waiting between meat and milk vary widely; these are the
// commonly cited options, labelled as customs — not a ruling.
export const WAITING_CUSTOMS = [
  { id: 'meat-milk-6', label: 'Meat → milk: 6 hours (most common Ashkenaz custom)', hours: 6 },
  { id: 'meat-milk-3', label: 'Meat → milk: 3 hours (some German / other customs)', hours: 3 },
  { id: 'meat-milk-1', label: 'Meat → milk: 1 hour (some Dutch / other customs)', hours: 1 },
  { id: 'meat-milk-5-5', label: 'Meat → milk: 5½ hours (some customs)', hours: 5.5 },
  { id: 'milk-meat-1', label: 'Milk → meat: 1 hour (some customs; many wait less / rinse + bread)', hours: 1 },
  { id: 'milk-meat-0-5', label: 'Milk → meat: 30 minutes (some customs)', hours: 0.5 },
  { id: 'custom', label: 'Custom wait…', hours: null },
];
export function waitingFinish(startMs, hours) {
  if (!Number.isFinite(startMs) || !Number.isFinite(hours) || hours < 0) throw new Error('Invalid start time or wait length.');
  return startMs + hours * 3600000;
}

function mountKosherTimers(root, helpers, uid, ctx) {
  const nowLocal = new Date();
  const timeValue = `${pad2(nowLocal.getHours())}:${pad2(nowLocal.getMinutes())}`;
  root.innerHTML = '<p class="muted small">Start a timer for the wait between meat and milk (or milk and meat) '
    + 'by your custom, and see exactly when you can eat the next thing. Run several timers at once, with '
    + 'an optional browser notification when one finishes.</p>'
    + selectIn(uid, 'custom', 'Custom / wait', WAITING_CUSTOMS.map((c) => [c.id, c.label]), 'meat-milk-6')
    + '<div class="jewish-grid-3">'
    + numIn(uid, 'customHours', 'Custom wait (hours)', 6, 'min="0" step="0.25"')
    + field(uid, 'startTime', 'Finished eating at',
      `<input id="${uid}-startTime" class="input" data-field="startTime" type="time" value="${timeValue}">`)
    + textIn(uid, 'label', 'Label (optional)', '', 'placeholder="e.g. after lunch"')
    + '</div>'
    + '<div class="jewish-checks">' + checkIn('notify', 'Notify me when a timer finishes (browser permission)', false) + '</div>'
    + btnRow(btn('startTimer', '▶ Start timer', true) + btn('startNow', 'Start from now') + btn('clearTimers', 'Clear finished'))
    + previewBox('Timers')
    + outputBox(uid, 'Timers (copy / download)', 8, 'kosher-timers.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">🥩🧀 Waiting customs vary by community and family (1, 3, 5½ or 6 hours after '
    + 'meat are all found; after milk, hard cheese and other cases have their own rules). This timer only '
    + 'counts time — follow your custom and ask a rav if unsure.</p>';

  let timers = loadJSON('vorhand-tools:kosher-timers', []);
  if (!Array.isArray(timers)) timers = [];
  const save = () => saveJSON('vorhand-tools:kosher-timers', timers);
  const fmtClock = (ms) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
    + ` ${new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}`;

  function render() {
    const now = Date.now();
    const sorted = [...timers].sort((a, b) => a.finish - b.finish);
    setPreview(root, sorted.length
      ? '<ul class="jewish-list">' + sorted.map((t) => {
        const remaining = t.finish - now;
        return `<li><strong>${esc(t.label)}</strong> — ${esc(t.customLabel)}<br>`
          + `<span class="muted small">Finished eating ${esc(fmtClock(t.start))} · can eat next from `
          + `<strong>${esc(fmtClock(t.finish))}</strong> · ${remaining > 0 ? `⏳ ${esc(formatCountdownMs(remaining))} to go` : '✅ done — enjoy!'}</span> `
          + `<button type="button" class="btn btn-ghost jewish-mini-btn" data-action="deleteTimer" data-id="${esc(t.id)}">Delete</button></li>`;
      }).join('') + '</ul>'
      : '<p class="muted">No timers yet — pick your custom and press Start timer.</p>');
    setOutput(root, sorted.length
      ? sorted.map((t) => `${t.label}: ${t.customLabel} — finished ${fmtClock(t.start)}, next from ${fmtClock(t.finish)}`).join('\n')
      : 'No timers running.');
  }
  function startTimer(fromNow) {
    const custom = WAITING_CUSTOMS.find((c) => c.id === val(root, 'custom')) || WAITING_CUSTOMS[0];
    const hours = custom.hours ?? Number(val(root, 'customHours'));
    if (!Number.isFinite(hours) || hours < 0 || hours > 48) throw new Error('Wait must be between 0 and 48 hours.');
    let start;
    if (fromNow) {
      start = Date.now();
    } else {
      const m = String(val(root, 'startTime') || '').match(/^(\d{2}):(\d{2})$/);
      if (!m) throw new Error('Enter the time you finished eating (HH:MM).');
      const d = new Date();
      d.setHours(Number(m[1]), Number(m[2]), 0, 0);
      start = d.getTime();
      if (start > Date.now() + 60000) start -= 86400000; // a future clock time means yesterday
    }
    const label = String(val(root, 'label') || '').trim() || custom.label.split(':')[0];
    const timer = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label, customLabel: custom.hours == null ? `Custom wait ${hours} hours` : custom.label,
      hours, start, finish: waitingFinish(start, hours), notified: false,
    };
    timers.push(timer);
    save();
    if (checked(root, 'notify') && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    helpers.setStatus(`Timer started — next from ${fmtClock(timer.finish)}.`, 'ok');
    render();
  }
  function tick() {
    let changed = false;
    for (const t of timers) {
      if (!t.notified && t.finish <= Date.now()) {
        t.notified = true;
        changed = true;
        helpers.setStatus(`✅ ${t.label}: waiting time finished (${fmtClock(t.finish)}).`, 'ok');
        if (checked(root, 'notify')) {
          if (helpers.alarm) {
            helpers.alarm({
              title: '✅ Kosher waiting time finished',
              body: `${t.label} — you can eat next now.`,
              style: 'gentle',
            });
          } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try { new Notification('Kosher waiting time finished', { body: `${t.label} — you can eat next now.` }); } catch { /* ignore */ }
          }
        }
      }
    }
    if (changed) save();
    render();
  }
  wireLive(root, helpers, render, {
    startTimer: () => startTimer(false),
    startNow: () => startTimer(true),
    deleteTimer: (b) => { timers = timers.filter((t) => t.id !== b.dataset.id); save(); render(); },
    clearTimers: () => { timers = timers.filter((t) => t.finish > Date.now()); save(); render(); },
  });
  ctx.every(1000, tick);
  render();
}

/* ================= 179 Hebrew Keyboard & Nikud Typer ================= */

export const HEBREW_KEYBOARD_ROWS = [
  ['ק', 'ר', 'א', 'ט', 'ו', 'ן', 'ם', 'פ'],
  ['ש', 'ד', 'ג', 'כ', 'ע', 'י', 'ח', 'ל', 'ך', 'ף'],
  ['ז', 'ס', 'ב', 'ה', 'נ', 'מ', 'צ', 'ת', 'ץ'],
];
export const NIKUD_KEYS = [
  ['\u05B7', 'Patach ַ'], ['\u05B8', 'Qamats ָ'], ['\u05B6', 'Segol ֶ'], ['\u05B5', 'Tzere ֵ'],
  ['\u05B4', 'Chiriq ִ'], ['\u05B9', 'Cholam ֹ'], ['\u05BB', 'Qubuts ֻ'], ['\u05B0', 'Sheva ְ'],
  ['\u05B2', 'Chataf patach ֲ'], ['\u05B1', 'Chataf segol ֱ'], ['\u05B3', 'Chataf qamats ֳ'],
  ['\u05BC', 'Dagesh ּ'], ['\u05C1', 'Shin dot ׁ'], ['\u05C2', 'Sin dot ׂ'],
  ['\u05C7', 'Qamats qatan ׇ'], ['\u05BD', 'Meteg ֽ'],
];
export const TEAMIM_KEYS = [
  ['\u0591', 'Etnahta ֑'], ['\u0592', 'Segol ֒'], ['\u0593', 'Shalshelet ֓'], ['\u0594', 'Zaqef qatan ֔'],
  ['\u0596', 'Tipeha ֖'], ['\u0597', 'Revii ֗'], ['\u0599', 'Pashta ֙'], ['\u05A3', 'Munah ֣'],
  ['\u05A5', 'Merkha ֥'], ['\u05AA', 'Yerach ben yomo ֪'], ['\u05AB', 'Ole ֫'], ['\u05AD', 'Dehi ֭'],
];

function mountHebrewKeyboard(root, helpers, uid, ctx) {
  const keyBtn = (ch, label) => `<button type="button" class="btn btn-ghost jewish-key" data-action="insert" data-char="${esc(ch)}" aria-label="${esc(label || ch)}">${esc(label || ch)}</button>`;
  root.innerHTML = '<p class="muted small">Type Hebrew without a Hebrew keyboard: tap letters (including final '
    + 'letters ך ם ן ף ץ), then add nikud (vowel points) and teamim (cantillation) to the letter before the cursor. '
    + 'The box is right-to-left; copy the result anywhere.</p>'
    + areaIn(uid, 'text', 'Hebrew text', 'שָׁלוֹם', 4, 'dir="rtl" lang="he" spellcheck="false" autocomplete="off"')
    + '<div class="jewish-keyboard" dir="rtl" lang="he" aria-label="Hebrew letters">'
    + HEBREW_KEYBOARD_ROWS.map((row) => `<div class="jewish-key-row">${row.map((ch) => keyBtn(ch)).join('')}</div>`).join('')
    + '<div class="jewish-key-row">'
    + keyBtn(' ', 'Space') + keyBtn('־', '־ maqaf') + keyBtn('׳', '׳ geresh') + keyBtn('״', '״ gershayim')
    + keyBtn('\n', '↵ new line')
    + '<button type="button" class="btn btn-ghost jewish-key" data-action="backspace">⌫ delete</button>'
    + '<button type="button" class="btn btn-ghost jewish-key" data-action="clearText">Clear</button>'
    + '</div></div>'
    + '<h3 class="jewish-subhead">Nikud (vowel points) — tap after a letter</h3>'
    + '<div class="jewish-keyboard" dir="rtl" lang="he">'
    + `<div class="jewish-key-row">${NIKUD_KEYS.map(([ch, label]) => keyBtn('א' + ch, label)).join('')}</div></div>`
    + '<h3 class="jewish-subhead">Teamim (cantillation)</h3>'
    + '<div class="jewish-keyboard" dir="rtl" lang="he">'
    + `<div class="jewish-key-row">${TEAMIM_KEYS.map(([ch, label]) => keyBtn('א' + ch, label)).join('')}</div></div>`
    + statsBox()
    + previewBox('Approximate transliteration (guide only)')
    + outputBox(uid, 'Hebrew text (copy / download)', 4, 'hebrew.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">Transliteration here is a rough, rule-based approximation to help you read '
    + 'back what you typed — it is not a sourced siddur transliteration, not for davening or halacha.</p>';

  const textarea = () => q(root, '[data-field="text"]');
  function insertAtCursor(text) {
    const el = textarea();
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.value = el.value.slice(0, start) + text + el.value.slice(end);
    const pos = start + text.length;
    try { el.setSelectionRange(pos, pos); el.focus(); } catch { /* shim */ }
    compute();
  }
  function compute() {
    const text = String(val(root, 'text') || '');
    const info = inspectNikudLocal(text);
    setStats(root, [
      ['Letters', String(info.letters)],
      ['Nikud marks', String(info.nikud)],
      ['Teamim', String(info.teamim)],
      ['Without nikud', stripNikudLocal(text).slice(0, 24) || '—'],
    ]);
    setPreview(root, `<p dir="ltr">${esc(transliterateHebrew(text).text || '—')}</p>`
      + `<p class="muted small">Without nikud/teamim: <span class="jewish-he" dir="rtl" lang="he">${esc(stripNikudLocal(text))}</span></p>`);
    setOutput(root, text);
  }
  wireLive(root, helpers, compute, {
    insert: (b) => {
      // Nikud/teamim keys are labelled with a dotted alef (א + mark);
      // insert only the mark so it lands on the previous letter.
      const ch = b.dataset.char || '';
      insertAtCursor(ch.length === 2 && ch[0] === 'א' && /[\u0591-\u05C7]/.test(ch[1]) ? ch[1] : ch);
    },
    backspace: () => {
      const el = textarea();
      if (!el) return;
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      if (start === end && start > 0) {
        el.value = el.value.slice(0, start - 1) + el.value.slice(end);
        try { el.setSelectionRange(start - 1, start - 1); el.focus(); } catch { /* shim */ }
      } else {
        el.value = el.value.slice(0, start) + el.value.slice(end);
      }
      compute();
    },
    clearText: () => { const el = textarea(); if (el) el.value = ''; compute(); },
  });
  compute();
}

function inspectNikudLocal(text) {
  let letters = 0; let nikud = 0; let teamim = 0;
  for (const ch of String(text ?? '')) {
    if (HEBREW_VALUES[ch] != null) letters += 1;
    else if (/[\u05B0-\u05BD\u05BF\u05C1\u05C2\u05C4-\u05C7]/.test(ch)) nikud += 1;
    else if (/[\u0591-\u05AF]/.test(ch)) teamim += 1;
  }
  return { letters, nikud, teamim };
}

/* ================= 180 Hebrew Transliteration Helper ================= */

// Rule-based, nikud-aware, deliberately approximate. Unvocalised Hebrew is
// ambiguous, so without nikud this can only give consonants + guessed
// vowels. Never present as a siddur/halacha transliteration.
export const TRANSLITERATION_TABLE = [
  ['א', 'Alef', "(silent / ')"], ['בּ', 'Bet (dagesh)', 'b'], ['ב', 'Vet', 'v'],
  ['ג', 'Gimel', 'g'], ['ד', 'Dalet', 'd'], ['ה', 'He', 'h (silent at word end)'],
  ['ו', 'Vav', 'v (o/u with cholam/shuruk)'], ['ז', 'Zayin', 'z'], ['ח', 'Chet', 'ch'],
  ['ט', 'Tet', 't'], ['י', 'Yod', 'y (i after chiriq)'], ['כּ', 'Kaf (dagesh)', 'k'],
  ['כ / ך', 'Khaf', 'kh'], ['ל', 'Lamed', 'l'], ['מ / ם', 'Mem', 'm'],
  ['נ / ן', 'Nun', 'n'], ['ס', 'Samekh', 's'], ['ע', 'Ayin', "' (often silent)"],
  ['פּ', 'Pe (dagesh)', 'p'], ['פ / ף', 'Fe', 'f'], ['צ / ץ', 'Tzadi', 'tz'],
  ['ק', 'Qof', 'k'], ['ר', 'Resh', 'r'], ['שׁ', 'Shin', 'sh'], ['שׂ', 'Sin', 's'],
  ['ת', 'Tav', 't'],
  ['ַ', 'Patach', 'a'], ['ָ', 'Qamats', 'a'], ['ֶ', 'Segol', 'e'], ['ֵ', 'Tzere', 'e'],
  ['ִ', 'Chiriq', 'i'], ['ֹ', 'Cholam', 'o'], ['ֻ', 'Qubuts', 'u'], ['ְ', 'Sheva', 'e / silent'],
];
const VOWEL_SOUNDS = {
  '\u05B7': 'a', '\u05B8': 'a', '\u05B6': 'e', '\u05B5': 'e', '\u05B4': 'i',
  '\u05B9': 'o', '\u05BA': 'o', '\u05BB': 'u', '\u05C7': 'o',
  '\u05B2': 'a', '\u05B1': 'e', '\u05B3': 'o',
};
export function transliterateHebrew(text) {
  const input = stripTeamimLocal(String(text ?? ''));
  const chars = [...input];
  let out = '';
  let lastVowel = '';
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (HEBREW_VALUES[ch] == null) {
      if (ch === '־') out += '-';
      else if (ch === '׳') out += "'";
      else if (ch === '״') out += '"';
      else if (!/[\u05B0-\u05C7]/.test(ch)) out += ch;
      if (/\s/.test(ch)) lastVowel = '';
      continue;
    }
    // Collect this letter's marks.
    const marks = [];
    while (i + 1 < chars.length && /[\u05B0-\u05BD\u05BF\u05C1\u05C2\u05C4-\u05C7]/.test(chars[i + 1])) {
      marks.push(chars[i + 1]);
      i += 1;
    }
    const hasDagesh = marks.includes('\u05BC');
    const vowelMark = marks.find((m) => VOWEL_SOUNDS[m] || m === '\u05B0');
    const vowel = vowelMark === '\u05B0' ? 'e' : (VOWEL_SOUNDS[vowelMark] || '');
    const nextIsLetter = i + 1 < chars.length && HEBREW_VALUES[chars[i + 1]] != null;
    let consonant;
    switch (ch) {
      case 'א': consonant = vowel ? '' : "'"; break;
      case 'ב': consonant = hasDagesh ? 'b' : 'v'; break;
      case 'ג': consonant = 'g'; break;
      case 'ד': consonant = 'd'; break;
      case 'ה': consonant = nextIsLetter || vowel ? 'h' : ''; break;
      case 'ו':
        if (marks.includes('\u05B9') || marks.includes('\u05BA')) consonant = ''; // cholam malei: vowel o
        else if (hasDagesh && !vowelMark) consonant = ''; // shuruk: u below
        else if (!vowelMark && (lastVowel === 'o' || lastVowel === 'u')) consonant = '';
        else consonant = 'v';
        break;
      case 'ז': consonant = 'z'; break;
      case 'ח': consonant = 'ch'; break;
      case 'ט': consonant = 't'; break;
      case 'י':
        consonant = (!vowelMark && lastVowel === 'i') ? '' : 'y';
        break;
      case 'כ': case 'ך': consonant = hasDagesh ? 'k' : 'kh'; break;
      case 'ל': consonant = 'l'; break;
      case 'מ': case 'ם': consonant = 'm'; break;
      case 'נ': case 'ן': consonant = 'n'; break;
      case 'ס': consonant = 's'; break;
      case 'ע': consonant = vowel ? '' : "'"; break;
      case 'פ': case 'ף': consonant = hasDagesh ? 'p' : 'f'; break;
      case 'צ': case 'ץ': consonant = 'tz'; break;
      case 'ק': consonant = 'k'; break;
      case 'ר': consonant = 'r'; break;
      case 'ש': consonant = marks.includes('\u05C2') ? 's' : 'sh'; break;
      case 'ת': consonant = 't'; break;
      default: consonant = '';
    }
    let v = vowel;
    if (ch === 'ו' && hasDagesh && !vowelMark) v = 'u'; // shuruk
    if (ch === 'ח' || ch === 'ע' || ch === 'ה') {
      // Furtive patach: vowel sounds before the final guttural (ruach).
      if (vowelMark === '\u05B7' && !nextIsLetter) { out += 'a' + consonant; lastVowel = 'a'; continue; }
    }
    if (vowelMark === '\u05B0' && !nextIsLetter) v = ''; // final sheva silent
    out += consonant + v;
    if (v) lastVowel = v;
  }
  return {
    text: out.replace(/\s+/g, ' ').trim(),
    approximate: true,
    hasNikud: /[\u05B0-\u05C7]/.test(input),
    note: 'Approximate, rule-based transliteration. Without nikud the vowels are largely guessed; '
      + 'with nikud it is closer but still not a sourced siddur transliteration. Not for davening/halacha.',
  };
}

function mountTransliteration(root, helpers, uid) {
  root.innerHTML = '<p class="muted small">Paste Hebrew (ideally with nikud) to get an approximate '
    + 'Latin-letter reading, plus a letter-and-vowel table. Handy for learning to read — not a substitute '
    + 'for a siddur with proper transliteration.</p>'
    + areaIn(uid, 'hebrew', 'Hebrew text', 'שָׁלוֹם עֲלֵיכֶם', 4, 'dir="rtl" lang="he" spellcheck="false"')
    + statsBox()
    + previewBox('Approximate transliteration')
    + outputBox(uid, 'Transliteration (copy / download)', 6, 'transliteration.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">⚠️ Approximate only: Hebrew without nikud does not show most vowels, and '
    + 'even with nikud, stress and silent letters need judgement. This is not a sourced siddur transliteration — '
    + 'do not use it for davening or halacha.</p>';
  function compute() {
    const input = String(val(root, 'hebrew') || '');
    const result = transliterateHebrew(input);
    setStats(root, [
      ['Nikud present', result.hasNikud ? 'yes' : 'no — vowels guessed'],
      ['Letters', String(hebrewLetterBreakdown(input).length)],
      ['Gematria', String(gematriaTotal(input) || '—')],
      ['Approx.', 'yes'],
    ]);
    setPreview(root, `<p class="jewish-omer-day" dir="ltr">${esc(result.text || '—')}</p>`
      + '<h3 class="jewish-subhead">Letter &amp; vowel table</h3>'
      + '<div class="jewish-table-wrap"><table class="jewish-table"><thead><tr><th scope="col">Hebrew</th>'
      + '<th scope="col">Name</th><th scope="col">Sound (approx.)</th></tr></thead><tbody>'
      + TRANSLITERATION_TABLE.map(([he, name, sound]) => `<tr><td class="jewish-he" dir="rtl" lang="he">${esc(he)}</td>`
        + `<td>${esc(name)}</td><td>${esc(sound)}</td></tr>`).join('')
      + '</tbody></table></div>');
    setOutput(root, result.text ? `${result.text}\n\n(${result.note})` : '');
  }
  wireLive(root, helpers, compute);
  compute();
}

/* ================= 181 Kiddush Levana & Molad Calculator ================= */

function mountKiddushLevana(root, helpers, uid, ctx, engine, engineErr) {
  const today = todayLocalParts();
  const hebToday = engine ? normYMD(tryCall(engine.gregorianToHebrew, today.y, today.m, today.d)) : null;
  root.innerHTML = '<p class="muted small">The molad (mean new moon) of any Hebrew month, and the Kiddush '
    + 'Levana window: earliest 3 days after the molad (some wait 7), latest half a lunation after it. '
    + 'Plus the next Birkat HaChamah (28-year cycle).</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + '<div class="jewish-grid-2">'
    + selectIn(uid, 'month', 'Hebrew month', [[String(hebToday?.m || 7), 'Loading…']], String(hebToday?.m || 7))
    + numIn(uid, 'year', 'Hebrew year', hebToday?.y || 5786, 'min="1"')
    + '</div>'
    + statsBox()
    + previewBox('Molad & Kiddush Levana window')
    + outputBox(uid, 'Result (copy / download)', 10, 'kiddush-levana.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">🌙 Molad times are the traditional announced form (Jerusalem time, hours and '
    + 'parts from 18:00). Kiddush Levana is said at night when the moon is visible; earliest/latest '
    + 'opinions and customs (e.g. waiting until Motzei Shabbat) vary — follow your minhag.</p>'
    + DISCLAIMER;

  const fmtInstant = (date) => (date instanceof Date
    ? date.toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }) + ' UTC (approx.)'
    : '—');
  function compute() {
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    // Refresh month options for the year (Adar II only in leap years).
    const year = Number(val(root, 'year')) || hebToday?.y || 5786;
    const sel = q(root, '[data-field="month"]');
    const leap = Boolean(tryCall(engine.isHebrewLeapYear, year));
    const current = Number(sel?.value) || hebToday?.m || 7;
    if (sel) {
      sel.innerHTML = Array.from({ length: leap ? 13 : 12 }, (_, i) => i + 1).map((m) =>
        `<option value="${m}"${m === current ? ' selected' : ''}>${esc(tryCall(engine.monthName, year, m) || m)}</option>`).join('');
      sel.value = String(clamp(current, 1, leap ? 13 : 12));
    }
    const month = Number(sel?.value) || 7;
    const kl = engine.kiddushLevana(year, month);
    const m = kl.molad;
    const birkat = engine.nextBirkatHaChamah(today);
    const civilTime = `${pad2(Math.floor(m.civilMinutes / 60))}:${pad2(Math.floor(m.civilMinutes % 60))}`;
    setStats(root, [
      ['Molad', m.announced],
      ['Month', `${m.monthName} ${year}`],
      ['Earliest (3 days)', fmtInstant(kl.earliest3Days)],
      ['Latest', fmtInstant(kl.latest)],
    ]);
    setPreview(root,
      `<p>🌑 <strong>Molad ${esc(m.monthName)} ${year}:</strong> ${esc(m.announced)} `
      + `(Jerusalem time, approx. ${esc(civilTime)} on ${esc(gregLabel(m.civilDate))}).</p>`
      + '<div class="jewish-table-wrap"><table class="jewish-table"><thead><tr><th scope="col">Kiddush Levana</th>'
      + '<th scope="col">When (approx.)</th><th scope="col">Hebrew date</th></tr></thead><tbody>'
      + `<tr><td>Earliest — 3 full days after molad</td><td>${esc(fmtInstant(kl.earliest3Days))}</td><td>${esc(hebLabel(engine, kl.earliestHebrew))}</td></tr>`
      + `<tr><td>Earliest — 7 days (stricter custom)</td><td>${esc(fmtInstant(kl.earliest7Days))}</td><td>—</td></tr>`
      + `<tr><td>Latest — half a lunation (14d 18h 22m)</td><td>${esc(fmtInstant(kl.latest))}</td><td>${esc(hebLabel(engine, kl.latestHebrew))}</td></tr>`
      + '</tbody></table></div>'
      + `<p class="muted small">${esc(kl.note)}</p>`
      + `<p>☀️ <strong>Birkat HaChamah:</strong> next on <strong>${esc(gregLabel(birkat.date))}</strong> `
      + `(${esc(hebLabel(engine, birkat.hebrew))}), once every 28 years. ${esc(birkat.note)}</p>`);
    setOutput(root, [
      `Molad ${m.monthName} ${year}: ${m.announced} (Jerusalem, approx. ${civilTime} ${gregLabel(m.civilDate)})`,
      `Kiddush Levana earliest (3 days): ${fmtInstant(kl.earliest3Days)}`,
      `Kiddush Levana earliest (7 days custom): ${fmtInstant(kl.earliest7Days)}`,
      `Kiddush Levana latest (14d 18h 22m): ${fmtInstant(kl.latest)}`,
      `Birkat HaChamah next: ${gregLabel(birkat.date)} (${hebLabel(engine, birkat.hebrew)})`,
      'Opinions/customs vary — follow your minhag.',
    ].join('\n'));
  }
  wireLive(root, helpers, compute);
  compute();
}

/* ================= 182 Learning Tracker (Daf Yomi & goals) ================= */

export const LEARNING_LS_KEY = 'vorhand-tools:learning-tracker';
export function learningStreak(dates, todayIso) {
  const set = new Set(dates || []);
  if (!set.size) return 0;
  const parse = (s) => { const p = parseIsoDate(s); return p ? Date.UTC(p.y, p.m - 1, p.d) : null; };
  let cursor = parse(todayIso);
  if (cursor == null) return 0;
  if (!set.has(todayIso)) cursor -= 86400000; // streak can include yesterday
  let streak = 0;
  while (true) {
    const d = new Date(cursor);
    const iso = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
    if (!set.has(iso)) break;
    streak += 1;
    cursor -= 86400000;
  }
  return streak;
}
export function validateLearningData(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Learning data must be a JSON object.');
  const learned = [...new Set((Array.isArray(raw.learned) ? raw.learned : [])
    .map(String).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)))].sort();
  const masechtot = [...new Set((Array.isArray(raw.masechtot) ? raw.masechtot : []).map(String))];
  const goals = (Array.isArray(raw.goals) ? raw.goals : []).map((g) => {
    const title = String(g?.title || '').trim();
    if (!title) throw new Error('Each goal needs a title.');
    return { title, target: Math.max(1, Number(g.target) || 1), done: Math.max(0, Number(g.done) || 0) };
  });
  return { learned, masechtot, goals };
}

function mountLearningTracker(root, helpers, uid, ctx, engine, engineErr) {
  const today = todayLocalParts();
  const todayIso = isoOf(today);
  root.innerHTML = '<p class="muted small">Track your Daf Yomi: today\'s daf, mark days learned, keep a streak, '
    + 'tick off masechtot as you finish them, and set your own learning goals. Everything is saved only in '
    + 'this browser, with JSON export/import for backup.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + statsBox()
    + btnRow(btn('markToday', '✅ Mark today\'s daf learned', true) + btn('unmarkToday', 'Unmark today'))
    + previewBox('Progress & masechtot')
    + '<h3 class="jewish-subhead">Custom learning goal</h3>'
    + '<div class="jewish-grid-3">'
    + textIn(uid, 'goalTitle', 'Goal', '', 'placeholder="e.g. Mishnah Berurah pages"')
    + numIn(uid, 'goalTarget', 'Target (units)', 100, 'min="1"')
    + numIn(uid, 'goalDone', 'Done so far', 0, 'min="0"')
    + '</div>'
    + btnRow(btn('addGoal', 'Add goal', true))
    + areaIn(uid, 'importJson', 'Export / import (JSON)', '', 5, 'spellcheck="false" placeholder="Export fills this box; paste JSON here and press Import."')
    + btnRow(btn('exportData', 'Export JSON') + btn('importData', 'Import JSON (replaces data)'))
    + outputBox(uid, 'Summary (copy / download)', 8, 'learning-tracker.txt')
    + copyDownloadRow();

  let data = validateLearningData(loadJSON(LEARNING_LS_KEY, { learned: [], masechtot: [], goals: [] }));
  const save = () => saveJSON(LEARNING_LS_KEY, data);
  const tractates = engine?.DAF_YOMI_TRACTATES || [];

  function compute() {
    const daf = engine ? tryCall(engine.dafYomi, today) : null;
    const streak = learningStreak(data.learned, todayIso);
    const learnedToday = data.learned.includes(todayIso);
    setStats(root, [
      ['Daf Yomi today', daf ? `${daf.tractate} ${daf.daf}` : '—'],
      ['Cycle', daf ? String(daf.cycle) : '—'],
      ['Days learned', String(data.learned.length)],
      ['Streak', `${streak} day${streak === 1 ? '' : 's'}`],
    ]);
    const masechetHtml = tractates.length
      ? '<h3 class="jewish-subhead">Masechtot checklist (Daf Yomi order)</h3><div class="jewish-checks">'
        + tractates.map(([name]) => `<label class="check"><input type="checkbox" data-masechet="${esc(name)}"`
          + `${data.masechtot.includes(name) ? ' checked' : ''}> ${esc(name)}</label>`).join('')
        + `</div><p class="muted small">${data.masechtot.length} of ${tractates.length} masechtot ticked.</p>`
      : '<p class="muted">Masechet list needs the calendar engine.</p>';
    const goalsHtml = data.goals.length
      ? '<h3 class="jewish-subhead">Your goals</h3><ul class="jewish-list">'
        + data.goals.map((g, i) => `<li><strong>${esc(g.title)}</strong> — ${g.done}/${g.target} `
          + `(${Math.min(100, Math.round((g.done / g.target) * 100))}%) `
          + `<button type="button" class="btn btn-ghost jewish-mini-btn" data-action="goalPlus" data-idx="${i}">+1</button>`
          + `<button type="button" class="btn btn-ghost jewish-mini-btn" data-action="goalDelete" data-idx="${i}">Delete</button></li>`).join('')
        + '</ul>'
      : '<p class="muted small">No custom goals yet — add one below.</p>';
    setPreview(root,
      `<p>📚 <strong>Today (${esc(gregLabel(today))}):</strong> ${daf ? `Daf Yomi is <strong>${esc(daf.tractate)} ${esc(daf.daf)}</strong> (cycle ${esc(daf.cycle)})` : 'engine unavailable'}`
      + ` — ${learnedToday ? '✅ learned, well done!' : 'not marked learned yet.'}</p>`
      + goalsHtml + masechetHtml);
    setOutput(root, [
      daf ? `Daf Yomi today: ${daf.tractate} ${daf.daf} (cycle ${daf.cycle})` : '',
      `Days learned: ${data.learned.length} · streak: ${streak} days`,
      `Masechtot finished: ${data.masechtot.length}/${tractates.length || 40}${data.masechtot.length ? ` (${data.masechtot.join(', ')})` : ''}`,
      ...data.goals.map((g) => `Goal: ${g.title} — ${g.done}/${g.target}`),
    ].filter(Boolean).join('\n'));
  }
  wireLive(root, helpers, compute, {
    markToday: () => {
      if (!data.learned.includes(todayIso)) data.learned.push(todayIso);
      data = validateLearningData(data); save();
      helpers.setStatus('Marked learned. Chazak!', 'ok'); compute();
    },
    unmarkToday: () => { data.learned = data.learned.filter((d) => d !== todayIso); save(); compute(); },
    addGoal: () => {
      const title = String(val(root, 'goalTitle') || '').trim();
      if (!title) throw new Error('Give the goal a title.');
      data.goals.push({ title, target: Math.max(1, Number(val(root, 'goalTarget')) || 1), done: Math.max(0, Number(val(root, 'goalDone')) || 0) });
      save(); q(root, '[data-field="goalTitle"]').value = '';
      helpers.setStatus(`Goal added: ${title}.`, 'ok'); compute();
    },
    goalPlus: (b) => { data.goals[Number(b.dataset.idx)].done += 1; save(); compute(); },
    goalDelete: (b) => { data.goals.splice(Number(b.dataset.idx), 1); save(); compute(); },
    exportData: () => {
      q(root, '[data-field="importJson"]').value = JSON.stringify(data, null, 2);
      helpers.setStatus('Exported JSON into the box — copy it somewhere safe.', 'ok');
    },
    importData: () => {
      data = validateLearningData(JSON.parse(String(val(root, 'importJson') || '')));
      save(); helpers.setStatus('Learning data imported.', 'ok'); compute();
    },
  });
  root.addEventListener('change', (e) => {
    const box = e.target.closest?.('[data-masechet]');
    if (box) {
      const name = box.dataset.masechet;
      data.masechtot = box.checked
        ? [...new Set([...data.masechtot, name])]
        : data.masechtot.filter((m) => m !== name);
      save(); compute();
    }
  });
  compute();
}

/* ================= 183 Mezuzah & Tefillin Checking Tracker ================= */

export const CHECKING_LS_KEY = 'vorhand-tools:mezuzah-tefillin-checks';
export function addMonthsIso(iso, months) {
  const p = parseIsoDate(iso);
  if (!p) return null;
  const d = new Date(Date.UTC(p.y, p.m - 1 + months, p.d));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}
// Reminder logic only: mezuzot are traditionally checked twice in seven
// years (so roughly every 3½ years); tefillin checking customs vary.
export function checkingStatus(item, todayIso) {
  const last = item?.lastChecked && /^\d{4}-\d{2}-\d{2}$/.test(item.lastChecked) ? item.lastChecked : null;
  if (!last) return { due: true, nextDue: null, label: 'No check recorded — consider arranging a check' };
  const nextDue = addMonthsIso(last, 42);
  const due = nextDue <= todayIso;
  return {
    due, nextDue,
    label: due ? `Due (last checked ${last}; twice-in-7-years reminder date ${nextDue})`
      : `Next reminder ${nextDue} (last checked ${last})`,
  };
}
export function validateCheckingItem(raw) {
  const name = String(raw?.name || '').trim();
  if (!name) throw new Error('Give the item a name (e.g. "Front door mezuzah").');
  const type = ['mezuzah', 'tefillin', 'other'].includes(raw?.type) ? raw.type : 'mezuzah';
  const lastChecked = raw?.lastChecked && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastChecked) ? raw.lastChecked : '';
  return { name, type, lastChecked, sofer: String(raw?.sofer || '').trim(), notes: String(raw?.notes || '').trim() };
}

function mountCheckingTracker(root, helpers, uid) {
  const todayIso = isoOf(todayLocalParts());
  root.innerHTML = '<p class="muted small">Keep a list of your mezuzot and tefillin, when each was last checked '
    + 'by a sofer, and get a reminder based on the twice-in-seven-years checking custom for mezuzot. '
    + 'Saved only in this browser.</p>'
    + previewBox('Your items')
    + '<h3 class="jewish-subhead">Add an item</h3>'
    + '<div class="jewish-grid-3">'
    + textIn(uid, 'itemName', 'Item / location', '', 'placeholder="e.g. Front door mezuzah"')
    + selectIn(uid, 'itemType', 'Type', [['mezuzah', 'Mezuzah'], ['tefillin', 'Tefillin'], ['other', 'Other (sefer Torah, megillah…)']], 'mezuzah')
    + dateIn(uid, 'itemChecked', 'Last checked (optional)', '')
    + '</div>'
    + '<div class="jewish-grid-2">'
    + textIn(uid, 'itemSofer', 'Sofer / checker (optional)', '', 'placeholder="Name / shop"')
    + textIn(uid, 'itemNotes', 'Notes (optional)', '', 'placeholder="e.g. klaf replaced 2024"')
    + '</div>'
    + btnRow(btn('addItem', 'Add item', true) + btn('exportItems', 'Export JSON'))
    + areaIn(uid, 'importJson', 'Export / import (JSON)', '', 4, 'spellcheck="false" placeholder="Export fills this box; paste JSON here and press Import."')
    + btnRow(btn('importItems', 'Import JSON (replaces list)'))
    + outputBox(uid, 'Summary (copy / download)', 8, 'mezuzah-tefillin-checks.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">📜 Reminder only, not a halachic ruling: mezuzot are traditionally checked '
    + 'twice in seven years; tefillin that are in regular use and known kosher are treated differently by '
    + 'many authorities. Ask a qualified sofer / your rav what applies to you.</p>';

  let items = loadJSON(CHECKING_LS_KEY, []);
  if (!Array.isArray(items)) items = [];
  items = items.map((i) => { try { return validateCheckingItem(i); } catch { return null; } }).filter(Boolean);
  const save = () => saveJSON(CHECKING_LS_KEY, items);

  function compute() {
    setPreview(root, items.length
      ? '<ul class="jewish-list">' + items.map((item, i) => {
        const status = checkingStatus(item, todayIso);
        return `<li>${status.due ? '⚠️' : '✅'} <strong>${esc(item.name)}</strong> (${esc(item.type)})`
          + `${item.sofer ? ` — sofer: ${esc(item.sofer)}` : ''}${item.notes ? ` — ${esc(item.notes)}` : ''}<br>`
          + `<span class="muted small">${esc(status.label)}</span> `
          + `<button type="button" class="btn btn-ghost jewish-mini-btn" data-action="markChecked" data-idx="${i}">Checked today</button>`
          + `<button type="button" class="btn btn-ghost jewish-mini-btn" data-action="deleteItem" data-idx="${i}">Delete</button></li>`;
      }).join('') + '</ul>'
      : '<p class="muted">No items yet — add your front-door mezuzah below.</p>');
    setOutput(root, items.length
      ? items.map((item) => `${item.name} (${item.type}): ${checkingStatus(item, todayIso).label}`).join('\n')
      : 'No items tracked yet.');
  }
  wireLive(root, helpers, compute, {
    addItem: () => {
      const item = validateCheckingItem({
        name: val(root, 'itemName'), type: val(root, 'itemType'),
        lastChecked: val(root, 'itemChecked'), sofer: val(root, 'itemSofer'), notes: val(root, 'itemNotes'),
      });
      items.push(item); save();
      q(root, '[data-field="itemName"]').value = '';
      helpers.setStatus(`Added "${item.name}".`, 'ok'); compute();
    },
    markChecked: (b) => { items[Number(b.dataset.idx)].lastChecked = todayIso; save(); compute(); },
    deleteItem: (b) => { items.splice(Number(b.dataset.idx), 1); save(); compute(); },
    exportItems: () => {
      q(root, '[data-field="importJson"]').value = JSON.stringify(items, null, 2);
      helpers.setStatus('Exported JSON into the box.', 'ok');
    },
    importItems: () => {
      const parsed = JSON.parse(String(val(root, 'importJson') || ''));
      if (!Array.isArray(parsed)) throw new Error('Import JSON must be an array of items.');
      items = parsed.map(validateCheckingItem);
      save(); helpers.setStatus(`Imported ${items.length} item(s).`, 'ok'); compute();
    },
  });
  compute();
}

/* ================= 184 Challah Hafrasha Helper ================= */

// Flour-weight thresholds are opinion-dependent; ranges below are the
// commonly cited ones, labelled as such. Not a ruling.
export function challahAssessment(flourGrams) {
  const g = Number(flourGrams);
  if (!Number.isFinite(g) || g <= 0) throw new Error('Enter a flour weight greater than zero.');
  let status;
  let guidance;
  if (g < 1000) {
    status = 'below';
    guidance = 'Below the commonly cited thresholds — most authorities would not require hafrasha at this amount.';
  } else if (g < 1200) {
    status = 'borderline';
    guidance = 'Borderline zone: some opinions require hafrasha (without a bracha) from around 1.0–1.2 kg of flour; others start higher.';
  } else if (g < 1666) {
    status = 'without-bracha';
    guidance = 'In the range where many authorities require hafrasha without a bracha (commonly cited from ~1.2 kg; with-bracha threshold higher).';
  } else if (g < 2250) {
    status = 'with-bracha-most';
    guidance = 'At/above ~1.666 kg many authorities require hafrasha with a bracha; the Chazon Ish threshold is higher (~2.25 kg), so some separate without a bracha until then.';
  } else {
    status = 'with-bracha';
    guidance = 'Above even the higher (Chazon Ish, ~2.25 kg) threshold — hafrasha with a bracha according to the commonly cited opinions.';
  }
  return {
    grams: g, kg: g / 1000, status, guidance,
    cupsApprox: g / 120, // 1 cup plain flour ≈ 120 g, varies by flour/scooping
    lb: g / 453.592, oz: g / 28.3495,
    thresholds: [
      { label: '~1.0–1.2 kg', meaning: 'Lower opinions: hafrasha begins (without bracha)' },
      { label: '~1.666 kg', meaning: 'Many authorities: hafrasha with bracha from here' },
      { label: '~2.25 kg', meaning: 'Chazon Ish: with-bracha threshold' },
    ],
  };
}

function mountChallah(root, helpers, uid, ctx) {
  root.innerHTML = '<p class="muted small">Enter how much flour is in your dough to see whether hafrashat '
    + 'challah (separating challah) applies, with the commonly cited opinion thresholds labelled, plus '
    + 'flour measure conversions.</p>'
    + '<div class="jewish-grid-3">'
    + numIn(uid, 'amount', 'Flour amount', 1666, 'min="0" step="any"')
    + selectIn(uid, 'unit', 'Unit', [['g', 'grams'], ['kg', 'kilograms'], ['cups', 'cups (approx. 120 g each)'], ['lb', 'pounds'], ['oz', 'ounces']], 'g')
    + numIn(uid, 'hydration', 'Dough hydration % (optional, for dough weight)', 60, 'min="0" max="120"')
    + '</div>'
    + statsBox()
    + previewBox('Assessment (opinions labelled)')
    + outputBox(uid, 'Result (copy / download)', 10, 'challah-hafrasha.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">🍞 Thresholds vary by authority and by how the flour is measured (weight vs '
    + 'volume, flour type). The full hafrashat challah bracha in Hebrew, by nusach, is in the '
    + '<a href="https://www.vorhand.co.uk/jewish">Jewish hub Brachot Finder / Challah Hafrasha</a> and the Siddur Reader above. '
    + 'When in doubt, ask a rav.</p>'
    + DISCLAIMER;

  function compute() {
    const amount = Number(val(root, 'amount'));
    const unit = String(val(root, 'unit') || 'g');
    const factor = { g: 1, kg: 1000, cups: 120, lb: 453.592, oz: 28.3495 }[unit] || 1;
    const grams = amount * factor;
    const a = challahAssessment(grams);
    const hydration = clamp(Number(val(root, 'hydration')) || 0, 0, 120);
    const doughGrams = grams * (1 + hydration / 100);
    setStats(root, [
      ['Flour', `${Math.round(a.grams)} g (${a.kg.toFixed(3)} kg)`],
      ['Cups (approx.)', a.cupsApprox.toFixed(1)],
      ['Pounds', `${a.lb.toFixed(2)} lb`],
      ['Dough at ' + hydration + '% hydration', `${Math.round(doughGrams)} g`],
    ]);
    setPreview(root,
      `<p>🍞 <strong>${esc(Math.round(a.grams))} g flour:</strong> ${esc(a.guidance)}</p>`
      + '<div class="jewish-table-wrap"><table class="jewish-table"><thead><tr><th scope="col">Flour threshold (opinions)</th>'
      + '<th scope="col">Meaning</th></tr></thead><tbody>'
      + a.thresholds.map((t) => `<tr><td>${esc(t.label)}</td><td>${esc(t.meaning)}</td></tr>`).join('')
      + '</tbody></table></div>'
      + '<p class="muted small">Conversions: 1 cup plain flour ≈ 120 g (scooping/flour type changes this a lot — '
      + 'weighing is far more reliable); 1 kg = 2.205 lb; dough weight above assumes the hydration you entered '
      + 'and ignores salt/yeast/eggs/oil. The shiur is measured by flour, not total dough.</p>');
    setOutput(root, [
      `Flour: ${Math.round(a.grams)} g (${a.kg.toFixed(3)} kg, ~${a.cupsApprox.toFixed(1)} cups, ${a.lb.toFixed(2)} lb)`,
      a.guidance,
      ...a.thresholds.map((t) => `${t.label}: ${t.meaning}`),
      'Opinions vary — ask a rav if unsure. Full bracha in Hebrew by nusach: Jewish hub Brachot Finder / Siddur Reader.',
    ].join('\n'));
  }
  wireLive(root, helpers, compute);
  compute();
}

/* ================= 185 Hebrew Date & Name Spelling Helper ================= */

export const HEBREW_MONTH_NAMES_HE = {
  1: 'ניסן', 2: 'אייר', 3: 'סיון', 4: 'תמוז', 5: 'אב', 6: 'אלול',
  7: 'תשרי', 8: 'חשון', 9: 'כסלו', 10: 'טבת', 11: 'שבט', 12: 'אדר', 13: 'אדר ב׳',
};
const HEBREW_ONES = ['', 'אחד', 'שניים', 'שלושה', 'ארבעה', 'חמישה', 'שישה', 'שבעה', 'שמונה', 'תשעה'];
const HEBREW_TEENS = ['עשרה', 'אחד עשר', 'שנים עשר', 'שלושה עשר', 'ארבעה עשר', 'חמישה עשר', 'שישה עשר', 'שבעה עשר', 'שמונה עשר', 'תשעה עשר'];
const HEBREW_TENS = ['', '', 'עשרים', 'שלושים', 'ארבעים', 'חמישים', 'שישים', 'שבעים', 'שמונים', 'תשעים'];
const HEBREW_HUNDREDS = ['', 'מאה', 'מאתיים', 'שלוש מאות', 'ארבע מאות', 'חמש מאות', 'שש מאות', 'שבע מאות', 'שמונה מאות', 'תשע מאות'];
export function hebrewNumberWords(n) {
  const num = Number(n);
  if (!Number.isInteger(num) || num < 0 || num > 9999) throw new Error('Number must be a whole number 0–9999.');
  if (num === 0) return 'אפס';
  const under100 = (x) => {
    if (x < 10) return HEBREW_ONES[x];
    if (x < 20) return HEBREW_TEENS[x - 10];
    const t = Math.floor(x / 10); const u = x % 10;
    return u === 0 ? HEBREW_TENS[t] : `${HEBREW_TENS[t]} ו${HEBREW_ONES[u]}`;
  };
  const under1000 = (x) => {
    const h = Math.floor(x / 100); const rest = x % 100;
    if (!h) return under100(rest);
    return rest === 0 ? HEBREW_HUNDREDS[h] : `${HEBREW_HUNDREDS[h]} ${under100(rest)}`;
  };
  const thousands = Math.floor(num / 1000);
  const rest = num % 1000;
  if (!thousands) return under1000(rest);
  const thousandsWord = thousands === 1 ? 'אלף' : thousands === 2 ? 'אלפיים' : `${HEBREW_ONES[thousands]} אלפים`;
  return rest === 0 ? thousandsWord : `${thousandsWord} ${under1000(rest)}`;
}
const HEBREW_ORDINALS = ['', 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני', 'תשיעי', 'עשירי',
  'אחד עשר', 'שנים עשר', 'שלושה עשר', 'ארבעה עשר', 'חמישה עשר', 'שישה עשר', 'שבעה עשר', 'שמונה עשר', 'תשעה עשר',
  'עשרים', 'עשרים ואחד', 'עשרים ושניים', 'עשרים ושלושה', 'עשרים וארבעה', 'עשרים וחמישה', 'עשרים ושישה',
  'עשרים ושבעה', 'עשרים ושמונה', 'עשרים ותשעה', 'שלושים'];
export function hebrewDateWords(h, monthNameHe) {
  const { year, month, day } = h || {};
  if (![year, month, day].every(Number.isInteger) || day < 1 || day > 30) throw new Error('Invalid Hebrew date for spelling.');
  const monthHe = monthNameHe || HEBREW_MONTH_NAMES_HE[month] || '';
  return {
    cardinal: `${hebrewNumberWords(day)} ${monthHe} ${hebrewNumberWords(year)}`,
    ordinal: `יום ${HEBREW_ORDINALS[day]} לחודש ${monthHe}`,
    documentLine: `יום ${HEBREW_ORDINALS[day]} לחודש ${monthHe} שנת ${hebrewNumberWords(year)}`,
  };
}

function mountHebrewSpelling(root, helpers, uid, ctx, engine, engineErr) {
  const today = todayLocalParts();
  const hebToday = engine ? normYMD(tryCall(engine.gregorianToHebrew, today.y, today.m, today.d)) : null;
  root.innerHTML = '<p class="muted small">Spell any Hebrew date in Hebrew words and numerals (for documents, '
    + 'ketubot, invitations and plaques), and check a Hebrew name\'s gematria with a letter breakdown.</p>'
    + (engineErr ? engineErrorHtml(engineErr) : '')
    + dateIn(uid, 'gregDate', 'Gregorian date (fills the Hebrew date)', isoOf(today))
    + hebrewDateFieldsHtml(uid, 'heb', 'Hebrew date to spell', hebToday)
    + textIn(uid, 'name', 'Hebrew name (for gematria)', 'משה', 'dir="rtl" lang="he" spellcheck="false"')
    + statsBox()
    + previewBox('Spelling & name breakdown')
    + outputBox(uid, 'Result (copy / download)', 10, 'hebrew-spelling.txt')
    + copyDownloadRow()
    + '<p class="jewish-note">For a ketubah or other halachic document, the exact wording and spelling of '
    + 'names/dates must be checked by the mesader kiddushin / a rav — this helper only spells the date and '
    + 'adds up the name.</p>'
    + DISCLAIMER;

  let lastGreg = '';
  function compute() {
    if (!engine) { setPreview(root, '<p class="muted">Engine unavailable — see the note above.</p>'); return; }
    refreshHebrewMonthOptions(root, engine, 'heb');
    const gregValue = String(val(root, 'gregDate') || '');
    if (gregValue && gregValue !== lastGreg) {
      lastGreg = gregValue;
      const parts = parseIsoDate(gregValue);
      if (parts) {
        const h = normYMD(engine.gregorianToHebrew(parts.y, parts.m, parts.d));
        q(root, '[data-field="hebDay"]').value = String(h.d);
        q(root, '[data-field="hebYear"]').value = String(h.y);
        refreshHebrewMonthOptions(root, engine, 'heb');
        q(root, '[data-field="hebMonth"]').value = String(h.m);
      }
    }
    const h = readHebrewFields(root, 'heb');
    const greg = normYMD(engine.hebrewToGregorian(h.year, h.month, h.day)); // throws if impossible
    const leap = Boolean(tryCall(engine.isHebrewLeapYear, h.year));
    const monthHe = h.month === 12 && leap ? 'אדר א׳' : HEBREW_MONTH_NAMES_HE[h.month];
    const words = hebrewDateWords(h, monthHe);
    const numeral = tryCall(engine.hebrewDateString, h, { hebrew: true }) || '';
    const name = String(val(root, 'name') || '');
    const rows = hebrewLetterBreakdown(name);
    const total = gematriaTotal(name);
    setStats(root, [
      ['Hebrew date', hebLabel(engine, h)],
      ['Gregorian', gregLabel(greg)],
      ['Numerals', numeral || '—'],
      ['Name gematria', rows.length ? String(total) : '—'],
    ]);
    setPreview(root,
      `<p class="jewish-prayer-he" dir="rtl" lang="he">${esc(words.documentLine)}</p>`
      + `<p>Cardinal: <span class="jewish-he" dir="rtl" lang="he">${esc(words.cardinal)}</span><br>`
      + `Ordinal: <span class="jewish-he" dir="rtl" lang="he">${esc(words.ordinal)}</span><br>`
      + `Numerals: <span class="jewish-he" dir="rtl" lang="he">${esc(numeral)}</span> (${esc(hebLabel(engine, h))} = ${esc(gregLabel(greg))})</p>`
      + (rows.length
        ? `<h3 class="jewish-subhead">Name: <span class="jewish-he" dir="rtl" lang="he">${esc(stripNikudLocal(name))}</span> = ${total}</h3>`
          + '<div class="jewish-table-wrap"><table class="jewish-table"><thead><tr><th scope="col">Letter</th>'
          + '<th scope="col">Name</th><th scope="col">Value</th></tr></thead><tbody>'
          + rows.map((r) => `<tr><td class="jewish-he" dir="rtl" lang="he">${esc(r.char)}</td><td>${esc(r.name)}</td><td>${r.value}</td></tr>`).join('')
          + '</tbody></table></div>'
          + `<p class="muted small">Atbash: <span class="jewish-he" dir="rtl" lang="he">${esc(atbash(name))}</span>`
          + ` · Albam: <span class="jewish-he" dir="rtl" lang="he">${esc(albam(name))}</span></p>`
        : '<p class="muted">Type a Hebrew name to see its gematria breakdown.</p>'));
    setOutput(root, [
      words.documentLine,
      `Cardinal: ${words.cardinal}`,
      `Numerals: ${numeral} (${hebLabel(engine, h)} = ${gregLabel(greg)})`,
      rows.length ? `Name ${stripNikudLocal(name)} = ${total} (${rows.map((r) => `${r.char} ${r.value}`).join(' + ')})` : '',
    ].filter(Boolean).join('\n'));
  }
  wireLive(root, helpers, compute);
  compute();
}

/* ================= mount dispatch (same shape as other categories) ================= */

const MOUNTERS = {
  'siddur-daily-prayers-reader': (root, h, uid, ctx) => mountSiddur(root, h, uid, ctx),
  'jewish-zmanim-calculator': mountZmanim,
  'minyan-times-helper': mountMinyan,
  'shabbat-yom-tov-candle-havdalah': mountShabbat,
  'hebrew-gregorian-date-converter': mountConverter,
  'sefirat-haomer-counter': mountOmer,
  'gematria-hebrew-inspector': mountGematria,
  'jewish-fasts-holidays-countdown': mountCountdown,
  'yahrzeit-calculator': mountYahrzeit,
  'bar-bat-mitzvah-date-calculator': mountBarBatMitzvah,
  'hebrew-birthday-age-finder': mountHebrewBirthday,
  'shabbat-mode-pre-shabbat-checklist': mountShabbatChecklist,
  'kosher-waiting-time-timers': (root, h, uid, ctx) => mountKosherTimers(root, h, uid, ctx),
  'hebrew-keyboard-nikud-typer': (root, h, uid, ctx) => mountHebrewKeyboard(root, h, uid, ctx),
  'hebrew-transliteration-helper': (root, h, uid) => mountTransliteration(root, h, uid),
  'kiddush-levana-molad-calculator': mountKiddushLevana,
  'jewish-learning-tracker': mountLearningTracker,
  'mezuzah-tefillin-checking-tracker': (root, h, uid) => mountCheckingTracker(root, h, uid),
  'challah-hafrasha-helper': (root, h, uid, ctx) => mountChallah(root, h, uid, ctx),
  'hebrew-date-name-spelling-helper': mountHebrewSpelling,
};

export function mountCatL(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-l-${mountSeq}`;
  const ctx = makeCtx();
  root.dataset.toolId = id;
  root.innerHTML = '<p class="loading-note" role="status">Loading…</p>';
  (async () => {
    let engine = null; let engineErr = null;
    try { engine = await loadEngine(); } catch (err) { engineErr = err; }
    if (ctx.cancelled) return;
    try {
      mounter(root, h, uid, ctx, engine, engineErr);
      h.setStatus(engine
        ? 'Ready — calculated locally on this device. Times are a guide; follow your rav/local calendar.'
        : 'Ready with limits — the calendar engine failed to load (see note in the tool).',
      engine ? 'ok' : 'error');
    } catch (err) {
      root.innerHTML = `<p class="error">This tool failed to start (${esc(err?.message || 'unknown error')}).</p>`;
      h.setStatus('Tool failed to start.', 'error');
    }
  })();
  return () => { ctx.cleanup(); root.innerHTML = ''; };
}
