/* LAZER featured shelves — v1.73.0. Netflix/Google-Play style swipeable
 * card rows for the gateway front and the Tools/Games/Jewish hubs.
 * Curated cards deep-link straight to a tool/game; the personal row is
 * built from local pins/recent only. No tracking, no network. */
(function () {
  'use strict';

  var TOOLS = [
    ['manual-background-remover-and-cutout', '✂️', 'Background Remover', 'Cut out a photo by hand — soft brushes, transparent PNG.', 'POPULAR'],
    ['pdf-merger-splitter-and-page-extractor', '📄', 'PDF Merger & Splitter', 'Join, split and pull pages out of PDFs. No uploads.', 'POPULAR'],
    ['link-cleaner-and-local-shortener', '🧹', 'Link Cleaner', 'Strip tracking junk out of any link before you share it.', 'POPULAR'],
    ['image-compressor', '🗜️', 'Image Compressor', 'Shrink photos and convert JPG, WebP or PNG locally.', 'POPULAR'],
    ['qr-barcode-generator', '🔲', 'QR Code Generator', 'QR codes and barcodes for links, Wi-Fi and text.', 'POPULAR'],
    ['password-generator', '🗝️', 'Password Generator', 'Strong passwords and passphrases with entropy check.', 'SECURITY'],
    ['yes-no-maybe-decision-button', '🎲', 'Yes / No / Maybe', 'One big button. It decides so you do not have to.', 'FUN'],
    ['basic-timer-and-stopwatch', '⏱️', 'Timer & Stopwatch', 'Big-button kitchen timer that rings properly.', 'EVERYDAY'],
    ['video-compressor-target-size-and-quality-slider', '📦', 'Video Compressor', 'Shrink a video to a target size, right in the browser.', 'MEDIA'],
    ['exif-forensics', '📌', 'Photo GPS & EXIF', 'See where a photo was taken — and strip it out.', 'OSINT'],
    ['drawing-board-whiteboard', '🖌️', 'Drawing Board', 'Sketch, annotate and export a PNG in seconds.', 'CREATE'],
    ['emoji-and-symbol-picker', '😀', 'Emoji Picker', 'Search every emoji and symbol, tap to copy.', 'CREATE']
  ].map(function (x) {
    return { id: x[0], icon: x[1], title: x[2], line: x[3], tag: x[4], accent: 'tools', cta: 'Open tool', href: './#' + x[0] };
  });

  var GAMES = [
    ['snake', '🐍', 'Snake', 'Eat, grow, do not bite yourself.', 'CLASSIC', '1P · Phone & PC · Swipe/keyboard'],
    ['flappy', '🐦', 'Flappy Flight', 'Tap to flap through the gaps.', 'ARCADE', '1P · Phone & PC · Touch/keyboard'],
    ['maze-muncher', '🟡', 'Maze Muncher', 'Eat every pellet, dodge the ghosts.', 'ARCADE', '1P · Phone & PC · Swipe/keyboard'],
    ['chess', '♞', 'Chess', 'Full legal chess for two humans.', '2-PLAYER', '2P pass-and-play · Phone & PC · Touch/mouse'],
    ['game-2048', '🔢', '2048', 'Slide, merge, chase the 2048 tile.', 'PUZZLE', '1P · Phone & PC · Swipe/keyboard'],
    ['dino-runner', '🦖', 'Dino Runner', 'Jump cacti, duck birds, day turns to night.', 'ARCADE', '1P · Phone & PC · Touch/keyboard'],
    ['space-invaders', '👾', 'Space Invaders', 'Blast the formation before it lands.', 'ARCADE', '1P · Phone & PC · Touch/keyboard'],
    ['connect-four', '🟠', 'Connect Four', 'Four in a row wins. Pass and play.', '2-PLAYER', '2P pass-and-play · Phone & PC · Touch/mouse'],
    ['word-guess', '🟩', '5-Letter Word Guess', 'Six tries to find the hidden word.', 'WORD', '1P · Phone & PC · Keyboard'],
    ['klondike', '♠️', 'Solitaire', 'Klondike patience, tap to move.', 'CARDS', '1P · Phone & PC · Touch/mouse'],
    ['sudoku', '9️⃣', 'Sudoku', 'Fresh puzzles with a unique solution.', 'PUZZLE', '1P · Phone & PC · Touch/mouse'],
    ['noughts-crosses', '❌', 'Noughts & Crosses', 'Two humans, one grid, three in a row.', '2-PLAYER', '2P pass-and-play · Phone & PC · Touch/mouse'],
    ['air-hockey', '🥅', 'Air Hockey', 'Two mallets, one puck, first to seven.', '2-PLAYER', '2P same screen · Phone · Two-finger touch'],
    ['pong', '🏓', 'Pong', 'Bat and ball, first to seven.', '2-PLAYER', '1P/2P same screen · Phone & PC · Touch/keyboard'],
    ['checkers', '🔴', 'Checkers', 'Jump every opposing piece.', '2-PLAYER', '2P pass-and-play · Phone & PC · Touch/mouse'],
    ['reversi', '⚫', 'Reversi', 'Flip the board your way.', '2-PLAYER', '2P pass-and-play · Phone & PC · Touch/mouse']
  ].map(function (x) {
    return { id: x[0], icon: x[1], title: x[2], line: x[3], tag: x[4], labels: x[5], accent: 'games', cta: 'Play now', href: 'https://www.vorhand.co.uk/games#play=' + x[0] };
  });

  var JEWISH = [
    ['siddur-reader', '📖', 'Siddur Reader', 'Shacharit, Mincha and Maariv in Hebrew and English.', 'DAVEN'],
    ['zmanim-calculator', '🌅', 'Zmanim Calculator', 'Every halachic time today, opinions labelled.', 'ZMANIM'],
    ['candle-lighting', '🕯️', 'Candle Lighting', 'This Friday and the coming weeks, your custom.', 'SHABBAT'],
    ['minyan-helper', '👥', 'Minyan Helper', 'Your shul times with a next-minyan countdown.', 'MINYAN'],
    ['sefirat-haomer', '🌾', 'Sefirat HaOmer', 'Tonight’s count in Hebrew and English.', 'OMER'],
    ['gematria-calculator', '🔢', 'Gematria Calculator', 'Word values with a letter-by-letter breakdown.', 'HEBREW'],
    ['birkat-hamazon', '🍞', 'Birkat HaMazon', 'Bentching with zimun, section by section.', 'DAVEN'],
    ['hebrew-date-converter', '📅', 'Hebrew Date Converter', 'Gregorian to Hebrew and back, sunset-aware.', 'CALENDAR'],
    ['shabbat-countdown', '⏳', 'Shabbat Countdown', 'Live countdown to candles and to havdalah.', 'SHABBAT'],
    ['tehillim-reader-and-tracker', '🎵', 'Tehillim Tracker', 'Chapters 1–150, daily portions, your progress.', 'TEHILLIM'],
    ['hebrew-keyboard', '⌨️', 'Hebrew Keyboard', 'Type Hebrew with nikud on any device.', 'HEBREW'],
    ['parashat-hashavua', '📜', 'Parashat HaShavua', 'This week’s parasha and the coming weeks.', 'CALENDAR']
  ].map(function (x) {
    return { id: x[0], icon: x[1], title: x[2], line: x[3], tag: x[4], accent: 'jewish', cta: 'Open', href: 'https://www.vorhand.co.uk/jewish#tool=' + x[0] };
  });


  function bundleItem(icon, title, line, accent, href) {
    return { icon: icon, title: title, line: line, tag: accent.toUpperCase(), accent: accent, href: href };
  }
  function pick(list, ids) {
    return ids.map(function (id) { return list.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
  }
  // Curated cross-category bundles. Every item is a real deep link;
  // tapping a bundle opens its list under the shelf (no fake store).
  var BUNDLES = [
    { id: 'bundle-creator', title: 'Creator bundle', sub: 'Make, cut out and share', badge: '🔥 Hot', accent: 'tools',
      items: pick(TOOLS, ['manual-background-remover-and-cutout', 'image-compressor', 'drawing-board-whiteboard',
        'emoji-and-symbol-picker', 'video-compressor-target-size-and-quality-slider', 'pdf-merger-splitter-and-page-extractor']) },
    { id: 'bundle-privacy', title: 'Privacy bundle', sub: 'Clean links, strip data, lock text', badge: '🛡️ Privacy', accent: 'tools',
      items: pick(TOOLS, ['link-cleaner-and-local-shortener', 'password-generator', 'exif-forensics']).concat([
        bundleItem('🧹', 'EXIF Stripper', 'Remove photo location and metadata.', 'tools', './#exif-metadata-viewer-and-stripper'),
        bundleItem('🔐', 'Text Encryptor', 'AES-GCM encryption in your browser.', 'tools', './#client-side-aes-gcm-text-encryptor-decryptor'),
        bundleItem('🕵️', 'Privacy Check', 'See what your browser reveals.', 'tools', './#browser-privacy-and-fingerprint-exposure-check')
      ]) },
    { id: 'bundle-shabbat', title: 'Shabbat bundle', sub: 'Candles to havdalah, sorted', badge: '🔥 Hot', accent: 'jewish',
      items: pick(JEWISH, ['candle-lighting', 'shabbat-countdown', 'zmanim-calculator', 'siddur-reader']).concat([
        bundleItem('🌙', 'Havdalah', 'Motzei Shabbat times and blessings.', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=havdalah'),
        bundleItem('✅', 'Pre-Shabbat Checklist', 'Everything ready before candles.', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=pre-shabbat-checklist')
      ]) },
    { id: 'bundle-two-player', title: '2-player bundle', sub: 'Pass and play together', badge: '🔥 Hot', accent: 'games',
      items: pick(GAMES, ['chess', 'connect-four', 'noughts-crosses']).concat([
        bundleItem('🏓', 'Pong', '1P/2P same screen · Phone & PC · Touch/keyboard', 'games', 'https://www.vorhand.co.uk/games#play=pong'),
        bundleItem('🎯', 'Tank Duel', 'Aim, fire, first to five.', 'games', 'https://www.vorhand.co.uk/games#play=tank-duel'),
        bundleItem('🏒', 'Air Hockey', '2P same screen · Phone · Two-finger touch', 'games', 'https://www.vorhand.co.uk/games#play=air-hockey')
      ]) },
    { id: 'bundle-arcade', title: 'Arcade bundle', sub: 'Instant classics', badge: '🕹️ Arcade', accent: 'games',
      items: pick(GAMES, ['snake', 'flappy', 'maze-muncher', 'dino-runner', 'space-invaders']).concat([
        bundleItem('🧱', 'Brick Breaker', 'Bounce, break every brick.', 'games', 'https://www.vorhand.co.uk/games#play=breakout')
      ]) },
    { id: 'bundle-study', title: 'Study bundle', sub: 'Learn a little every day', badge: '🎓 Study', accent: 'jewish',
      items: pick(JEWISH, ['tehillim-reader-and-tracker', 'parashat-hashavua', 'gematria-calculator', 'hebrew-keyboard']).concat([
        bundleItem('🃏', 'Hebrew Flashcards', 'Vocabulary practice that sticks.', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=hebrew-vocabulary-flashcards'),
        bundleItem('❓', 'Parasha Quiz', 'Questions on the weekly portion.', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=parasha-quiz')
      ]) },
    { id: 'bundle-everyday', title: 'Everyday bundle', sub: 'The handy ones', badge: '✨ Handy', accent: 'tools',
      items: pick(TOOLS, ['basic-timer-and-stopwatch', 'yes-no-maybe-decision-button', 'qr-barcode-generator',
        'pdf-merger-splitter-and-page-extractor', 'image-compressor', 'link-cleaner-and-local-shortener']) },
    { id: 'bundle-daven', title: 'Daven bundle', sub: 'Prayers and minyan times', badge: '📖 Daven', accent: 'jewish',
      items: pick(JEWISH, ['siddur-reader', 'birkat-hamazon', 'minyan-helper', 'zmanim-calculator', 'tehillim-reader-and-tracker']).concat([
        bundleItem('⏰', 'Next Minyan', 'Countdown to your next minyan.', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=next-minyan')
      ]) }
  ];
  function bundleShelf(title, sub, ids) {
    return { title: title, sub: sub, variant: 'bundles',
      items: ids.map(function (id) { return BUNDLES.filter(function (b) { return b.id === id; })[0]; }).filter(Boolean) };
  }


  // Hidden gems: lesser-known but genuinely useful picks, ranked in
  // swipeable columns. The line under each name is an honest category /
  // use note — never invented star ratings or download counts.
  function gem(icon, title, line, accent, href) {
    return { icon: icon, title: title, line: line, tag: accent.toUpperCase(), accent: accent, href: href };
  }
  var HIDDEN_GEMS = {
    tools: [
      gem('🪄', 'Magic-lite Decoder', 'Tools · Unwrap layered encodings', 'tools', './#layered-encoding-detector-magic-lite'),
      gem('🧙', 'File Magic Inspector', 'Tools · What is this file really?', 'tools', './#file-magic-bytes-and-header-signature-inspector'),
      gem('👻', 'Unicode Inspector', 'Tools · Spot invisible characters', 'tools', './#unicode-inspector'),
      gem('⚖️', 'Unit Price Compare', 'Tools · Which pack is cheaper?', 'tools', './#unit-price-comparison-calculator'),
      gem('📝', 'DOCX Text Extractor', 'Tools · Pull text out of Word files', 'tools', './#docx-text-extractor'),
      gem('📗', 'XLSX to CSV', 'Tools · Spreadsheet rows, freed', 'tools', './#xlsx-to-csv-extractor'),
      gem('📇', 'Markdown Table Builder', 'Tools · Paste rows, copy a table', 'tools', './#markdown-table-builder'),
      gem('🪟', 'Image Grid Splitter', 'Tools · Slice one image into tiles', 'tools', './#image-grid-splitter'),
      gem('🗨️', 'Text-to-Speech Reader', 'Tools · Have any text read aloud', 'tools', './#text-to-speech-reader'),
      gem('🗂️', 'List Sorter & Deduper', 'Tools · Tidy any list in seconds', 'tools', './#list-sorter'),
      gem('🧑', 'Username Generator', 'Tools · Fresh handles on tap', 'tools', './#username-and-name-generator'),
      gem('⚡', 'Reaction Time Test', 'Tools · How fast are you really?', 'tools', './#reaction-time-test')
    ],
    games: [
      gem('🖼️', 'Nonogram', 'Games · Picture logic puzzles', 'games', 'https://www.vorhand.co.uk/games#play=nonogram'),
      gem('💡', 'Lights Out', 'Games · One tap flips the neighbours', 'games', 'https://www.vorhand.co.uk/games#play=lights-out'),
      gem('🎛️', 'Mastermind', 'Games · Crack the colour code', 'games', 'https://www.vorhand.co.uk/games#play=mastermind'),
      gem('🗼', 'Tower of Hanoi', 'Games · The classic disc puzzle', 'games', 'https://www.vorhand.co.uk/games#play=tower-hanoi'),
      gem('⚫', 'Reversi', '2P pass-and-play · Phone & PC · Touch/mouse', 'games', 'https://www.vorhand.co.uk/games#play=reversi'),
      gem('⚪', 'Gomoku', 'Games · Five in a row wins', 'games', 'https://www.vorhand.co.uk/games#play=gomoku'),
      gem('🔀', 'Anagram Unscramble', 'Games · Untangle the letters', 'games', 'https://www.vorhand.co.uk/games#play=anagram'),
      gem('☄️', 'Asteroids', 'Games · Blast the rocks, dodge debris', 'games', 'https://www.vorhand.co.uk/games#play=asteroids'),
      gem('🎵', 'Simon Says', 'Games · Repeat the growing pattern', 'games', 'https://www.vorhand.co.uk/games#play=simon-says'),
      gem('🧩', 'Sliding 15-Puzzle', 'Games · Order the tiles', 'games', 'https://www.vorhand.co.uk/games#play=sliding-15'),
      gem('💣', 'Minesweeper', 'Games · Logic, not luck', 'games', 'https://www.vorhand.co.uk/games#play=minesweeper'),
      gem('🎴', 'Memory Match', 'Games · Find every pair', 'games', 'https://www.vorhand.co.uk/games#play=memory-match')
    ],
    jewish: [
      gem('🧭', 'Brachot Finder', 'Jewish · The right bracha, fast', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=brachot-finder'),
      gem('🔤', 'Nikud Stripper', 'Jewish · Clean Hebrew text', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=nikud-stripper'),
      gem('🕯️', 'Yahrzeit Calculator', 'Jewish · Dates that matter', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=yahrzeit-calculator'),
      gem('⏲️', 'Kosher Waiting Timers', 'Jewish · Meat and milk, timed', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=kosher-waiting-timers'),
      gem('📜', 'Shoresh Inspector', 'Jewish · Roots of Hebrew words', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=shoresh-inspector'),
      gem('🌙', 'Molad & Kiddush Levana', 'Jewish · Moon times and window', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=molad-and-kiddush-levana'),
      gem('✡️', 'Hebrew Numerals', 'Jewish · Numbers in letters', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=hebrew-numerals'),
      gem('🍞', 'Challah Hafrasha', 'Jewish · Taking challah, guided', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=challah-hafrasha'),
      gem('📅', 'Hebrew Month Calendar', 'Jewish · The month at a glance', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=hebrew-month-calendar'),
      gem('🪧', 'Shul Notice Generator', 'Jewish · Notices in seconds', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=shul-notice-generator'),
      gem('💬', 'Minyan Message Composer', 'Jewish · Round up your minyan', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=minyan-message-composer'),
      gem('🔁', 'Atbash & Albam', 'Jewish · Hebrew letter ciphers', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=atbash-and-albam')
    ]
  };
  // Gateway mixes the three lists, interleaved so every column is varied.
  HIDDEN_GEMS.all = [];
  for (var gi = 0; gi < 4; gi++) {
    HIDDEN_GEMS.all.push(HIDDEN_GEMS.tools[gi], HIDDEN_GEMS.games[gi], HIDDEN_GEMS.jewish[gi]);
  }
  function gemsShelf(title, sub, items) {
    return { title: title, sub: sub, variant: 'gems', items: items };
  }

  var SHELVES = {
    'popular-tools': { title: 'Recommended for you', sub: 'Popular tools people actually reach for', items: TOOLS },
    'popular-games': { title: 'Popular games', sub: 'Instant classics, no downloads', items: GAMES },
    'jewish-highlights': { title: 'Jewish Tools highlights', sub: 'Siddur, zmanim, minyan and more', items: JEWISH },
    'tools-media': {
      title: 'Media & files', sub: 'Shrink, cut out, convert and clean', variant: 'small',
      items: TOOLS.filter(function (x) {
        return ['manual-background-remover-and-cutout', 'image-compressor', 'video-compressor-target-size-and-quality-slider',
          'pdf-merger-splitter-and-page-extractor', 'link-cleaner-and-local-shortener', 'exif-forensics'].indexOf(x.id) >= 0;
      })
    },
    'games-two-player': {
      title: 'Two-player battles', sub: 'Pass and play on one device', variant: 'small',
      items: GAMES.filter(function (x) { return x.tag === '2-PLAYER'; })
    },
    'jewish-shabbat': {
      title: 'Shabbat & calendar', sub: 'Candles, countdowns and dates', variant: 'small',
      items: JEWISH.filter(function (x) {
        return ['candle-lighting', 'shabbat-countdown', 'hebrew-date-converter', 'parashat-hashavua',
          'zmanim-calculator', 'sefirat-haomer'].indexOf(x.id) >= 0;
      })
    },
    'recommended-bundles': bundleShelf('Recommended bundles', 'Curated picks that belong together',
      ['bundle-creator', 'bundle-privacy', 'bundle-shabbat', 'bundle-two-player', 'bundle-arcade', 'bundle-study', 'bundle-everyday', 'bundle-daven']),
    'tools-bundles': bundleShelf('Recommended bundles', 'Tool kits for real jobs',
      ['bundle-creator', 'bundle-privacy', 'bundle-everyday']),
    'games-bundles': bundleShelf('Recommended bundles', 'Game nights, sorted',
      ['bundle-two-player', 'bundle-arcade']),
    'jewish-bundles': bundleShelf('Recommended bundles', 'Shabbat, daven and study kits',
      ['bundle-shabbat', 'bundle-daven', 'bundle-study']),
    'new-updated': { title: 'New & updated', sub: 'Fresh additions across the site', variant: 'small', items: [
      gem('📲', 'Encrypted Note', 'Tools · New', 'tools', './#encrypted-note-aes'),
      gem('☄️', 'Moon & Telescope', 'Tools · New', 'tools', './#astronomy-moon-telescope'),
      gem('📠', 'ASCII Image', 'Tools · New', 'tools', './#ascii-image-converter'),
      gem('💳', 'Invoice Generator', 'Tools · New', 'tools', './#invoice-quote-receipt-generator'),
      gem('👾', 'Pixel Art Editor', 'Tools · New', 'tools', './#pixel-art-editor'),
      gem('🌄', 'Sunrise & Sunset', 'Tools · New', 'tools', './#sunrise-sunset-calculator'),
      gem('🖼️', 'Nonogram', 'Games · New', 'games', 'https://www.vorhand.co.uk/games#play=nonogram'),
      gem('🎛️', 'Mastermind', 'Games · New', 'games', 'https://www.vorhand.co.uk/games#play=mastermind'),
      gem('🃏', 'Hebrew Flashcards', 'Jewish · New', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=hebrew-vocabulary-flashcards'),
      gem('❓', 'Parasha Quiz', 'Jewish · New', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=parasha-quiz'),
      gem('💡', 'Lights Out', 'Games · New', 'games', 'https://www.vorhand.co.uk/games#play=lights-out'),
      gem('✅', 'Pre-Shabbat Checklist', 'Jewish · Updated', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=pre-shabbat-checklist'),
    ] },
    'tools-new': { title: 'New & updated', sub: 'Fresh tools, just added', variant: 'small', items: [] },
    'games-new': { title: 'New & updated', sub: 'Fresh games, just added', variant: 'small', items: [] },
    'jewish-new': { title: 'New & updated', sub: 'Fresh Jewish tools, just added', variant: 'small', items: [] },
    'hidden-gems': gemsShelf('Hidden gems', 'Lesser-known picks worth finding', HIDDEN_GEMS.all),
    'tools-gems': gemsShelf('Hidden gems', 'Useful tools most people miss', HIDDEN_GEMS.tools),
    'games-gems': gemsShelf('Hidden gems', 'Great games hiding in the list', HIDDEN_GEMS.games),
    'jewish-gems': gemsShelf('Hidden gems', 'Quietly brilliant Jewish tools', HIDDEN_GEMS.jewish),
    'browse-categories': {
      title: 'Browse by category', sub: 'Jump straight to a section', variant: 'categories',
      items: [
        { id: 'cat-tools-images', icon: '🖼️', title: 'Images & Color', line: '16 tools', tag: 'TOOLS', accent: 'tools', cta: 'Browse', href: './?cat=B' },
        { id: 'cat-tools-video', icon: '🎬', title: 'Video', line: '25 tools', tag: 'TOOLS', accent: 'tools', cta: 'Browse', href: './?cat=H' },
        { id: 'cat-games-arcade', icon: '🕹️', title: 'Arcade', line: '19 games', tag: 'GAMES', accent: 'games', cta: 'Browse', href: 'https://www.vorhand.co.uk/games?cat=Arcade' },
        { id: 'cat-games-board', icon: '♞', title: 'Board & 2P', line: '21 games', tag: 'GAMES', accent: 'games', cta: 'Browse', href: 'https://www.vorhand.co.uk/games?cat=Board%20%26%202P' },
        { id: 'cat-jewish-liturgy', icon: '📖', title: 'Liturgy & Brachot', line: '17 tools', tag: 'JEWISH', accent: 'jewish', cta: 'Browse', href: 'https://www.vorhand.co.uk/jewish?cat=A' },
        { id: 'cat-jewish-zmanim', icon: '🌅', title: 'Zmanim', line: '17 tools', tag: 'JEWISH', accent: 'jewish', cta: 'Browse', href: 'https://www.vorhand.co.uk/jewish?cat=B' },
        { id: 'cat-tools-security', icon: '🔐', title: 'Security & Crypto', line: '10 tools', tag: 'TOOLS', accent: 'tools', cta: 'Browse', href: './?cat=E' },
        { id: 'cat-tools-pdf', icon: '📄', title: 'PDFs & Files', line: '12 tools', tag: 'TOOLS', accent: 'tools', cta: 'Browse', href: './?cat=C' }
      ]
    },
    'tools-categories': {
      title: 'Browse by category', sub: 'Every tool category, tap to filter', variant: 'categories',
      items: [
        ['A','📝','Text & Lists','15 tools'],['B','🖼️','Images & Color','16 tools'],
        ['C','📄','PDFs & Files','12 tools'],['D','💻','Dev & Net','22 tools'],
        ['E','🔐','Security & Crypto','10 tools'],['F','💷','Finance & Math','14 tools'],
        ['G','🧰','Hardware & Random','12 tools'],['H','🎬','Video','25 tools'],
        ['I','🎧','Audio','15 tools'],['J','🌐','Network & Power','10 tools'],
        ['K','🔎','OSINT & Geo','15 tools'],['L','🕎','Siddur & Zmanim','20 tools'],
        ['M','✨','Extra Utilities','13 tools'],['N','🎨','Create & Extract','12 tools'],['O','🎓','Education','8 tools'],['Q','🔬','Science & RF','8 tools'],['R','🏡','Home & DIY','18 tools'],['P','✈️','Travel','10 tools'],['S','🧪','Specialist','12 tools'],['T','🕵️','Forensics & Android','12 tools'],['U','🎢','Simulators & Electronics','12 tools'],['V','🗾','Maps, Maths & Music','12 tools'],['W','♿','Access, Aviation & More','12 tools'],['X','🏠','Home, Life & Business','12 tools'],['Y','⛓️','Crypto, Science & Create','12 tools']
      ].map(function (x) { return { id: 'tools-cat-' + x[0], icon: x[1], title: x[2], line: x[3], tag: 'TOOLS', accent: 'tools', cta: 'Browse', href: './?cat=' + x[0] }; })
    },
    'games-categories': {
      title: 'Browse by category', sub: 'Every game category, tap to filter', variant: 'categories',
      items: [
        ['Arcade','🕹️','19 games'],['Board & 2P','♞','21 games'],['Logic','🧩','25 games'],
        ['Word & Quiz','🔤','15 games'],['Cards & Toys','🃏','20 games']
      ].map(function (x) { return { id: 'games-cat-' + x[0], icon: x[1], title: x[0], line: x[2], tag: 'GAMES', accent: 'games', cta: 'Browse', href: 'https://www.vorhand.co.uk/games?cat=' + encodeURIComponent(x[0]) }; })
    },
    'jewish-categories': {
      title: 'Browse by category', sub: 'Every Jewish category, tap to filter', variant: 'categories',
      items: [
        ['A','📖','Liturgy & Brachot','17 tools'],['B','🌅','Zmanim','17 tools'],
        ['C','👥','Minyan & Shul','10 tools'],['D','📅','Calendar & Dates','18 tools'],
        ['E','🔤','Hebrew Language','15 tools'],['F','🏠','Home & Shabbat','8 tools'],
        ['G','🎓','Learning & Community','15 tools']
      ].map(function (x) { return { id: 'jewish-cat-' + x[0], icon: x[1], title: x[2], line: x[3], tag: 'JEWISH', accent: 'jewish', cta: 'Browse', href: 'https://www.vorhand.co.uk/jewish?cat=' + x[0] }; })
    }

  };

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function bundleCardHtml(bundle) {
    var icons = bundle.items.slice(0, 4).map(function (item) {
      return '<span class="feat-bundle-icon" aria-hidden="true">' + esc(item.icon) + '</span>';
    }).join('');
    return '<button class="feat-card feat-bundle accent-' + esc(bundle.accent) + '" role="listitem" type="button" ' +
      'data-bundle="' + esc(bundle.id) + '" aria-expanded="false" aria-label="' +
      esc(bundle.title + ' — ' + bundle.sub + ', ' + bundle.items.length + ' included') + '">' +
      '<span class="feat-bundle-badge">' + esc(bundle.badge) + '</span>' +
      '<span class="feat-bundle-grid" aria-hidden="true">' + icons + '</span>' +
      '<span class="feat-card-title">' + esc(bundle.title) + '</span>' +
      '<span class="feat-card-meta">' + esc(bundle.sub) + ' · ' + bundle.items.length + ' included</span></button>';
  }

  // Hub shelves stay pure: Tools shelves tools only, Games games only,
  // Jewish Jewish only. Only the gateway mixes sections.
  SHELVES['tools-new'].items = SHELVES['new-updated'].items.filter(function (x) { return x.accent === 'tools'; });
  SHELVES['games-new'].items = SHELVES['new-updated'].items.filter(function (x) { return x.accent === 'games'; });
  SHELVES['jewish-new'].items = SHELVES['new-updated'].items.filter(function (x) { return x.accent === 'jewish'; })
    .concat([gem('📖', 'Siddur Reader', 'Jewish · Nusach Sefard Kiddush & Havdalah added', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=siddur-reader'),
      gem('🧭', 'Brachot Finder', 'Jewish · Chanukah & Purim brachot by nusach', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=brachot-finder'),
      gem('🕯️', 'Candle Lighting', 'Jewish · Sefard bracha included', 'jewish', 'https://www.vorhand.co.uk/jewish#tool=candle-lighting')]);

  function cardHtml(item) {
    if (item.items) return bundleCardHtml(item);
    var meta = item.labels || (item.line && /\d+ (tools|games)/.test(item.line) ? item.line : item.tag);
    return '<a class="feat-card accent-' + esc(item.accent) + '" role="listitem" href="' + esc(item.href) +
      '" aria-label="' + esc(item.title + ' — ' + item.line) + '" title="' + esc(item.line) + '">' +
      '<span class="feat-icon-tile" aria-hidden="true">' + esc(item.icon) + '</span>' +
      '<span class="feat-card-title">' + esc(item.title) + '</span>' +
      '<span class="feat-card-meta"><span class="feat-dot" aria-hidden="true">●</span> ' + esc(meta) + '</span></a>';
  }

  function gemsHtml(items) {
    var cols = [];
    for (var i = 0; i < items.length; i += 3) {
      var rows = items.slice(i, i + 3).map(function (item, j) {
        return '<a class="feat-gem accent-' + esc(item.accent) + '" role="listitem" href="' + esc(item.href) +
          '" aria-label="' + esc((i + j + 1) + '. ' + item.title + ' — ' + item.line) + '">' +
          '<span class="feat-gem-rank" aria-hidden="true">' + (i + j + 1) + '</span>' +
          '<span class="feat-gem-icon" aria-hidden="true">' + esc(item.icon) + '</span>' +
          '<span class="feat-gem-text"><strong>' + esc(item.title) + '</strong>' +
          '<small>' + esc(item.line) + '</small></span></a>';
      }).join('');
      cols.push('<div class="feat-gem-col">' + rows + '</div>');
    }
    return cols.join('');
  }

  // A normal mouse click moves only a few pixels. Shelf dragging
  // must not start (and must not capture the pointer) until the
  // movement is clearly a horizontal drag: capturing on pointerdown
  // retargets pointerup/click to the track, so the card link never
  // activates on desktop even though drag-to-new-tab still works.
  function shouldStartShelfDrag(dx, dy) {
    return Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy);
  }

  function shelfHtml(shelf) {
    return '<div class="feat-head"><div class="feat-head-text">' +
      '<h2 class="feat-title">' + esc(shelf.title) + '</h2>' +
      '<p class="feat-sub">' + esc(shelf.sub) + '</p></div></div>' +
      '<div class="feat-track' + (shelf.variant === 'gems' ? ' feat-track--gems' : '') +
      '" role="list" tabindex="0" aria-label="' + esc(shelf.title) + '">' +
      (shelf.variant === 'gems' ? gemsHtml(shelf.items) : shelf.items.map(cardHtml).join('')) + '</div>' +
      '<div class="feat-bundle-panel" data-bundle-panel hidden></div>' +
      '<div class="feat-progress" role="slider" tabindex="0" aria-label="Scroll ' + esc(shelf.title) +
      ' shelf" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">' +
      '<span class="feat-progress-thumb"></span></div>';
  }

  function wireShelf(root) {
    var track = root.querySelector('.feat-track');
    if (!track) return;
    var thumb = root.querySelector('.feat-progress-thumb');
    var progressBar = root.querySelector('.feat-progress');
    var max = 0, thumbW = 20, ticking = false;
    function measure() {
      max = Math.max(0, track.scrollWidth - track.clientWidth);
      thumbW = track.scrollWidth > 0 ? Math.max(12, (track.clientWidth / track.scrollWidth) * 100) : 100;
      if (thumb) thumb.style.width = thumbW + '%';
    }
    function progress() {
      ticking = false;
      var ratio = max > 0 ? track.scrollLeft / max : 0;
      if (thumb) thumb.style.transform = 'translate(' + (ratio * (100 - thumbW) / Math.max(thumbW, 1) * 100) + '%,-50%)';
      if (progressBar) progressBar.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    }
    function queueProgress() {
      if (!ticking) { ticking = true; window.requestAnimationFrame(progress); }
    }
    // Green progress bar is the shelf scrollbar: click anywhere on
    // it to jump, drag thumb/track to scroll (mouse + touch), or
    // focus it and use arrow/Home/End keys. No arrow buttons.
    var progressDragId = null;
    function scrollFromProgress(clientX) {
      if (!progressBar) return;
      measure();
      var rect = progressBar.getBoundingClientRect();
      if (!rect.width || max <= 0) return;
      var ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      track.scrollLeft = ratio * max;
      queueProgress();
    }
    if (progressBar) {
      progressBar.addEventListener('pointerdown', function (ev) {
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        progressDragId = ev.pointerId;
        try { progressBar.setPointerCapture(ev.pointerId); } catch (e) { /* older browser */ }
        ev.preventDefault();
        scrollFromProgress(ev.clientX);
      });
      progressBar.addEventListener('pointermove', function (ev) {
        if (progressDragId === null || ev.pointerId !== progressDragId) return;
        ev.preventDefault();
        scrollFromProgress(ev.clientX);
      });
      var endProgressDrag = function (ev) {
        if (progressDragId === null || (ev && ev.pointerId !== progressDragId)) return;
        progressDragId = null;
      };
      progressBar.addEventListener('pointerup', endProgressDrag);
      progressBar.addEventListener('pointercancel', endProgressDrag);
      progressBar.addEventListener('lostpointercapture', endProgressDrag);
      progressBar.addEventListener('keydown', function (ev) {
        var step = Math.max(120, track.clientWidth * 0.35);
        if (ev.key === 'ArrowRight') track.scrollLeft += step;
        else if (ev.key === 'ArrowLeft') track.scrollLeft -= step;
        else if (ev.key === 'Home') track.scrollLeft = 0;
        else if (ev.key === 'End') { measure(); track.scrollLeft = max; }
        else return;
        ev.preventDefault(); queueProgress();
      });
    }
    var panel = root.querySelector('[data-bundle-panel]');
    root.querySelectorAll('[data-bundle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var bundle = BUNDLES.filter(function (b) { return b.id === btn.getAttribute('data-bundle'); })[0];
        if (!bundle || !panel) return;
        var opening = btn.getAttribute('aria-expanded') !== 'true';
        root.querySelectorAll('[data-bundle]').forEach(function (x) { x.setAttribute('aria-expanded', 'false'); });
        if (!opening) { panel.hidden = true; panel.innerHTML = ''; return; }
        btn.setAttribute('aria-expanded', 'true');
        panel.innerHTML = '<h3>' + esc(bundle.title) + '</h3><p>' + esc(bundle.sub) + ' — tap one to open it.</p>' +
          '<div class="feat-bundle-list">' + bundle.items.map(function (item) {
            return '<a class="feat-bundle-row" href="' + esc(item.href) + '">' +
              '<span class="feat-bundle-row-icon" aria-hidden="true">' + esc(item.icon) + '</span>' +
              '<span><strong>' + esc(item.title) + '</strong><small>' + esc(item.line) + '</small></span>' +
              '<span aria-hidden="true">→</span></a>';
          }).join('') + '</div>';
        panel.hidden = false;
      });
    });
    track.addEventListener('scroll', queueProgress, { passive: true });
    // Scroll-linked card compress: cards gently scale down and fade
    // towards the shelf edges, full size in the centre. Transform +
    // opacity only, rAF-throttled, off with reduced motion.
    var reducedFx = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedFx) {
      var fxTicking = false;
      var applyFx = function () {
        fxTicking = false;
        var view = track.getBoundingClientRect();
        var centre = view.left + view.width / 2;
        track.querySelectorAll('.feat-card,.feat-gem-col').forEach(function (card) {
          var r = card.getBoundingClientRect();
          if (r.right < view.left - 40 || r.left > view.right + 40) return;
          var dist = Math.min(1, Math.abs((r.left + r.width / 2) - centre) / (view.width / 2 + r.width / 2));
          var scale = 1 - dist * 0.07;
          card.style.transform = 'scale(' + scale.toFixed(3) + ')';
          card.style.opacity = String(1 - dist * 0.22);
        });
      };
      var queueFx = function () {
        if (!fxTicking) { fxTicking = true; window.requestAnimationFrame(applyFx); }
      };
      track.addEventListener('scroll', queueFx, { passive: true });
      window.addEventListener('resize', queueFx, { passive: true });
      queueFx();
    }
    window.addEventListener('resize', function () { measure(); queueProgress(); }, { passive: true });
    // Desktop drag-to-swipe (touch uses native scroll + snap).
    // CRITICAL: do not setPointerCapture on pointerdown. Capture
    // retargets the following pointerup/click to the track, so a
    // plain click on a card link/button never activates (the urgent
    // desktop bug: clicking apps did nothing, dragging the link to
    // a new tab worked). Record the press only; capture begins
    // after a clear horizontal-drag threshold, and only that real
    // drag suppresses the click that follows it.
    var dragId = null, startX = 0, startY = 0, startScroll = 0, dragged = false;
    var suppressClickUntil = 0;
    function endDrag(ev) {
      if (dragId === null || (ev && ev.pointerId !== dragId)) return;
      var wasDragged = dragged;
      dragId = null; dragged = false;
      track.classList.remove('is-dragging');
      if (ev && track.hasPointerCapture && track.hasPointerCapture(ev.pointerId)) {
        try { track.releasePointerCapture(ev.pointerId); } catch (e) { /* already released */ }
      }
      if (wasDragged) {
        suppressClickUntil = Date.now() + 250;
        window.__lazerSuppressTapUntil = suppressClickUntil;
      }
    }
    track.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType !== 'mouse' || ev.button !== 0) return;
      dragId = ev.pointerId; dragged = false;
      startX = ev.clientX; startY = ev.clientY; startScroll = track.scrollLeft;
      // No capture, no preventDefault here: a click stays a click.
    });
    track.addEventListener('pointermove', function (ev) {
      if (dragId === null || ev.pointerId !== dragId) return;
      var dx = ev.clientX - startX;
      var dy = ev.clientY - startY;
      if (!dragged && shouldStartShelfDrag(dx, dy)) {
        dragged = true;
        track.classList.add('is-dragging');
        try { track.setPointerCapture(ev.pointerId); } catch (e) { /* older browser */ }
      }
      if (dragged) { ev.preventDefault(); track.scrollLeft = startScroll - dx; }
    });
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('lostpointercapture', endDrag);
    // Native link dragging would hijack shelf drag-scroll in some
    // browsers. Cards remain ordinary links for click, keyboard,
    // middle-click and context-menu open-in-new-tab.
    track.addEventListener('dragstart', function (ev) { ev.preventDefault(); });
    track.addEventListener('click', function (ev) {
      if (Date.now() < suppressClickUntil) {
        ev.preventDefault(); ev.stopPropagation(); suppressClickUntil = 0;
      }
    }, true);
    measure(); progress();
  }

  function readIds(key) {
    try {
      var v = JSON.parse(window.localStorage.getItem(key) || '[]');
      return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : [];
    } catch (e) { return []; }
  }

  function prettify(id) {
    return id.replace(/-/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function readMeta() {
    try { return JSON.parse(window.localStorage.getItem('vorhand-favourites:meta') || '{}'); }
    catch (e) { return {}; }
  }
  // Favourites (hearts) replaced pins: read the new key first and
  // merge any legacy pinned ids, so nothing is ever lost.
  function favouriteIds() {
    return {
      tools: readIds('vorhand-tools:favourites').concat(readIds('vorhand-tools:pinned')),
      games: readIds('lazer-games:favourites').concat(readIds('lazer-games:pins')),
      jewish: readIds('vorhand-jewish:favourites').concat(readIds('vorhand-jewish:pins'))
    };
  }
  function buildItems(groups, line) {
    var seen = {}, items = [], meta = readMeta();
    function add(id, accent, icon, tag, cta, href, title) {
      if (!id || seen[href]) return;
      seen[href] = 1;
      var m = meta[href] || {};
      items.push({ id: id, icon: m.icon || icon, title: m.title || title || prettify(id),
        line: m.line || line, tag: tag, accent: accent, cta: cta, href: href });
    }
    groups.tools.forEach(function (id) {
      var known = TOOLS.filter(function (x) { return x.id === id; })[0];
      add(id, 'tools', known ? known.icon : '🛠️', 'YOUR TOOLS', 'Open tool', './#' + id, known && known.title);
    });
    groups.games.forEach(function (id) {
      var reg = (window.LazerGamesRegistry || []).filter(function (g) { return g.id === id; })[0];
      add(id, 'games', reg ? reg.icon : '🎮', 'YOUR GAMES', 'Play now', 'https://www.vorhand.co.uk/games#play=' + id, reg && reg.name);
    });
    groups.jewish.forEach(function (id) {
      var reg = window.LazerJewishRegistry
        ? window.LazerJewishRegistry.registry.filter(function (t) { return t.id === id; })[0] : null;
      add(id, 'jewish', reg ? reg.icon : '🕎', 'YOUR JEWISH', 'Open', 'https://www.vorhand.co.uk/jewish#tool=' + id, reg && reg.name);
    });
    return items;
  }
  function favouriteItems() {
    return buildItems(favouriteIds(), 'One of your favourites.').slice(0, 12);
  }
  function personalItems() {
    var fav = favouriteIds();
    return buildItems({
      tools: fav.tools.concat(readIds('vorhand-tools:recent')),
      games: fav.games.concat(readIds('lazer-games:recent')),
      jewish: fav.jewish.concat(readIds('vorhand-jewish:recent'))
    }, 'Jump straight back in.').slice(0, 12);
  }
  // Recommended for you: purely local. Sections you favourite/use
  // most come first; with no history it is a balanced popular mix.
  // Nothing leaves the device, no tracking.
  function recommendedItems() {
    var fav = favouriteIds();
    var counts = {
      tools: fav.tools.length + readIds('vorhand-tools:recent').length,
      games: fav.games.length + readIds('lazer-games:recent').length,
      jewish: fav.jewish.length + readIds('vorhand-jewish:recent').length
    };
    var pools = { tools: TOOLS, games: GAMES, jewish: JEWISH };
    var order = ['tools', 'games', 'jewish'].sort(function (a, b) { return counts[b] - counts[a]; });
    var have = {};
    favouriteItems().forEach(function (x) { have[x.href] = 1; });
    var items = [], round = 0;
    while (items.length < 12 && round < 12) {
      order.forEach(function (key) {
        var item = pools[key][round];
        if (item && !have[item.href] && items.length < 12) items.push(item);
      });
      round += 1;
    }
    return items;
  }

  function renderShelves(scope) {
    var roots = (scope || document).querySelectorAll('[data-shelf]');
    roots.forEach(function (root) {
      var key = root.getAttribute('data-shelf');
      if (key === 'favourites') {
        var favItems = favouriteItems();
        root.hidden = false;
        root.innerHTML = shelfHtml({
          title: '❤️ Your favourites (' + favItems.length + ')',
          sub: favItems.length ? 'Everything you have hearted, saved on this device'
            : 'No favourites yet — tap 🤍 on any tool, game or Jewish tool',
          items: favItems.length ? favItems : [
            { id: 'fav-empty-tools', icon: '🤍', title: 'Heart a tool', line: 'Tap 🤍 on any card', tag: 'TOOLS', accent: 'tools', href: './' },
            { id: 'fav-empty-games', icon: '🎮', title: 'Heart a game', line: 'Your games live here', tag: 'GAMES', accent: 'games', href: 'https://www.vorhand.co.uk/games' },
            { id: 'fav-empty-jewish', icon: '🕎', title: 'Heart a Jewish tool', line: 'Siddur, zmanim & more', tag: 'JEWISH', accent: 'jewish', href: 'https://www.vorhand.co.uk/jewish' }
          ]
        });
      } else if (key === 'recommended-you') {
        root.hidden = false;
        root.innerHTML = shelfHtml({
          title: 'Recommended for you', sub: 'Based only on what you use on this device — no tracking',
          items: recommendedItems()
        });
      } else if (key === 'personal') {
        var items = personalItems();
        if (!items.length) { root.hidden = true; return; }
        root.hidden = false;
        root.innerHTML = shelfHtml({
          title: 'Jump back in', sub: 'Your favourites and recent picks', items: items
        });
      } else if (SHELVES[key]) {
        root.innerHTML = shelfHtml(SHELVES[key]);
      } else {
        return;
      }
      root.classList.add('feat-shelf');
      var variant = (key === 'personal' || key === 'favourites') ? 'small' : (SHELVES[key] && SHELVES[key].variant);
      if (variant) root.classList.add('feat-shelf--' + variant);
      wireShelf(root);
    });
  }

  var api = { SHELVES: SHELVES, BUNDLES: BUNDLES, HIDDEN_GEMS: HIDDEN_GEMS, TOOLS: TOOLS, GAMES: GAMES, JEWISH: JEWISH, renderShelves: renderShelves, personalItems: personalItems, favouriteItems: favouriteItems, recommendedItems: recommendedItems, shouldStartShelfDrag: shouldStartShelfDrag };
  if (typeof window !== 'undefined') window.LazerFeatured = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { renderShelves(); });
    else renderShelves();
  }
})();
