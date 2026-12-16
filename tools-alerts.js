// LAZER TOOLS v1.73.0 — local notifications, alarms, permissions,
// wake lock and progress. Everything here is on-device: there is no
// push server, no account and no tracking. Notifications are only
// ever requested from a user tap, never on page load.
//
// Honest limit (also stated in the UI): a web app can only ring or
// notify while it is open or recently backgrounded, as the operating
// system allows. A fully closed PWA cannot guarantee an alarm like a
// native alarm clock — that would need a server push service, which
// this site deliberately does not use.

/* ---------- pure helpers (unit-tested) ---------- */

export function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

export function formatElapsed(ms) {
  const total = Math.max(0, Math.round(Number(ms) || 0));
  const seconds = Math.floor(total / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${String(seconds % 60).padStart(2, '0')}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${String(minutes % 60).padStart(2, '0')}m`;
}

// Estimated milliseconds remaining, or null when it cannot be known yet
// (no progress yet, or already finished).
export function etaMs(fraction, elapsedMs) {
  const frac = clamp01(fraction);
  if (frac <= 0 || frac >= 1 || !(elapsedMs > 0)) return null;
  return Math.round((elapsedMs / frac) * (1 - frac));
}

export function progressLabel({ label = 'Working', fraction = null, elapsedMs = 0, detail = '' } = {}) {
  const parts = [label];
  if (fraction == null) {
    parts.push('working…');
  } else {
    parts.push(`${Math.round(clamp01(fraction) * 100)}%`);
  }
  if (detail) parts.push(detail);
  parts.push(`${formatElapsed(elapsedMs)} elapsed`);
  const eta = fraction == null ? null : etaMs(fraction, elapsedMs);
  if (eta != null) parts.push(`about ${formatElapsed(eta)} left`);
  return parts.join(' · ');
}

export function timerRemainingMs(endAt, now = Date.now()) {
  if (!endAt) return 0;
  return Math.max(0, endAt - now);
}

export function snoozeEndAt(minutes = 1, now = Date.now()) {
  const mins = Number(minutes) > 0 ? Number(minutes) : 1;
  return now + mins * 60000;
}

// Long jobs are worth a "done" notification; quick ones would spam.
export function shouldNotifyCompletion(startedAt, now = Date.now(), thresholdMs = 10000) {
  return now - startedAt >= thresholdMs;
}

export const ALARM_STYLES = {
  classic: { label: 'Classic bell', notes: [880, 880, 880, 1174.66], noteMs: 260, gapMs: 140 },
  chime: { label: 'Soft chime', notes: [659.25, 783.99, 1046.5], noteMs: 420, gapMs: 180 },
  urgent: { label: 'Urgent beeps', notes: [1318.5, 1318.5, 1318.5, 1318.5, 1318.5], noteMs: 150, gapMs: 90 },
  gentle: { label: 'Gentle rise', notes: [523.25, 659.25, 783.99, 1046.5], noteMs: 380, gapMs: 160 },
};

export function alarmToneSchedule(style = 'classic') {
  const spec = ALARM_STYLES[style] || ALARM_STYLES.classic;
  let at = 0;
  const tones = spec.notes.map((freq) => {
    const tone = { freq, startMs: at, durationMs: spec.noteMs };
    at += spec.noteMs + spec.gapMs;
    return tone;
  });
  return { style: ALARM_STYLES[style] ? style : 'classic', tones, cycleMs: at + 500 };
}

export function notificationPayload({ title, body = '', url = './', tag = 'lazer-tools', snooze = false } = {}) {
  const safeUrl = typeof url === 'string' && url.startsWith('/') ? url : './';
  const actions = [{ action: 'open', title: 'Open' }];
  if (snooze) actions.push({ action: 'snooze', title: 'Snooze 1 min' });
  actions.push({ action: 'dismiss', title: 'Dismiss' });
  return {
    title: String(title || 'LAZER Tools'),
    options: {
      body: String(body || ''),
      icon: './favicon.svg',
      badge: './favicon.svg',
      tag: String(tag || 'lazer-tools'),
      renotify: true,
      requireInteraction: Boolean(snooze),
      vibrate: [200, 100, 200],
      actions,
      data: { url: safeUrl, snooze: Boolean(snooze) },
    },
  };
}

export function permissionLabel(state) {
  switch (state) {
    case 'granted': return '✓ Allowed';
    case 'denied': return '✗ Blocked in browser settings';
    case 'default': return 'Not asked yet';
    case 'unsupported': return 'Not supported in this browser';
    case 'prompt': return 'Will ask when a tool needs it';
    default: return String(state || 'Unknown');
  }
}

/* ---------- active work + beforeunload guard ---------- */

const activeWork = new Map();
let workSeq = 0;
let unloadGuardInstalled = false;

function installUnloadGuard() {
  if (unloadGuardInstalled || typeof window === 'undefined') return;
  unloadGuardInstalled = true;
  window.addEventListener('beforeunload', (event) => {
    if (activeWork.size > 0) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
}

// Register a running timer/job. Returns a done() function. While any
// work is active the browser warns before the tab is closed.
export function beginWork(label) {
  installUnloadGuard();
  workSeq += 1;
  const id = workSeq;
  activeWork.set(id, { label: String(label || 'Working'), startedAt: Date.now() });
  let finished = false;
  return () => {
    if (finished) return;
    finished = true;
    activeWork.delete(id);
  };
}
export function activeWorkLabels() {
  return [...activeWork.values()].map((w) => w.label);
}

/* ---------- notifications (local only, tap-to-request) ---------- */

export function notificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

// ONLY call this from a user tap. Never on page load.
export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission || 'default';
  }
}

export async function notifyLocal({ title, body = '', url = './', tag, snooze = false } = {}) {
  if (notificationPermission() !== 'granted') return false;
  const payload = notificationPayload({ title, body, url, tag, snooze });
  try {
    const registration = navigator.serviceWorker
      ? await navigator.serviceWorker.getRegistration('/')
      : null;
    if (registration && registration.showNotification) {
      await registration.showNotification(payload.title, payload.options);
      return true;
    }
  } catch { /* fall through to the constructor */ }
  try {
    const note = new Notification(payload.title, payload.options);
    note.onclick = () => {
      try { window.focus(); } catch { /* ignore */ }
      if (payload.options.data.url) window.location.hash = payload.options.data.url.split('#')[1] || '';
      note.close();
    };
    return true;
  } catch {
    return false;
  }
}

// Notify about a finished long job, but only if it actually took a
// while or the tab is in the background (no spam for instant jobs).
export function notifyJobDone({ title, body = '', url = './', startedAt, tag } = {}) {
  const backgrounded = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  if (!backgrounded && startedAt && !shouldNotifyCompletion(startedAt)) return Promise.resolve(false);
  return notifyLocal({ title, body, url, tag: tag || 'lazer-job-done' });
}

/* ---------- scheduled local alerts (app must stay open) ---------- */

// setTimeout is capped around 24.8 days and throttled in background
// tabs, so long waits are chunked and re-checked against the clock.
export function scheduleAlert({ at, title, body = '', url = './', tag, onFire } = {}) {
  const endWork = beginWork(title || 'Scheduled alert');
  let timer = null;
  let cancelled = false;
  const arm = () => {
    if (cancelled) return;
    const wait = at - Date.now();
    if (wait <= 0) {
      endWork();
      notifyLocal({ title, body, url, tag: tag || 'lazer-scheduled', snooze: true });
      if (typeof onFire === 'function') onFire();
      return;
    }
    timer = setTimeout(arm, Math.min(wait, 60000));
  };
  arm();
  return () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
    endWork();
  };
}

/* ---------- wake lock (keep screen on while a timer runs) ---------- */

let wakeLockSentinel = null;
let wakeLockUsers = 0;

export function wakeLockSupported() {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

export async function acquireWakeLock() {
  wakeLockUsers += 1;
  if (!wakeLockSupported() || wakeLockSentinel) return wakeLockSupported();
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
    return true;
  } catch {
    return false;
  }
}

export async function releaseWakeLock() {
  wakeLockUsers = Math.max(0, wakeLockUsers - 1);
  if (wakeLockUsers > 0 || !wakeLockSentinel) return;
  try { await wakeLockSentinel.release(); } catch { /* already released */ }
  wakeLockSentinel = null;
}

// Browsers drop the wake lock when the tab hides; re-acquire on return.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && wakeLockUsers > 0 && !wakeLockSentinel) {
      acquireWakeLock().then(() => { wakeLockUsers = Math.max(0, wakeLockUsers - 1); });
    }
  });
}

/* ---------- permissions centre state ---------- */

export async function permissionStates() {
  const states = {
    notifications: notificationPermission(),
    wakeLock: wakeLockSupported() ? 'prompt' : 'unsupported',
    persistentStorage: 'unsupported',
    storageUsage: null,
    installed: false,
    camera: 'prompt',
    microphone: 'prompt',
    location: 'prompt',
  };
  if (typeof window !== 'undefined') {
    states.installed = Boolean(
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true);
  }
  try {
    if (navigator.storage && navigator.storage.persisted) {
      states.persistentStorage = (await navigator.storage.persisted()) ? 'granted' : 'default';
    }
    if (navigator.storage && navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      states.storageUsage = estimate;
    }
  } catch { /* storage API is best-effort */ }
  // Camera/mic/location states are read-only queries; nothing is
  // requested here. Tools ask at the moment they are used.
  try {
    if (navigator.permissions && navigator.permissions.query) {
      for (const [key, name] of [['camera', 'camera'], ['microphone', 'microphone'], ['location', 'geolocation']]) {
        try {
          const status = await navigator.permissions.query({ name });
          states[key] = status.state;
        } catch { /* some browsers reject unknown names */ }
      }
    }
  } catch { /* ignore */ }
  return states;
}

// ONLY call from a user tap.
export async function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch { /* ignore */ }
  return false;
}

/* ---------- alarm: sound + vibration + overlay, until dismissed ---------- */

let alarmState = null;

function playAlarmCycle(ctx, style, volume) {
  const { tones } = alarmToneSchedule(style);
  const gainValue = Math.min(1, Math.max(0.05, Number(volume) || 0.8)) * 0.5;
  tones.forEach((tone) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = tone.freq;
    const start = ctx.currentTime + tone.startMs / 1000;
    const end = start + tone.durationMs / 1000;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(end + 0.05);
  });
}

export function stopAlarm() {
  if (!alarmState) return;
  const state = alarmState;
  alarmState = null;
  if (state.cycleTimer) clearInterval(state.cycleTimer);
  if (state.titleTimer) clearInterval(state.titleTimer);
  if (state.ctx) { try { state.ctx.close(); } catch { /* ignore */ } }
  if (state.overlay) state.overlay.remove();
  if (typeof document !== 'undefined' && state.originalTitle != null) {
    document.title = state.originalTitle;
  }
  try { navigator.vibrate && navigator.vibrate(0); } catch { /* ignore */ }
}

// Rings properly: repeating WebAudio tones, vibration, flashing title
// and a big Stop / Snooze overlay, until the user deals with it.
export function ringAlarm({ title = 'Time up!', body = '', url = './', style = 'classic',
  volume = 0.8, sound = true, onSnooze = null, onStop = null } = {}) {
  stopAlarm();
  const state = { overlay: null, ctx: null, cycleTimer: null, titleTimer: null, originalTitle: null };
  alarmState = state;

  if (sound && typeof window !== 'undefined') {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        state.ctx = new AC();
        if (state.ctx.state === 'suspended') state.ctx.resume();
        const cycle = () => { try { playAlarmCycle(state.ctx, style, volume); } catch { /* ignore */ } };
        cycle();
        state.cycleTimer = setInterval(cycle, alarmToneSchedule(style).cycleMs);
      }
    } catch { /* sound is best-effort; overlay + notification still fire */ }
  }
  try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 600]); } catch { /* ignore */ }
  notifyLocal({ title, body, url, tag: 'lazer-alarm', snooze: true });

  if (typeof document !== 'undefined' && document.body) {
    state.originalTitle = document.title;
    let flipped = false;
    state.titleTimer = setInterval(() => {
      flipped = !flipped;
      document.title = flipped ? `⏰ ${title}` : state.originalTitle;
    }, 1000);

    const overlay = document.createElement('div');
    overlay.setAttribute('role', 'alertdialog');
    overlay.setAttribute('aria-label', title);
    overlay.className = 'alarm-overlay';
    overlay.innerHTML =
      '<div class="alarm-card">' +
      `<p class="alarm-bell" aria-hidden="true">⏰</p>` +
      `<h2>${escapeHtml(title)}</h2>` +
      (body ? `<p>${escapeHtml(body)}</p>` : '') +
      '<div class="alarm-actions">' +
      '<button type="button" class="btn btn-primary alarm-stop">Stop</button>' +
      (onSnooze ? '<button type="button" class="btn alarm-snooze">Snooze 1 min</button>' : '') +
      '</div></div>';
    document.body.appendChild(overlay);
    state.overlay = overlay;
    const stopBtn = overlay.querySelector('.alarm-stop');
    if (stopBtn) {
      stopBtn.addEventListener('click', () => { stopAlarm(); if (onStop) onStop(); });
      stopBtn.focus();
    }
    const snoozeBtn = overlay.querySelector('.alarm-snooze');
    if (snoozeBtn) {
      snoozeBtn.addEventListener('click', () => { stopAlarm(); if (onSnooze) onSnooze(1); });
    }
  }
  return { stop: stopAlarm };
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ---------- progress component ---------- */

// A determinate/indeterminate progress bar with elapsed + ETA and an
// optional cancel button. Mounts into `container` (workspace-level by
// default via helpers.progress in tools-app.js).
export function createProgress(container, { label = 'Working', onCancel = null } = {}) {
  const startedAt = Date.now();
  const endWork = beginWork(label);
  let fraction = null;
  let detail = '';
  let cancelled = false;
  let finished = false;
  let el = null;

  if (container && typeof document !== 'undefined') {
    el = document.createElement('div');
    el.className = 'job-progress';
    el.innerHTML =
      '<div class="job-progress-track" role="progressbar" aria-label="' + escapeHtml(label) + '"' +
      ' aria-valuemin="0" aria-valuemax="100">' +
      '<span class="job-progress-bar is-indeterminate"></span></div>' +
      '<p class="job-progress-label" aria-live="polite"></p>' +
      (onCancel ? '<button type="button" class="btn btn-ghost job-progress-cancel">Cancel</button>' : '');
    container.appendChild(el);
    const cancelBtn = el.querySelector('.job-progress-cancel');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        cancelled = true;
        cancelBtn.disabled = true;
        cancelBtn.textContent = 'Cancelling…';
        try { onCancel(); } catch { /* ignore */ }
      });
    }
  }

  const render = () => {
    if (!el) return;
    const bar = el.querySelector('.job-progress-bar');
    const track = el.querySelector('.job-progress-track');
    const text = el.querySelector('.job-progress-label');
    if (fraction == null) {
      bar.classList.add('is-indeterminate');
      bar.style.width = '';
      track.removeAttribute('aria-valuenow');
    } else {
      bar.classList.remove('is-indeterminate');
      bar.style.width = `${Math.round(clamp01(fraction) * 100)}%`;
      track.setAttribute('aria-valuenow', String(Math.round(clamp01(fraction) * 100)));
    }
    text.textContent = progressLabel({ label, fraction, elapsedMs: Date.now() - startedAt, detail });
  };
  render();
  const ticker = setInterval(render, 500);

  return {
    startedAt,
    get cancelled() { return cancelled; },
    update(nextFraction, nextDetail = '') {
      if (finished) return;
      fraction = nextFraction == null ? null : clamp01(nextFraction);
      if (nextDetail) detail = nextDetail;
      render();
    },
    setIndeterminate(nextDetail = '') {
      if (finished) return;
      fraction = null;
      if (nextDetail) detail = nextDetail;
      render();
    },
    done(message = '') {
      if (finished) return;
      finished = true;
      clearInterval(ticker);
      endWork();
      if (el) {
        fraction = 1;
        detail = message;
        render();
        const cancelBtn = el.querySelector('.job-progress-cancel');
        if (cancelBtn) cancelBtn.remove();
        setTimeout(() => { if (el) el.remove(); }, 2500);
      }
    },
    fail(message = '') {
      if (finished) return;
      finished = true;
      clearInterval(ticker);
      endWork();
      if (el) {
        const text = el.querySelector('.job-progress-label');
        if (text) text.textContent = message || `${label} failed.`;
        const cancelBtn = el.querySelector('.job-progress-cancel');
        if (cancelBtn) cancelBtn.remove();
        setTimeout(() => { if (el) el.remove(); }, 4000);
      }
    },
    remove() {
      if (finished) return;
      finished = true;
      clearInterval(ticker);
      endWork();
      if (el) el.remove();
    },
  };
}

// Read a File/Blob with byte progress (streaming where supported).
export async function readFileWithProgress(file, onProgress) {
  const total = file && file.size ? file.size : 0;
  if (file && typeof file.stream === 'function' && total > 0) {
    try {
      const reader = file.stream().getReader();
      const chunks = [];
      let loaded = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.length;
        if (onProgress) onProgress(loaded / total, loaded, total);
      }
      const out = new Uint8Array(loaded);
      let offset = 0;
      for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length; }
      return out.buffer;
    } catch { /* fall back to arrayBuffer below */ }
  }
  const buffer = await file.arrayBuffer();
  if (onProgress) onProgress(1, total, total);
  return buffer;
}
