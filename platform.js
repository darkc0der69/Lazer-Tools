/* LAZER platform: privacy centre, help/shortcuts, site-wide file-drop
   recommendations. Fully local; no network, no tracking. */
(function () {
  'use strict';
  var INTERNET_TOOLS = [
    { name: 'Email OSINT & Domain/Gravatar Pivot', note: 'Only when you tap a pivot link or load a Gravatar image — that request goes to the site you chose.' },
    { name: 'DNS / domain pivot links', note: 'Links open the resolver/lookup site you tap; nothing is sent until you tap.' },
    { name: 'Currency converter', note: 'Rates are typed in by you (editable examples) — no live rate fetching.' }
  ];
  var DROP_RULES = [
    [/\.pdf$/i, 'PDF', [['PDF Merger & Splitter', './#pdf-merger-splitter-and-page-extractor']]],
    [/\.(png|jpe?g|webp|gif|svg|heic)$/i, 'Image', [['Image Compressor', './#image-compressor'], ['Background Remover', './#manual-background-remover-and-cutout'], ['Photo GPS & EXIF', './#exif-forensics']]],
    [/\.(mp3|wav|ogg|m4a|flac)$/i, 'Audio', [['Audio tools', './?cat=I']]],
    [/\.(mp4|webm|mov|mkv)$/i, 'Video', [['Video Compressor', './#video-compressor-target-size-and-quality-slider'], ['Video tools', './?cat=H']]],
    [/\.(csv|tsv)$/i, 'Spreadsheet data', [['CSV tools', './?cat=C']]],
    [/\.(docx)$/i, 'Word document', [['DOCX Text Extractor', './#docx-text-extractor']]],
    [/\.(xlsx)$/i, 'Excel workbook', [['XLSX to CSV', './#xlsx-to-csv-extractor']]],
    [/\.(zip)$/i, 'Archive', [['File tools', './?cat=C']]],
    [/\.(txt|md|json|xml|ya?ml)$/i, 'Text/data', [['Text tools', './?cat=A'], ['Developer tools', './?cat=D']]]
  ];
  function recommend(name) {
    for (var i = 0; i < DROP_RULES.length; i++) {
      if (DROP_RULES[i][0].test(name || '')) return { kind: DROP_RULES[i][1], tools: DROP_RULES[i][2] };
    }
    return { kind: 'File', tools: [['Open a file in Tools', './']] };
  }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  var overlay = null;
  function close() { if (overlay) { overlay.remove(); overlay = null; } }
  function show(title, html) {
    close();
    overlay = document.createElement('div');
    overlay.className = 'plat-overlay'; overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-label', title);
    overlay.innerHTML = '<div class="plat-box"><div class="plat-head"><h2>' + esc(title) + '</h2>' +
      '<button type="button" class="plat-close" aria-label="Close">✕</button></div><div class="plat-body">' + html + '</div></div>';
    document.body.appendChild(overlay);
    overlay.querySelector('.plat-close').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    overlay.querySelector('.plat-close').focus();
  }
  function privacyHtml() {
    return '<p><strong>Everything runs on your device.</strong> Tools, games and Jewish tools process files and text locally in your browser. Nothing is uploaded, there are no accounts, no cookies for tracking, and no analytics.</p>' +
      '<h3>🌐 The only internet touches (opt-in, on tap)</h3><ul>' +
      INTERNET_TOOLS.map(function (t) { return '<li><strong>' + esc(t.name) + '</strong> — ' + esc(t.note) + '</li>'; }).join('') + '</ul>' +
      '<h3>Stored on this device only</h3><p>Favourites ❤️, recent items, scores, settings, presets, minyan times and the offline pack live in your browser storage on this device. Clearing site data removes them — the site warns you first and offers a backup export.</p>' +
      '<h3>Offline</h3><p>After “Download for offline use”, the site works with no connection. Updates are offered with an Update button, never forced.</p>';
  }
  function helpHtml() {
    return '<h3>Keyboard shortcuts</h3><ul>' +
      '<li><kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> — search everything</li>' +
      '<li><kbd>/</kbd> — jump to search on a hub</li>' +
      '<li><kbd>↑</kbd><kbd>↓</kbd> + <kbd>Enter</kbd> — move and open in search</li>' +
      '<li><kbd>Esc</kbd> — close menus and dialogs</li></ul>' +
      '<h3>Finding things</h3><p>Browse by category on each hub, search inside a category, tap ❤️ to favourite, and check Recommended, New &amp; updated, bundles and Hidden gems shelves. Drag a file onto any page for tool recommendations.</p>' +
      '<h3>Presets</h3><p>In a tool, “Save preset” remembers its settings on this device; load or delete presets any time.</p>' +
      '<h3>Phone &amp; PC</h3><p>Layouts adapt from small phones to desktop; swipe shelves on touch, use arrows or scroll on PC.</p>';
  }
  function buildFeedback(type, message, page, version) {
    var kind = type === 'bug' ? 'Bug report' : type === 'idea' ? 'Idea' : 'Feedback';
    return { kind: kind, title: '[' + kind + '] vorhand.co.uk',
      body: kind + '\n\n' + String(message || '').trim() + '\n\n---\nPage: ' + (page || '') + '\nVersion: ' + (version || '') };
  }
  function feedbackLinks(type, message, page, version) {
    var f = buildFeedback(type, message, page, version);
    return { text: f.title + '\n\n' + f.body,
      mailto: 'mailto:vorhandlazer@gmail.com?subject=' + encodeURIComponent(f.title) + '&body=' + encodeURIComponent(f.body),
      github: 'https://github.com/darkc0der69/lazer-tools/issues/new?title=' + encodeURIComponent(f.title) + '&body=' + encodeURIComponent(f.body) };
  }
  function feedbackHtml() {
    var page = location.pathname + location.hash;
    var version = (document.querySelector('meta[name="version"]') || {}).content || '';
    return '<p>Tell us about a bug, an idea, or anything else. <strong>Nothing is sent automatically</strong> — you choose Copy, Email or GitHub, and review before sending. No tracking.</p>' +
      '<form class="plat-form" id="plat-feedback-form">' +
      '<label for="plat-fb-type">Type</label><select id="plat-fb-type"><option value="bug">🐞 Bug</option><option value="idea">💡 Idea</option><option value="feedback">💬 Feedback</option></select>' +
      '<label for="plat-fb-msg">Your message</label><textarea id="plat-fb-msg" rows="6" required placeholder="What happened, or what would you like?"></textarea>' +
      '<p class="plat-meta">Page: ' + esc(page) + (version ? ' · Version: ' + esc(version) : '') + ' (added automatically)</p>' +
      '<div class="plat-actions"><button type="button" data-fb="copy">📋 Copy</button>' +
      '<button type="button" data-fb="email">✉️ Email</button>' +
      '<button type="button" data-fb="github">🐙 GitHub issue</button></div>' +
      '<p class="plat-status" role="status" aria-live="polite"></p></form>';
  }
  function openFeedback() {
    show('💬 Submit feedback / bug / idea', feedbackHtml());
    var box = overlay.querySelector('.plat-box');
    box.setAttribute('aria-modal', 'true');
    var msg = box.querySelector('#plat-fb-msg'); if (msg) msg.focus();
    box.querySelector('#plat-feedback-form').addEventListener('click', function (e) {
      var b = e.target.closest('[data-fb]'); if (!b) return;
      var type = box.querySelector('#plat-fb-type').value;
      var text = msg.value.trim();
      var status = box.querySelector('.plat-status');
      if (!text) { status.textContent = 'Please write a message first.'; msg.focus(); return; }
      var version = (document.querySelector('meta[name="version"]') || {}).content || '';
      var links = feedbackLinks(type, text, location.pathname + location.hash, version);
      if (b.dataset.fb === 'copy') {
        var done = function () { status.textContent = 'Copied — paste it anywhere to send.'; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(links.text).then(done, function () { status.textContent = links.text; });
        else status.textContent = links.text;
      } else if (b.dataset.fb === 'email') location.href = links.mailto;
      else window.open(links.github, '_blank', 'noopener');
    });
  }
  function css() {
    if (document.getElementById('plat-css')) return;
    var s = document.createElement('style'); s.id = 'plat-css';
    s.textContent = '.plat-overlay{position:fixed;inset:0;z-index:9997;background:rgba(2,6,12,.72);display:flex;align-items:flex-start;justify-content:center;padding:6vh 12px 12px;box-sizing:border-box}' +
      '.plat-box{width:min(640px,100%);max-height:86dvh;overflow:auto;background:var(--surface,#050a07);color:inherit;border:1px solid rgba(127,160,140,.35);border-radius:16px;padding:18px;box-sizing:border-box}' +
      '.plat-head{display:flex;justify-content:space-between;align-items:center;gap:12px}.plat-head h2{margin:0;font-size:1.25rem}' +
      '.plat-close{min-width:44px;min-height:44px;border-radius:12px;background:transparent;color:inherit;border:1px solid rgba(127,160,140,.4);cursor:pointer}' +
      '.plat-body{line-height:1.55}.plat-body kbd{border:1px solid rgba(127,160,140,.5);border-bottom-width:2px;border-radius:6px;padding:0 6px}' +
      '.plat-links{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;padding:18px 12px calc(18px + env(safe-area-inset-bottom,0px))}' +
      '.plat-links button{min-height:44px;border-radius:999px;padding:10px 16px;background:transparent;color:inherit;border:1px solid rgba(127,160,140,.45);cursor:pointer;font:inherit}' +
      '.plat-form{display:grid;gap:8px}.plat-form label{font-weight:700}.plat-form select,.plat-form textarea{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid rgba(127,160,140,.45);background:transparent;color:inherit;font:inherit}' +
      '.plat-actions{display:flex;flex-wrap:wrap;gap:10px}.plat-actions button{min-height:44px;border-radius:999px;padding:10px 16px;background:transparent;color:inherit;border:1px solid rgba(127,160,140,.45);cursor:pointer;font:inherit}.plat-meta{opacity:.75;font-size:.9rem}' +
      '.plat-drop{position:fixed;inset:10px;z-index:9996;border:2px dashed #2ee59d;border-radius:20px;display:grid;place-items:center;background:rgba(2,10,6,.55);color:#eafff3;font-size:1.2rem;font-weight:700;pointer-events:none;text-align:center;padding:20px;box-sizing:border-box}';
    document.head.appendChild(s);
  }
  function init() {
    css();
    var bar = document.createElement('div'); bar.className = 'plat-links';
    bar.innerHTML = '<button type="button" data-plat="privacy">🔒 Privacy centre</button>' +
      '<button type="button" data-plat="help">⌨️ Help &amp; shortcuts</button>' +
      '<button type="button" data-plat="feedback">💬 Submit feedback / bug / idea</button>';
    document.body.appendChild(bar);
    var nav = document.querySelector('.u-nav');
    if (nav && !nav.querySelector('[data-plat="feedback"]')) {
      var fb = document.createElement('button');
      fb.type = 'button'; fb.className = 'u-nav-btn'; fb.dataset.plat = 'feedback';
      fb.textContent = '💬 Submit feedback / bug / idea';
      fb.addEventListener('click', openFeedback);
      nav.appendChild(fb);
    }
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-plat]'); if (!b) return;
      if (b.dataset.plat === 'privacy') show('🔒 Privacy centre', privacyHtml());
      else if (b.dataset.plat === 'feedback') openFeedback();
      else show('⌨️ Help & shortcuts', helpHtml());
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    // Site-wide file drop: Tools page has its own picker; elsewhere
    // recommend the right tools (file never leaves the device).
    var dropEl = null;
    document.addEventListener('dragover', function (e) {
      if (!e.dataTransfer || ![].includes.call(e.dataTransfer.types || [], 'Files')) return;
      e.preventDefault();
      if (!dropEl) { dropEl = document.createElement('div'); dropEl.className = 'plat-drop'; dropEl.textContent = 'Drop file — we will recommend the right tool (stays on your device)'; document.body.appendChild(dropEl); }
    });
    document.addEventListener('dragleave', function (e) { if (!e.relatedTarget && dropEl) { dropEl.remove(); dropEl = null; } });
    document.addEventListener('drop', function (e) {
      if (dropEl) { dropEl.remove(); dropEl = null; }
      var files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      if (/\/tools/.test(location.pathname)) return; // tools picker handles it
      e.preventDefault();
      var f = files[0]; var rec = recommend(f.name);
      show('📂 ' + rec.kind + ' file', '<p><strong>' + esc(f.name) + '</strong> — recommended tools:</p><ul>' +
        rec.tools.map(function (t) { return '<li><a href="' + t[1] + '">' + esc(t[0]) + '</a></li>'; }).join('') +
        '</ul><p>Open the tool, then drop or pick the file there. It never leaves your device.</p>');
    });
  }
  var api = { recommend: recommend, INTERNET_TOOLS: INTERNET_TOOLS, privacyHtml: privacyHtml, helpHtml: helpHtml, buildFeedback: buildFeedback, feedbackLinks: feedbackLinks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  }
})();
