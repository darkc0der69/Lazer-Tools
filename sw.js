/* LAZER Tools service worker — v1.73.0
 *
 * Deliberately NOT a vigorous cache (owner's instruction): the website
 * must always update normally when online, so nothing is precached on
 * install and every same-origin GET is network-first. The cache is only
 * an opt-in "offline pack" the visitor downloads with the
 * "Download for offline use" button (see pwa.js), and it is only ever
 * read when the network request actually fails.
 */
'use strict';

const VERSION = '1.73.0';
const PACK_PREFIX = 'vorhand-offline-v';
const CURRENT_PACK = PACK_PREFIX + VERSION;
// Temporary holding pen for files arriving via the share sheet
// (share_target POST below). The tools page reads it once and deletes
// the whole cache; it is never sent to the network.
const SHARE_CACHE = 'vorhand-share-v1';
const SHARE_INDEX = '/__vorhand_shared__/index';
const SHARE_FILE_PREFIX = '/__vorhand_shared__/file-';

function packVersion(name) {
  return name.slice(PACK_PREFIX.length).split('.').map((n) => parseInt(n, 10) || 0);
}
function newerPack(a, b) {
  const pa = packVersion(a); const pb = packVersion(b);
  for (let i = 0; i < 3; i++) { if (pa[i] !== pb[i]) return pa[i] > pb[i] ? a : b; }
  return a;
}

self.addEventListener('install', (event) => {
  // No precaching at all: installing the worker downloads nothing.
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const packs = names.filter((n) => n.startsWith(PACK_PREFIX));
    // Keep only the newest offline pack; delete every other cache
    // (older packs and anything legacy) so stale copies cannot linger.
    const keep = packs.length ? packs.reduce(newerPack) : null;
    await Promise.all(names.filter((n) => n !== keep && n !== SHARE_CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

const OFFLINE_HTML = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  '<title>Offline — LAZER Tools</title></head>' +
  '<body style="font-family:system-ui;background:#050807;color:#e7f5ec;padding:2rem">' +
  '<h1>&gt;_ You are offline</h1>' +
  '<p>This page was not saved on this device. Connect to the internet once, ' +
  'open LAZER_, and press <strong>Download for offline use</strong> ' +
  'to save the start page, 339 tools for offline use.</p></body></html>';


/* ---------- share target (v1.50.0) ----------
 * The installed PWA appears in the Android share sheet (desktop
 * share support varies; desktop file opening uses file_handlers). A share
 * POSTs multipart form data to /tools/share-target; this worker — and
 * only this worker — receives it. Shared files are parked in a
 * temporary cache and the browser is redirected to ./?shared=file,
 * where the app reads them once, deletes the cache, and shows the
 * "what do you want to do with this?" picker. Shared link/text (no
 * file) redirects to ./?share=1&… for the same picker. Nothing is
 * ever forwarded to the network: the POST never leaves the device. */
async function handleShareTarget(request) {
  const origin = self.location.origin;
  try {
    const form = await request.formData();
    const field = (name, cap) => {
      const value = form.get(name);
      return typeof value === 'string' ? value.slice(0, cap) : '';
    };
    const title = field('title', 500);
    const text = field('text', 8000);
    const sharedUrl = field('url', 4000);
    const files = form.getAll('files').filter(
      (f) => f && typeof f === 'object' && typeof f.size === 'number' && f.size >= 0 && f.name);
    if (files.length) {
      // Start clean: a previous share must never leak files into this one.
      await caches.delete(SHARE_CACHE);
      const cache = await caches.open(SHARE_CACHE);
      const index = { title, text, url: sharedUrl, files: [] };
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        await cache.put(SHARE_FILE_PREFIX + i, new Response(file, {
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
        }));
        index.files.push({ name: String(file.name).slice(0, 300), type: file.type || '', size: file.size });
      }
      await cache.put(SHARE_INDEX, new Response(JSON.stringify(index), {
        headers: { 'Content-Type': 'application/json' },
      }));
      return Response.redirect(origin + './?shared=file', 303);
    }
    const params = new URLSearchParams({ share: '1' });
    if (title) params.set('title', title);
    if (text) params.set('text', text);
    if (sharedUrl) params.set('url', sharedUrl);
    return Response.redirect(origin + './?' + params.toString(), 303);
  } catch (err) {
    return Response.redirect(origin + './?share=error', 303);
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Share-sheet POSTs are handled locally (see above), never networked.
  if (url.origin === self.location.origin && url.pathname.endsWith('/share-target')) {
    if (request.method === 'POST') {
      event.respondWith(handleShareTarget(request));
    } else {
      // GET fallback (manual/bookmarked share URL): preserve title/text/url
      // and route through the same picker instead of dropping the share.
      const params = new URLSearchParams({ share: '1' });
      for (const key of ['title', 'text', 'url']) {
        const value = url.searchParams.get(key);
        if (value) params.set(key, value.slice(0, key === 'text' ? 8000 : 4000));
      }
      event.respondWith(Response.redirect(
        self.location.origin + './?' + params.toString(), 303));
    }
    return;
  }
  if (request.method !== 'GET') return;
  // Cross-origin requests (DNS-over-HTTPS, Gravatar, fonts, …) are never
  // intercepted or cached: they pass straight through to the network.
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      // Network-first, always: when online you get the fresh site from
      // Cloudflare, never a stale cached copy. Responses are NOT stored.
      // Navigations race a short timeout so a flaky connection falls
      // back to the offline pack instead of hanging.
      const network = fetch(request);
      const res = request.mode === 'navigate'
        ? await Promise.race([network, new Promise((_, reject) =>
            setTimeout(() => reject(new Error('network timeout')), 3000))])
        : await network;
      if (request.mode === 'navigate' && res.status >= 500) {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;
      }
      return res;
    } catch (networkError) {
      // Offline (or network failure): fall back to the opt-in pack only.
      const cached = await caches.match(request, { ignoreSearch: true });
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const shellPath = '/index.html';
        const shell = await caches.match(shellPath, { ignoreSearch: true });
        if (shell) return shell;
        return new Response(OFFLINE_HTML, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
      return new Response('Offline and not in the downloaded pack.', { status: 504 });
    }
  })());
});

/* ---------- local notifications (v1.50.0) ----------
 * Notifications are created on-device by the page (timers, alarms,
 * finished jobs, offline pack). There is no push server and no push
 * subscription: nothing arrives from the network. Tapping one focuses
 * the app and opens the relevant tool; Snooze posts a message back to
 * the open page so the timer can restart for one more minute. */
self.addEventListener('notificationclick', (event) => {
  const action = event.action || 'open';
  const data = (event.notification && event.notification.data) || {};
  const target = typeof data.url === 'string' && data.url.startsWith('/')
    ? data.url : './';
  event.notification.close();
  if (action === 'dismiss') return;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const sameOrigin = clients.filter((c) => new URL(c.url).origin === self.location.origin);
    if (action === 'snooze') {
      // The page that set the alarm restarts it; if no page is open,
      // open the tool so the user can restart it there.
      if (sameOrigin.length) {
        sameOrigin[0].postMessage({ type: 'vorhand-snooze', url: target, minutes: 1 });
        await sameOrigin[0].focus();
        return;
      }
    }
    for (const client of sameOrigin) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) {
          try { await client.navigate(target); } catch (e) { /* focus is enough */ }
        }
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
