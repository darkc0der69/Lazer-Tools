/* Satisfying lock click — v1.73.0. A short mechanical click
   (filtered noise snap + low thock, like a phone lock button),
   generated only after a real button/link/card activation.
   It deliberately listens for click, never pointerdown: random
   touches, scrolls and swipes stay silent. Persisted toggle in
   the nav sheet, tiny haptic where supported, no audio files. */
(function () {
  'use strict';
  var KEY = 'vorhand-sound:tap';
  var SELECTOR = 'button:not(:disabled),a[href]:not([download]),[role="button"]:not([aria-disabled="true"]),summary';
  function variantFor(kind) {
    if (kind === 'card') return { noiseMs: 34, band: 1650, thock: 185, end: 82, dur: 0.062, gain: 0.11, thockGain: 0.045 };
    if (kind === 'nav') return { noiseMs: 30, band: 1900, thock: 205, end: 92, dur: 0.056, gain: 0.10, thockGain: 0.04 };
    if (kind === 'heart') return { noiseMs: 36, band: 1500, thock: 240, end: 120, dur: 0.07, gain: 0.115, thockGain: 0.05 };
    if (kind === 'arrow') return { noiseMs: 26, band: 2150, thock: 225, end: 105, dur: 0.05, gain: 0.09, thockGain: 0.035 };
    return { noiseMs: 32, band: 1800, thock: 195, end: 88, dur: 0.058, gain: 0.105, thockGain: 0.042 };
  }
  function kindForTarget(target) {
    if (!target || !target.closest) return null;
    if (target.closest('[data-tap-toggle],[data-no-tap],input,select,textarea,label,canvas')) return null;
    var control = target.closest(SELECTOR);
    if (!control) return null;
    if (control.closest('[data-heart]')) return 'heart';
    if (control.closest('.feat-arrow')) return 'arrow';
    if (control.closest('.feat-card,.gateway-card')) return 'card';
    if (control.closest('.u-nav-link,.u-home,.u-menu-btn')) return 'nav';
    return 'button';
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { variantFor: variantFor, kindForTarget: kindForTarget, KEY: KEY, SELECTOR: SELECTOR };
  }
  if (typeof document === 'undefined') return;
  var enabled = true;
  try { enabled = window.localStorage.getItem(KEY) !== 'off'; } catch (e) { /* default on */ }
  var ctx = null, last = 0, noiseBuffer = null;
  function play(kind) {
    if (!enabled) return;
    var now = Date.now();
    if (now - last < 55) return;
    last = now;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = ctx || new AC();
      // Schedule only once running, so the first press is not clipped
      // while the context is still suspended (iOS especially).
      if (ctx.state === 'suspended') { ctx.resume().then(function () { schedule(kind); }).catch(function () {}); return; }
      schedule(kind);
    } catch (e) { /* sound is decoration only */ }
    try { if (navigator.vibrate) navigator.vibrate(kind === 'heart' ? 14 : 6); } catch (e) { /* ignore */ }
  }
  function schedule(kind) {
    try {
      var v = variantFor(kind), t = ctx.currentTime + 0.004;
      if (!noiseBuffer) {
        noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.05), ctx.sampleRate);
        var data = noiseBuffer.getChannelData(0);
        for (var i = 0; i < data.length; i++) {
          // Fast-decaying noise is the crisp mechanical snap.
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
        }
      }
      var noise = ctx.createBufferSource(), band = ctx.createBiquadFilter(), ng = ctx.createGain();
      noise.buffer = noiseBuffer;
      band.type = 'bandpass'; band.frequency.value = v.band; band.Q.value = 0.72;
      ng.gain.setValueAtTime(v.gain, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + v.noiseMs / 1000);
      noise.connect(band); band.connect(ng); ng.connect(ctx.destination);
      noise.start(t); noise.stop(t + v.noiseMs / 1000 + 0.01);
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(v.thock, t);
      o.frequency.exponentialRampToValueAtTime(v.end, t + v.dur);
      g.gain.setValueAtTime(v.thockGain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + v.dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + v.dur + 0.015);
    } catch (e) { /* sound is decoration only */ }
  }
  document.addEventListener('click', function (event) {
    if (!event.isTrusted || (event.button && event.button !== 0)) return;
    if (window.__lazerSuppressTapUntil && Date.now() < window.__lazerSuppressTapUntil) return;
    var kind = kindForTarget(event.target);
    if (kind) play(kind);
  }, true);
  // Persisted toggle row inside the nav sheet.
  var nav = document.querySelector('.u-nav');
  if (nav && !nav.querySelector('[data-tap-toggle]')) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'u-nav-btn';
    btn.setAttribute('data-tap-toggle', '');
    function label() {
      btn.textContent = enabled ? '🔊 Tap sounds: On' : '🔇 Tap sounds: Off';
      btn.setAttribute('aria-pressed', String(enabled));
    }
    label();
    btn.addEventListener('click', function () {
      enabled = !enabled;
      try { window.localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch (e) { /* ignore */ }
      label();
      if (enabled) play('nav');
    });
    nav.appendChild(btn);
  }
  window.LazerTapSounds = { play: play, variantFor: variantFor, kindForTarget: kindForTarget };
})();

