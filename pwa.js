/* LAZER Tools PWA helper — v1.73.0
 *
 * Opt-in offline, by design (owner's instruction): nothing is cached
 * until the visitor presses "Download for offline use". That button
 * saves the offline pack below, then automatically pops up the install
 * request (beforeinstallprompt) where the browser supports it, or shows
 * Add to Home Screen instructions where it does not (iPhone/iPad).
 * When online the site always loads fresh (network-first service
 * worker, see sw.js); when a new version is detected an
 * "Update available" button appears — nothing reloads by itself.
 */
(function () {
  'use strict';

  var VERSION = '1.73.0';
  var PACK_PREFIX = 'vorhand-offline-v';
  var STORE_KEY = 'vorhand-pwa:pack';

  /* The complete offline pack: gateway, about, tools and games shells, styles, the app, the
   * registry/search, every category module A-N and the shared engines
   * (Jewish/zmanim, siddur text, media, QR), plus manifest and icons.
   * './' and '/' are stored as aliases of the two shells. */
  var PACK_FILES = ["/index.html", "/header.css", "/header.js", "/featured.css", "/featured.js", "/platform.js", "/command-palette.js", "/pwa.js", "/_headers", "/tools.css", "/tools-app.js", "/tools-openwith.js", "/tools-registry.js", "/tools-search.js", "/tools-media.js", "/tools-qr.js", "/tools-alerts.js", "/tools-jewish.js", "/tools-siddur-ashkenaz.js", "/tools-siddur-sefard.js", "/tools-siddur-edot-hamizrach.js", "/tools-tehillim.js", "/tools-cat-a.js", "/tools-cat-b.js", "/tools-cat-c.js", "/tools-cat-d.js", "/tools-cat-e.js", "/tools-cat-f.js", "/tools-cat-g.js", "/tools-cat-h.js", "/tools-cat-i.js", "/tools-cat-j.js", "/tools-cat-k.js", "/tools-cat-l.js", "/tools-cat-m.js", "/tools-cat-n.js", "/tools-cat-o.js", "/tools-cat-p.js", "/tools-cat-q.js", "/tools-cat-r.js", "/tools-cat-s.js", "/tools-cat-t.js", "/tools-cat-u.js", "/tools-cat-v.js", "/tools-cat-w.js", "/tools-cat-x.js", "/tools-cat-y.js", "/palette-index.js", "/manifest.webmanifest", "/version.json", "/CHANGELOG.md", "/favicon.svg", ];
  var PACK_ALIASES = { '/index.html': '/' };

  function packName(version) { return PACK_PREFIX + version; }
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
  }
  function isIos() {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  }
  function readPack() {
    try { return JSON.parse(window.localStorage.getItem(STORE_KEY) || 'null'); }
    catch (e) { return null; }
  }
  function writePack(info) {
    try {
      if (info) window.localStorage.setItem(STORE_KEY, JSON.stringify(info));
      else window.localStorage.removeItem(STORE_KEY);
    } catch (e) { /* storage unavailable: pack still works via Cache Storage */ }
  }
  function fmtSize(bytes) {
    if (!bytes) return '';
    return bytes < 1024 * 1024
      ? Math.max(1, Math.round(bytes / 1024)) + ' KB'
      : (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }
  function compareVersions(a, b) {
    var pa = String(a).split('.').map(Number); var pb = String(b).split('.').map(Number);
    for (var i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); }
    return 0;
  }

  /* Local notification (no push server): only fires if the user has
   * already allowed notifications in the permissions centre. */
  function notifyLocal(title, body, url) {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      var options = {
        body: body, icon: './favicon.svg', badge: './favicon.svg',
        tag: 'lazer-pwa', data: { url: url || './' }
      };
      if (registration && registration.showNotification) {
        registration.showNotification(title, options);
      } else {
        new Notification(title, options);
      }
    } catch (e) { /* notifications are optional */ }
  }

  /* ---------- offline pack download ---------- */
  var downloading = false;
  function downloadPack(version, onProgress) {
    version = version || VERSION;
    if (downloading) return Promise.reject(new Error('A download is already running.'));
    if (!('caches' in window)) return Promise.reject(new Error('This browser does not support offline storage.'));
    downloading = true;
    var total = PACK_FILES.length;
    var done = 0; var bytes = 0; var failures = [];
    return caches.open(packName(version)).then(function (cache) {
      // Five at a time: much faster than sequential, still gentle.
      var queue = PACK_FILES.slice();
      function worker() {
        var file = queue.shift();
        if (!file) return Promise.resolve();
        return fetch(file, { cache: 'no-store' }).then(function (res) {
          if (!res.ok) throw new Error(file + ' returned ' + res.status);
          var alias = PACK_ALIASES[file];
          var forSize = res.clone();
          var forAlias = alias ? res.clone() : null;
          return cache.put(file, res).then(function () {
            return alias ? cache.put(alias, forAlias) : null;
          }).then(function () { return forSize.blob(); })
            .then(function (blob) { bytes += blob.size; });
        }).catch(function (err) { failures.push(String(err && err.message || err)); })
          .then(function () {
            done += 1;
            if (onProgress) onProgress(done, total, bytes);
            return worker();
          });
      }
      var workers = [];
      for (var w = 0; w < 5; w++) workers.push(worker());
      return Promise.all(workers).then(function () {
        if (failures.length) {
          // Never leave a partial pack that could be served offline.
          return caches.delete(packName(version)).then(function () {
            throw new Error('Could not download: ' + failures.join(', '));
          });
        }
        // Only now that the new pack is complete, drop older packs.
        return caches.keys().then(function (names) {
          return Promise.all(names
            .filter(function (n) { return n.startsWith(PACK_PREFIX) && n !== packName(version); })
            .map(function (n) { return caches.delete(n); }));
        }).then(function () {
          var info = { version: version, size: bytes, at: new Date().toISOString() };
          writePack(info);
          return info;
        });
      });
    }).then(function (info) { downloading = false; return info; },
      function (err) { downloading = false; throw err; });
  }

  function clearPack() {
    if (!('caches' in window)) { writePack(null); return Promise.resolve(); }
    return caches.keys().then(function (names) {
      return Promise.all(names
        .filter(function (n) { return n.startsWith(PACK_PREFIX); })
        .map(function (n) { return caches.delete(n); }));
    }).then(function () { writePack(null); });
  }

  /* ---------- install prompt ---------- */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredPrompt = event;
    render();
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    setStatus('Installed. LAZER Tools is now on this device — it still updates normally whenever you are online.');
    render();
  });

  function promptInstall() {
    if (isStandalone()) {
      setStatus('Already installed — you are using the installed app.');
      return Promise.resolve('installed');
    }
    if (deferredPrompt) {
      var promptEvent = deferredPrompt;
      deferredPrompt = null;
      return promptEvent.prompt().then(function () {
        return promptEvent.userChoice;
      }).then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          setStatus('Installing… LAZER Tools will appear with your apps.');
        } else {
          setStatus('Offline pack saved. You can install the app any time from the Install button or your browser menu.');
        }
        render();
        return choice && choice.outcome;
      }).catch(function () {
        setStatus('Offline pack saved. Use the Install button or your browser menu to add LAZER Tools to this device.');
        render();
        return 'unavailable';
      });
    }
    if (isIos()) {
      setStatus('Offline pack saved. To install on iPhone/iPad: tap Share, then "Add to Home Screen".');
    } else {
      setStatus('Offline pack saved. To install: open your browser menu and choose "Install app" or "Add to Home screen".');
    }
    render();
    return Promise.resolve('instructions');
  }

  /* ---------- UI ---------- */
  function els(selector) { return Array.prototype.slice.call(document.querySelectorAll(selector)); }
  function setStatus(text) { els('[data-pwa-status]').forEach(function (el) { el.textContent = text; }); }
  var progressStartedAt = 0;
  function setProgress(done, total, bytes) {
    if (!progressStartedAt) progressStartedAt = Date.now();
    var elapsed = Date.now() - progressStartedAt;
    var eta = done > 0 && done < total
      ? ' · about ' + Math.max(1, Math.round((elapsed / done) * (total - done) / 1000)) + 's left'
      : '';
    els('[data-pwa-progress]').forEach(function (el) {
      el.hidden = false;
      var bar = el.querySelector('[data-pwa-progress-bar]');
      if (bar) bar.style.width = Math.round((done / total) * 100) + '%';
      var label = el.querySelector('[data-pwa-progress-label]');
      if (label) label.textContent = 'Downloading ' + done + ' of ' + total + ' files' +
        (bytes ? ' (' + fmtSize(bytes) + ' so far)' : '') + eta + '…';
    });
  }
  function hideProgress() {
    progressStartedAt = 0;
    els('[data-pwa-progress]').forEach(function (el) { el.hidden = true; });
  }

  function toast(text) {
    var old = document.querySelector('.pwa-toast'); if (old) old.remove();
    var el = document.createElement('div'); el.className = 'pwa-toast';
    el.setAttribute('role', 'status'); el.textContent = text;
    el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:9998;max-width:560px;margin:auto;background:#0b1220;color:#e8f1ff;border:1px solid #24365a;border-radius:14px;padding:12px 14px;font-size:14px;line-height:1.45';
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 9000);
  }
  function installButton() {
    var header = document.querySelector('.u-header');
    if (!header || header.querySelector('.u-download')) return;
    var brand = header.querySelector('.u-brand');
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'u-download';
    btn.setAttribute('aria-label', 'Download app — install LAZER on this device');
    if (isStandalone()) {
      btn.innerHTML = '<span aria-hidden="true">✓</span><span class="u-download-label">Installed</span>';
      btn.disabled = true;
    } else {
      btn.innerHTML = '<span aria-hidden="true">⬇</span><span class="u-download-label">Download app</span>';
      btn.addEventListener('click', function () {
        promptInstall().then(function (outcome) {
          if (outcome === 'instructions') {
            toast(isIos()
              ? 'To install on iPhone/iPad: tap Share, then “Add to Home Screen”.'
              : 'To install: open your browser menu and choose “Install app” or “Add to Home screen”.');
          } else if (outcome === 'installed') toast('Already installed — you are using the installed app.');
        });
      });
    }
    if (brand && brand.nextSibling) header.insertBefore(btn, brand.nextSibling);
    else header.appendChild(btn);
  }
  function render() {
    var pack = readPack();
    els('[data-pwa-pack-info]').forEach(function (el) {
      if (pack) {
        el.textContent = 'Offline pack saved: v' + pack.version +
          (pack.size ? ' · ' + fmtSize(pack.size) : '') +
          (compareVersions(pack.version, VERSION) < 0
            ? ' — an update is available, press "Update offline pack".'
            : ' — up to date.');
      } else {
        el.textContent = 'No offline pack saved yet. Nothing is cached until you press the button.';
      }
    });
    els('[data-pwa-download]').forEach(function (btn) {
      btn.textContent = pack ? 'Download for offline use again' : '⬇ Download for offline use';
    });
    els('[data-pwa-update-pack]').forEach(function (btn) { btn.hidden = !pack || compareVersions(pack.version, VERSION) >= 0; });
    els('[data-pwa-clear]').forEach(function (btn) { btn.hidden = !pack; });
    els('[data-pwa-install]').forEach(function (btn) {
      btn.hidden = isStandalone() || !deferredPrompt;
    });
    if (isStandalone()) {
      els('[data-pwa-installed]').forEach(function (el) { el.hidden = false; });
    }
  }

  function startDownload(version) {
    setStatus('Downloading the offline pack — all 339 tools, saved only on this device…');
    setProgress(0, PACK_FILES.length, 0);
    return downloadPack(version, setProgress).then(function (info) {
      hideProgress();
      setStatus('Offline pack saved (v' + info.version + ', ' + fmtSize(info.size) +
        '). All tools now work with no connection. The website still updates normally when you are online.');
      render();
      notifyLocal('Offline pack saved', 'All 339 tools now work offline (v' + info.version + ').', './');
      return info;
    }).catch(function (err) {
      hideProgress();
      setStatus('Download failed: ' + (err && err.message || err) + ' Check your connection and try again.');
      render();
      throw err;
    });
  }

  var DATA_PREFIXES = ['vorhand-', 'vorhand:', 'lazer-', 'vorhand-tools:', 'vorhand-jewish:', 'vorhand-favourites:', 'vorhand-pwa:', 'vorhand-sound:'];
  function siteDataKeys() {
    var keys = [];
    try {
      for (var i = 0; i < window.localStorage.length; i++) {
        var k = window.localStorage.key(i);
        if (k && DATA_PREFIXES.some(function (p) { return k.indexOf(p) === 0; })) keys.push(k);
      }
    } catch (e) { /* storage unavailable */ }
    return keys;
  }
  function exportData() {
    var data = { exportedAt: new Date().toISOString(), version: VERSION, items: {} };
    siteDataKeys().forEach(function (k) {
      try { data.items[k] = window.localStorage.getItem(k); } catch (e) { /* skip */ }
    });
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'lazer-site-data-backup.json';
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    setStatus('Backup exported — it contains your ❤️ favourites, scores and settings. Keep it somewhere safe.');
  }
  function clearAllData() {
    var ok = window.confirm(
      'Clear ALL site data on this device?\n\n' +
      'This permanently removes:\n' +
      '• ❤️ Favourites (tools, games and Jewish tools)\n' +
      '• Game scores and wins\n' +
      '• Recent items, theme and tap-sound settings\n' +
      '• Saved minyan/shul times, siddur and tool settings\n' +
      '• The downloaded offline pack\n\n' +
      'Tip: press "Export my data backup" first if you might want any of it back.\n\n' +
      'This cannot be undone. Clear everything?');
    if (!ok) { setStatus('Nothing cleared — your favourites and data are untouched.'); return; }
    siteDataKeys().forEach(function (k) {
      try { window.localStorage.removeItem(k); } catch (e) { /* ignore */ }
    });
    clearPack().then(function () {
      setStatus('All site data cleared, including favourites and scores. Reloading fresh…');
      window.setTimeout(function () { window.location.reload(); }, 900);
    });
  }

  function bindUi() {
    installButton();
    els('[data-pwa-download]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        // Save the pack first, then automatically pop up the install request.
        startDownload(VERSION).then(function () { return promptInstall(); }).catch(function () {});
      });
    });
    els('[data-pwa-update-pack]').forEach(function (btn) {
      btn.addEventListener('click', function () { startDownload(VERSION).catch(function () {}); });
    });
    els('[data-pwa-clear]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        // Warn first, and be exact about what goes and what stays.
        var ok = window.confirm(
          'Clear the offline cache?\n\n' +
          'This removes only the downloaded offline pack (the saved copy of the site).\n' +
          'Your ❤️ favourites, scores, settings and recent items are KEPT.\n\n' +
          'You can download the offline pack again any time.');
        if (!ok) { setStatus('Nothing cleared — your offline pack and favourites are untouched.'); return; }
        clearPack().then(function () {
          setStatus('Offline cache cleared. Your ❤️ favourites, scores and settings were kept. The website still loads normally online.');
          render();
        });
      });
      // Separate, clearly-labelled danger zone: export + clear all.
      if (!btn.parentNode.querySelector('[data-pwa-export]')) {
        var exportBtn = document.createElement('button');
        exportBtn.type = 'button'; exportBtn.className = btn.className;
        exportBtn.setAttribute('data-pwa-export', '');
        exportBtn.textContent = '⬇ Export my data backup';
        exportBtn.addEventListener('click', exportData);
        btn.parentNode.appendChild(exportBtn);
        var clearAllBtn = document.createElement('button');
        clearAllBtn.type = 'button'; clearAllBtn.className = btn.className;
        clearAllBtn.setAttribute('data-pwa-clear-all', '');
        clearAllBtn.textContent = '🗑 Clear ALL site data';
        clearAllBtn.addEventListener('click', clearAllData);
        btn.parentNode.appendChild(clearAllBtn);
      }
    });
    els('[data-pwa-install]').forEach(function (btn) {
      btn.addEventListener('click', function () { promptInstall(); });
    });
    render();
    // If the user pressed "Update all" on the previous version, the
    // page has now reloaded onto the new code: fetch the new pack
    // with the NEW file list (never the old page's list).
    try {
      var pending = window.localStorage.getItem('vorhand-pwa:pending-pack-update');
      if (pending && pending === VERSION && readPack()) {
        window.localStorage.removeItem('vorhand-pwa:pending-pack-update');
        startDownload(VERSION).catch(function () {});
      }
    } catch (e) { /* ignore */ }
  }

  /* ---------- update detection (never a forced reload) ---------- */
  var bannerShownFor = null;
  var lastCheck = 0;
  function showUpdateBanner(newVersion) {
    if (bannerShownFor === newVersion) return;
    bannerShownFor = newVersion;
    var banner = document.createElement('div');
    banner.setAttribute('role', 'alert');
    banner.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);' +
      'bottom:max(1rem,env(safe-area-inset-bottom));z-index:9999;max-width:min(92vw,34rem);' +
      'background:#0a1710;color:#e7f5ec;border:1px solid #39ff88;border-radius:999px;' +
      'padding:.9rem 1rem;box-shadow:0 18px 44px rgba(0,0,0,.5);font-family:system-ui,sans-serif';
    var pack = readPack();
    banner.innerHTML =
      '<strong>⬆ Updates ready</strong> — LAZER Tools v' + newVersion + ' is live ' +
      '(you are on v' + VERSION + '). ' +
      (pack ? 'Updating also re-downloads your offline pack.' : 'Press update to load the new version.') +
      '<div style="display:flex;gap:.5rem;margin-top:.7rem;flex-wrap:wrap">' +
      '<button type="button" data-pwa-banner-update style="background:#39ff88;color:#04150b;' +
      'border:0;border-radius:10px;padding:.6rem 1rem;font-weight:700;cursor:pointer;min-height:44px">' +
      'Update all</button>' +
      '<button type="button" data-pwa-banner-later style="background:transparent;color:#a4bfae;' +
      'border:1px solid rgba(57,255,136,.45);border-radius:10px;padding:.6rem 1rem;cursor:pointer;min-height:44px">' +
      'Later</button></div>' +
      '<p data-pwa-banner-status style="margin:.6rem 0 0;color:#a4bfae" aria-live="polite"></p>';
    document.body.appendChild(banner);
    banner.querySelector('[data-pwa-banner-later]').addEventListener('click', function () {
      banner.remove();
      // Snooze for this session; do not re-nag on every focus change.
      try { window.sessionStorage.setItem('vorhand-pwa:update-snoozed', newVersion); } catch (e) { /* ignore */ }
    });
    banner.querySelector('[data-pwa-banner-update]').addEventListener('click', function () {
      var status = banner.querySelector('[data-pwa-banner-status]');
      var finish = function () { window.location.reload(); };
      if (readPack()) {
        status.textContent = 'Re-downloading the offline pack for v' + newVersion + '…';
        downloadPack(newVersion, function (done, total, bytes) {
          status.textContent = 'Downloading new offline pack: ' + done + ' of ' + total +
            ' files (' + fmtSize(bytes) + ')…';
        }).then(function () {
          status.textContent = 'New offline pack saved. Reloading…';
          finish();
        }).catch(function () {
          status.textContent = 'The offline pack could not be re-downloaded. Reloading anyway — ' +
            'you can press "Update offline pack" after the update.';
          window.setTimeout(finish, 1600);
        });
      } else {
        finish();
      }
    });
  }

  function checkForUpdate() {
    var now = Date.now();
    if (now - lastCheck < 60000) return Promise.resolve(null);
    lastCheck = now;
    if (registration) registration.update().catch(function () {});
    return fetch('./version.json', { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (info) {
        if (info && info.version && compareVersions(info.version, VERSION) > 0) {
          var snoozed = null, notified = null;
          try {
            snoozed = window.sessionStorage.getItem('vorhand-pwa:update-snoozed');
            notified = window.localStorage.getItem('vorhand-pwa:update-notified');
          } catch (e) { /* ignore */ }
          if (snoozed !== info.version) showUpdateBanner(info.version);
          if (notified !== info.version) {
            try { window.localStorage.setItem('vorhand-pwa:update-notified', info.version); } catch (e) { /* ignore */ }
            notifyLocal('Updates ready', 'LAZER Tools v' + info.version + ' is live. Open the app and press Update all.', './');
          }
          return info.version;
        }
        return null;
      })
      .catch(function () { return null; }); // offline: stay quiet
  }

  /* ---------- service worker registration ---------- */
  var registration = null;
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: '/', updateViaCache: 'none' })
        .then(function (reg) { registration = reg; checkForUpdate(); })
        .catch(function () { /* PWA is an enhancement; the site works without it */ });
    });
  }
  window.addEventListener('focus', checkForUpdate);
  window.addEventListener('online', checkForUpdate);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') checkForUpdate();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindUi);
  } else {
    bindUi();
  }

  window.__vorhandPwa = {
    VERSION: VERSION,
    PACK_FILES: PACK_FILES,
    packName: packName,
    downloadPack: downloadPack,
    clearPack: clearPack,
    checkForUpdate: checkForUpdate,
    compareVersions: compareVersions,
    siteDataKeys: siteDataKeys,
    exportData: exportData,
    clearAllData: clearAllData
  };
})();
