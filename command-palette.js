/* LAZER command palette: Ctrl/Cmd+K searches every tool, game and Jewish
   tool (411 items) from a small lazy-loaded index. Fully local: no network
   search, no tracking. Index loads only when the palette first opens. */
(function () {
  'use strict';
  var index = null, overlay = null, input = null, list = null, items = [], sel = 0;
  function css() {
    if (document.getElementById('cmdk-css')) return;
    var s = document.createElement('style'); s.id = 'cmdk-css';
    s.textContent = [
      '.cmdk-overlay{position:fixed;inset:0;z-index:9999;background:rgba(2,10,6,.72);display:flex;align-items:flex-start;justify-content:center;padding:8vh 12px 12px}',
      '.cmdk-box{width:min(640px,100%);background:#050a07;color:#eafff2;border:1px solid #1f4030;border-radius:16px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.5)}',
      '.cmdk-input{width:100%;box-sizing:border-box;padding:16px;font-size:17px;background:transparent;border:0;border-bottom:1px solid #1f4030;color:inherit;outline:none}',
      '.cmdk-list{max-height:55vh;overflow:auto;margin:0;padding:6px;list-style:none}',
      '.cmdk-item{padding:10px 12px;border-radius:10px;cursor:pointer;display:flex;flex-direction:column;gap:2px}',
      '.cmdk-item[aria-selected="true"]{background:rgba(46,229,157,.14)}',
      '.cmdk-name{font-weight:650}.cmdk-cat{font-size:12.5px;color:#9fc7ae}',
      '.cmdk-foot{padding:10px 14px;font-size:12.5px;color:#9fc7ae;border-top:1px solid #1f4030}',
      '.cmdk-btn{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:9998;background:#050a07;color:#eafff2;border:1px solid #2ee59d;border-radius:999px;padding:10px 16px;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 4px 18px rgba(0,0,0,.35)}'
    ] .join('') + 'body{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}';
    document.head.appendChild(s);
  }
  function score(q, it) {
    var name = it.name.toLowerCase(), cat = it.cat.toLowerCase();
    if (!q) return 1;
    if (name.startsWith(q)) return 100;
    if (name.includes(q)) return 80;
    var words = q.split(/\s+/).filter(Boolean);
    if (words.every(function (w) { return name.includes(w) || cat.includes(w); })) return 60;
    var i = 0; for (var c = 0; c < name.length && i < q.length; c++) if (name[c] === q[i]) i++;
    return i === q.length ? 30 : 0;
  }
  function render() {
    var q = input.value.trim().toLowerCase();
    items = index.map(function (it) { return { it: it, s: score(q, it) }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s || a.it.name.localeCompare(b.it.name); })
      .slice(0, 30).map(function (x) { return x.it; });
    sel = 0;
    list.innerHTML = items.length ? '' : '<li class="cmdk-item">No match — try fewer words.</li>';
    items.forEach(function (it, i) {
      var li = document.createElement('li');
      li.className = 'cmdk-item'; li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', i === sel ? 'true' : 'false');
      var n = document.createElement('span'); n.className = 'cmdk-name'; n.textContent = it.name;
      var c = document.createElement('span'); c.className = 'cmdk-cat'; c.textContent = it.cat;
      li.append(n, c);
      li.addEventListener('click', function () { go(it); });
      list.appendChild(li);
    });
  }
  function paint() {
    Array.prototype.forEach.call(list.children, function (li, i) {
      li.setAttribute('aria-selected', i === sel ? 'true' : 'false');
      if (i === sel) li.scrollIntoView({ block: 'nearest' });
    });
  }
  function go(it) { close(); window.location.href = it.url; }
  function close() { if (overlay) { overlay.remove(); overlay = null; } }
  function open() {
    css();
    var build = function () {
      overlay = document.createElement('div'); overlay.className = 'cmdk-overlay';
      overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-label', 'Search all tools');
      var box = document.createElement('div'); box.className = 'cmdk-box';
      input = document.createElement('input'); input.className = 'cmdk-input';
      input.placeholder = 'Search 427 tools, games and Jewish tools…';
      input.setAttribute('aria-label', 'Search all tools');
      list = document.createElement('ul'); list.className = 'cmdk-list'; list.setAttribute('role', 'listbox');
      var foot = document.createElement('div'); foot.className = 'cmdk-foot';
      foot.textContent = '↑↓ move · Enter open · Esc close · Search runs on your device only — nothing is uploaded.';
      box.append(input, list, foot); overlay.appendChild(box); document.body.appendChild(overlay);
      input.addEventListener('input', render);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, items.length - 1); paint(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); paint(); }
        else if (e.key === 'Enter' && items[sel]) go(items[sel]);
        else if (e.key === 'Escape') close();
      });
      overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
      render(); input.focus();
    };
    if (index) build();
    else import('./palette-index.js?v=1.73.0').then(function (m) { index = m.PALETTE_INDEX; build(); })
      .catch(function () { /* palette is an enhancement; page search still works */ });
  }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); overlay ? close() : open(); }
  });
  function button() {
    css();
    var b = document.createElement('button'); b.className = 'cmdk-btn'; b.type = 'button';
    b.textContent = 'Search all'; b.setAttribute('aria-label', 'Search all tools (Control K)');
    b.addEventListener('click', open); document.body.appendChild(b);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', button); else button();
  window.LazerCommandPalette = { open: open, close: close };
})();