/* Unified header menu — v1.73.0. Mobile nav sheet toggle for the
   gateway / tools / games / jewish headers (About keeps its app.js
   menu logic against the same markup ids). */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  var header = document.querySelector('.u-header');
  if (!header || header.dataset.section === 'about') return; // About owns its menu in app.js
  var btn = header.querySelector('.u-menu-btn');
  var nav = header.querySelector('.u-nav');
  if (!btn || !nav) return;
  var media = window.matchMedia('(max-width: 860px)');
  function isOpen() { return nav.classList.contains('is-open'); }
  function sync() {
    var mobileClosed = media.matches && !isOpen();
    if ('inert' in nav) nav.inert = mobileClosed;
    if (mobileClosed) nav.setAttribute('aria-hidden', 'true');
    else nav.removeAttribute('aria-hidden');
    btn.setAttribute('aria-expanded', String(isOpen()));
    var icon = btn.querySelector('.u-menu-icon');
    var label = btn.querySelector('.u-menu-label');
    if (icon) icon.textContent = isOpen() ? '✕' : '☰';
    if (label) label.textContent = isOpen() ? 'Close' : 'Menu';
    btn.setAttribute('aria-label', isOpen() ? 'Close navigation menu' : 'Open navigation menu');
  }
  function setOpen(open, focus) {
    nav.classList.toggle('is-open', open);
    sync();
    if (focus === 'first') {
      var first = nav.querySelector('a,button');
      if (first) first.focus({ preventScroll: true });
    }
    if (focus === 'btn') btn.focus({ preventScroll: true });
  }
  function close(focus) { if (isOpen()) setOpen(false, focus); else sync(); }
  btn.addEventListener('click', function () {
    var open = !isOpen();
    setOpen(open, open ? 'first' : 'btn');
  });
  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () { close(); });
  });
  document.addEventListener('pointerdown', function (event) {
    if (!isOpen()) return;
    if (header.contains(event.target)) return;
    close();
    // Swallow the click that follows, so dismissing the sheet does
    // not also activate whatever was underneath the tap.
    window.__lazerSuppressTapUntil = Date.now() + 350;
    var swallow = function (ev) {
      if (!header.contains(ev.target)) { ev.preventDefault(); ev.stopPropagation(); }
      document.removeEventListener('click', swallow, true);
    };
    document.addEventListener('click', swallow, true);
    window.setTimeout(function () { document.removeEventListener('click', swallow, true); }, 400);
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && isOpen()) close('btn');
  });
  var lastWidth = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth !== lastWidth) { lastWidth = window.innerWidth; close(); }
  }, { passive: true }); // height-only resizes are the mobile URL bar
  if (media.addEventListener) media.addEventListener('change', function () { close(); });
  sync();
})();
