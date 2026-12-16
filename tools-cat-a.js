// Category A tools (1-15) for vorhand.co.uk Tools Phase 1.
// Vanilla ES module: no imports, no external dependencies.
// Pure functions are DOM-free and node-testable; mountCatA builds the UI.

export const CAT_A_IDS = [
  'text-markdown-cleaner',
  'text-diff',
  'word-counter',
  'case-converter',
  'list-sorter',
  'find-replace',
  'prefix-suffix',
  'lorem-generator',
  'unicode-inspector',
  'slug-generator',
  'morse-translator',
  'nato-phonetic',
  'fancy-text',
  'readability-analyzer',
  'punctuation-normalizer',
];

/* ------------------------------------------------------------------ */
/* Small shared helpers                                                */
/* ------------------------------------------------------------------ */

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round2 = (n) => Math.round(n * 100) / 100;
const round1 = (n) => Math.round(n * 10) / 10;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function randInt(maxExclusive) {
  if (maxExclusive <= 1) return 0;
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    cryptoObj.getRandomValues(buf);
    return buf[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

const pick = (arr) => arr[randInt(arr.length)];

function shuffled(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = randInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function boolOpt(opts, names, fallback) {
  for (const name of names) {
    if (opts && name in opts && opts[name] !== undefined) return Boolean(opts[name]);
  }
  return fallback;
}

const WORD_RE = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu;

function wordMatches(text) {
  return String(text ?? '').match(WORD_RE) || [];
}

const STOPWORDS = new Set((
  'a an the and or but if then else when while of at by for with about against between into through during before after ' +
  'above below to from up down in out on off over under again further once here there all any both each few more most other ' +
  'some such no nor not only own same so than too very can will just should now i me my we our you your he him his she her ' +
  'hers it its they them their this that these those am is are was were be been being have has had having do does did doing ' +
  'would could shall may might must as'
).split(' '));

function keywordList(text, { limit = 50, excludeStopwords = true } = {}) {
  const words = wordMatches(text).map((w) => w.toLowerCase().replace(/['’]s$/, ''));
  const counts = new Map();
  for (const word of words) {
    if (excludeStopwords && (STOPWORDS.has(word) || word.length < 3)) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }
  const total = words.length || 1;
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count, pct: round2((count / total) * 100) }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, limit);
}

function sentenceTexts(text) {
  const protectedText = String(text ?? '')
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e)\./gi, '$1\u0001');
  const matches = protectedText.match(/[^.!?…]+(?:[.!?…]+["'”’)\]]*)?/g) || [];
  return matches
    .map((s) => s.replace(/\u0001/g, '.').trim())
    .filter((s) => wordMatches(s).length > 0);
}

/* ------------------------------------------------------------------ */
/* 1. Text / Markdown cleaner                                          */
/* ------------------------------------------------------------------ */

function decodeEntities(text) {
  const named = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–',
    lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  };
  return String(text).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X'
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : whole;
    }
    return named[body.toLowerCase()] ?? whole;
  });
}

function stripHtmlTags(text) {
  return decodeEntities(
    String(text)
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|section|article|header|footer|h[1-6]|blockquote|pre|table|ul|ol)>/gi, '\n\n')
      .replace(/<\/li>/gi, '\n')
      .replace(/<li\b[^>]*>/gi, '- ')
      .replace(/<[^>]+>/g, ''),
  );
}

function stripMarkdownFormatting(text) {
  return String(text)
    .replace(/^```[^\n]*\n?/gm, '')
    .replace(/^~~~[^\n]*\n?/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*([-*_])(\s*\1){2,}\s*$/gm, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/~~(.+?)~~/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/(?<![\w])_([^_\n]+)_(?![\w])/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1');
}

export function cleanText(text, opts = {}) {
  const o = opts || {};
  let s = String(text ?? '').replace(/\r\n?/g, '\n');

  if (boolOpt(o, ['removeZeroWidth', 'stripZeroWidth'], true)) {
    s = s.replace(/[\u200B-\u200D\u2060\uFEFF\u180E]/g, '');
  }
  if (boolOpt(o, ['stripHtml', 'removeHtml'], false)) s = stripHtmlTags(s);
  if (boolOpt(o, ['stripMarkdown', 'removeMarkdown'], false)) s = stripMarkdownFormatting(s);
  if (boolOpt(o, ['straightenQuotes', 'normalizeQuotes', 'straightQuotes'], false)) {
    s = normalizePunctuation(s, 'straight');
  }
  if (boolOpt(o, ['normalizeDashes'], false)) {
    s = s.replace(/[—–]/g, '-');
  }
  if (boolOpt(o, ['removeNonAscii', 'stripNonAscii'], false)) {
    s = s.replace(/[^\x00-\x7F]/g, '');
  }

  const trimLines = boolOpt(o, ['trimLines', 'trimEachLine'], true);
  const collapseSpaces = boolOpt(o, ['collapseSpaces', 'collapseWhitespace', 'collapseMultipleSpaces'], true);
  const fixPunctuation = boolOpt(o, ['fixPunctuationSpacing'], false);

  let lines = s.split('\n').map((line) => {
    let out = line.replace(/\t/g, '    ');
    if (collapseSpaces) out = out.replace(/ {2,}/g, ' ');
    if (fixPunctuation) out = out.replace(/\s+([,.!?;:%)\]])/g, '$1').replace(/([([])\s+/g, '$1');
    if (trimLines) out = out.trim();
    else out = out.replace(/\s+$/, '');
    return out;
  });

  if (boolOpt(o, ['removeEmptyLines', 'removeBlankLines'], false)) {
    lines = lines.filter((line) => line.trim() !== '');
  } else if (boolOpt(o, ['collapseBlankLines', 'collapseEmptyLines'], true)) {
    const collapsed = [];
    let blankRun = 0;
    for (const line of lines) {
      if (line.trim() === '') {
        blankRun += 1;
        if (blankRun <= 1) collapsed.push('');
      } else {
        blankRun = 0;
        collapsed.push(line);
      }
    }
    lines = collapsed;
  }

  if (boolOpt(o, ['dedupeLines', 'removeDuplicateLines', 'uniqueLines'], false)) {
    const seen = new Set();
    const caseSensitive = boolOpt(o, ['caseSensitive'], false);
    lines = lines.filter((line) => {
      if (line.trim() === '') return true;
      const key = caseSensitive ? line : line.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  if (boolOpt(o, ['sortLines'], false)) {
    lines = [...lines].sort((a, b) => a.localeCompare(b));
  }

  s = lines.join('\n');
  if (boolOpt(o, ['lowercase', 'toLowerCase'], false)) s = s.toLowerCase();
  if (boolOpt(o, ['uppercase', 'toUpperCase'], false)) s = s.toUpperCase();
  if (boolOpt(o, ['trim'], true)) s = s.trim();
  return s;
}

/* ------------------------------------------------------------------ */
/* Markdown -> HTML (escape first, http/https links only)              */
/* ------------------------------------------------------------------ */

function inlineMarkdown(escaped) {
  const stash = [];
  const keep = (html) => {
    stash.push(html);
    return `\uE000${stash.length - 1}\uE001`;
  };

  let s = escaped.replace(/`([^`\n]+)`/g, (_, code) => keep(`<code>${code}</code>`));

  s = s.replace(
    /!\[([^\]]*)\]\((https?:\/\/[^\s)]+?)(?:\s+&quot;[^&]*?&quot;)?\)/gi,
    (_, alt, url) => keep(`<img src="${url}" alt="${alt}" loading="lazy">`),
  );
  // Images with non-http(s) sources degrade to their alt text.
  s = s.replace(/!\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1');

  s = s.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+?)(?:\s+&quot;[^&]*?&quot;)?\)/gi,
    (_, label, url) => keep(`<a href="${url}" rel="noopener noreferrer">${inlineMarkdown(label)}</a>`),
  );
  // Links with other schemes (javascript:, data:, ...) degrade to plain text.
  s = s.replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1');

  s = s
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/(?<![\w])_([^_\n]+)_(?![\w])/g, '<em>$1</em>');

  return s.replace(/\uE000(\d+)\uE001/g, (_, i) => stash[Number(i)] ?? '');
}

const inline = (raw) => inlineMarkdown(escapeHtml(raw));

export function markdownToHtml(md) {
  const lines = String(md ?? '').replace(/\r\n?/g, '\n').replace(/[\uE000\uE001]/g, '').split('\n');
  const blocks = [];
  let paragraph = [];
  let list = null; // { tag: 'ul'|'ol', items: [] }
  let quote = [];

  const flushParagraph = () => {
    if (paragraph.length) blocks.push(`<p>${inline(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) {
      blocks.push(`<${list.tag}>${list.items.map((item) => `<li>${inline(item)}</li>`).join('')}</${list.tag}>`);
    }
    list = null;
  };
  const flushQuote = () => {
    if (quote.length) blocks.push(`<blockquote>${markdownToHtml(quote.join('\n'))}</blockquote>`);
    quote = [];
  };
  const flushAll = () => { flushParagraph(); flushList(); flushQuote(); };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    const fence = line.match(/^\s*(```|~~~)\s*([\w+#-]*)\s*$/);
    if (fence) {
      flushAll();
      const marker = fence[1];
      const lang = fence[2].replace(/[^\w+#-]/g, '');
      const code = [];
      i += 1;
      while (i < lines.length && !new RegExp(`^\\s*${marker === '```' ? '```' : '~~~'}`).test(lines[i])) {
        code.push(lines[i]);
        i += 1;
      }
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      blocks.push(`<pre><code${cls}>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }

    if (/^\s*$/.test(line)) { flushAll(); continue; }

    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading) {
      flushAll();
      const level = heading[1].length;
      blocks.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }

    // Setext headings (=== / --- under a single paragraph line).
    if (paragraph.length === 1 && /^\s*(=+|-+)\s*$/.test(line)) {
      const level = line.trim().startsWith('=') ? 1 : 2;
      blocks.push(`<h${level}>${inline(paragraph[0])}</h${level}>`);
      paragraph = [];
      continue;
    }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flushAll();
      blocks.push('<hr>');
      continue;
    }

    const quoteLine = line.match(/^\s{0,3}>\s?(.*)$/);
    if (quoteLine) {
      flushParagraph();
      flushList();
      quote.push(quoteLine[1]);
      continue;
    }
    flushQuote();

    // Simple pipe tables.
    if (line.includes('|') && i + 1 < lines.length
        && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1]) && lines[i + 1].includes('-')) {
      flushAll();
      const splitRow = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      i -= 1;
      const thead = `<thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows.map((r) => `<tr>${head.map((_, c) => `<td>${inline(r[c] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody>`;
      blocks.push(`<table>${thead}${tbody}</table>`);
      continue;
    }

    const ulItem = line.match(/^\s*[-*+]\s+(.*)$/);
    const olItem = line.match(/^\s*\d{1,9}[.)]\s+(.*)$/);
    if (ulItem || olItem) {
      flushParagraph();
      const tag = ulItem ? 'ul' : 'ol';
      if (!list || list.tag !== tag) {
        flushList();
        list = { tag, items: [] };
      }
      let item = (ulItem || olItem)[1];
      item = item.replace(/^\[ \]\s+/, '☐ ').replace(/^\[[xX]\]\s+/, '☑ ');
      list.items.push(item);
      continue;
    }

    if (list && /^\s{2,}\S/.test(line)) {
      list.items[list.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    flushList();
    paragraph.push(line.trim());
  }
  flushAll();
  return blocks.join('\n');
}

/* ------------------------------------------------------------------ */
/* 2. Diff (lines & words)                                             */
/* ------------------------------------------------------------------ */

function diffSequences(a, b) {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA -= 1;
    endB -= 1;
  }
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const out = [];
  for (let i = 0; i < start; i += 1) out.push({ type: 'same', text: a[i] });

  if (midA.length === 0 || midB.length === 0 || midA.length * midB.length > 4000000) {
    for (const text of midA) out.push({ type: 'del', text });
    for (const text of midB) out.push({ type: 'add', text });
  } else {
    const n = midA.length;
    const m = midB.length;
    const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        dp[i][j] = midA[i] === midB[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        out.push({ type: 'same', text: midA[i] });
        i += 1; j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        out.push({ type: 'del', text: midA[i] });
        i += 1;
      } else {
        out.push({ type: 'add', text: midB[j] });
        j += 1;
      }
    }
    while (i < n) { out.push({ type: 'del', text: midA[i] }); i += 1; }
    while (j < m) { out.push({ type: 'add', text: midB[j] }); j += 1; }
  }

  for (let i = endA; i < a.length; i += 1) out.push({ type: 'same', text: a[i] });
  return out;
}

export function diffLines(a, b) {
  const split = (t) => (String(t ?? '') === '' ? [] : String(t).replace(/\r\n?/g, '\n').split('\n'));
  return diffSequences(split(a), split(b));
}

export function diffWords(a, b) {
  const split = (t) => String(t ?? '').match(/\S+\s*|\s+/g) || [];
  return diffSequences(split(a), split(b));
}

/* ------------------------------------------------------------------ */
/* 3. Word counter                                                     */
/* ------------------------------------------------------------------ */

export function countText(text) {
  const s = String(text ?? '');
  const words = wordMatches(s);
  const sentences = sentenceTexts(s).length;
  const paragraphs = s.split(/\n\s*\n/).filter((p) => p.trim() !== '').length;
  return {
    words: words.length,
    chars: [...s].length,
    charsNoSpaces: [...s.replace(/\s/g, '')].length,
    sentences,
    paragraphs,
    readingMin: round2(words.length / 200),
    speakingMin: round2(words.length / 130),
    keywords: keywordList(s),
    uniqueWords: new Set(words.map((w) => w.toLowerCase())).size,
    avgWordLength: words.length
      ? round2(words.reduce((sum, w) => sum + [...w].length, 0) / words.length)
      : 0,
  };
}

/* ------------------------------------------------------------------ */
/* 4. Case converter                                                   */
/* ------------------------------------------------------------------ */

function caseWords(text) {
  return String(text ?? '')
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .replace(/(\p{L})(\p{N})/gu, '$1 $2')
    .replace(/(\p{N})(\p{L})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

const capitalize = (w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w);

export function convertCase(text, mode = 'lower') {
  const s = String(text ?? '');
  const m = String(mode || 'lower').toLowerCase().replace(/[\s_-]+/g, '');
  switch (m) {
    case 'upper': case 'uppercase': return s.toUpperCase();
    case 'lower': case 'lowercase': return s.toLowerCase();
    case 'alternating': case 'mocking': {
      let flip = false;
      return [...s].map((ch) => {
        if (!/\p{L}/u.test(ch)) return ch;
        flip = !flip;
        return flip ? ch.toLowerCase() : ch.toUpperCase();
      }).join('');
    }
    case 'sentence': {
      return s.toLowerCase()
        .replace(/(^\s*\p{L}|[.!?…]\s+\p{L})/gu, (match) => match.toUpperCase())
        .replace(/\bi\b/g, 'I');
    }
    case 'title': {
      const minor = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet', 'at', 'by', 'in', 'into', 'of', 'off', 'on', 'onto', 'per', 'to', 'up', 'via', 'with', 'as', 'is']);
      return s.split('\n').map((line) => {
        const words = line.split(/(\s+)/);
        const wordIndexes = words.map((w, i) => (/\p{L}/u.test(w) ? i : -1)).filter((i) => i >= 0);
        return words.map((word, i) => {
          if (!/\p{L}/u.test(word)) return word;
          const bare = word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
          const isEdge = i === wordIndexes[0] || i === wordIndexes[wordIndexes.length - 1];
          if (!isEdge && minor.has(bare)) return word.toLowerCase();
          return word.replace(/\p{L}[\p{L}\p{N}'’-]*/u, (w) => w.split('-').map(capitalize).join('-'));
        }).join('');
      }).join('\n');
    }
    case 'camel': case 'camelcase':
      return s.split('\n').map((line) => caseWords(line)
        .map((w, i) => (i === 0 ? w.toLowerCase() : capitalize(w))).join('')).join('\n');
    case 'pascal': case 'pascalcase':
      return s.split('\n').map((line) => caseWords(line).map(capitalize).join('')).join('\n');
    case 'snake': case 'snakecase':
      return s.split('\n').map((line) => caseWords(line).map((w) => w.toLowerCase()).join('_')).join('\n');
    case 'kebab': case 'kebabcase':
      return s.split('\n').map((line) => caseWords(line).map((w) => w.toLowerCase()).join('-')).join('\n');
    case 'constant': case 'constantcase': case 'screaming':
      return s.split('\n').map((line) => caseWords(line).map((w) => w.toUpperCase()).join('_')).join('\n');
    default:
      return s;
  }
}

/* ------------------------------------------------------------------ */
/* 5. List sorter                                                      */
/* ------------------------------------------------------------------ */

export function sortList(text, mode = 'az') {
  const opts = (mode && typeof mode === 'object') ? mode : { mode };
  const m = String(opts.mode || 'az').toLowerCase();
  const trim = boolOpt(opts, ['trim', 'trimLines'], true);
  const removeEmpty = boolOpt(opts, ['removeEmpty', 'removeBlankLines'], true);
  const caseSensitive = boolOpt(opts, ['caseSensitive'], false);

  let lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  if (trim) lines = lines.map((l) => l.trim());
  if (removeEmpty) lines = lines.filter((l) => l !== '');

  const compareText = (a, b) => a.localeCompare(b, undefined, {
    sensitivity: caseSensitive ? 'variant' : 'base',
    numeric: true,
  });
  const numericValue = (line) => {
    const match = line.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    return match ? parseFloat(match[0]) : NaN;
  };

  switch (m) {
    case 'az': case 'alpha': case 'alphabetical': case 'asc':
      lines.sort(compareText);
      break;
    case 'za': case 'desc':
      lines.sort((a, b) => compareText(b, a));
      break;
    case 'length': case 'shortest':
      lines.sort((a, b) => [...a].length - [...b].length || compareText(a, b));
      break;
    case 'length-desc': case 'longest':
      lines.sort((a, b) => [...b].length - [...a].length || compareText(a, b));
      break;
    case 'numeric': case 'number':
      lines.sort((a, b) => {
        const na = numericValue(a);
        const nb = numericValue(b);
        if (Number.isNaN(na) && Number.isNaN(nb)) return compareText(a, b);
        if (Number.isNaN(na)) return 1;
        if (Number.isNaN(nb)) return -1;
        return na - nb || compareText(a, b);
      });
      break;
    case 'reverse':
      lines.reverse();
      break;
    case 'shuffle':
      lines = shuffled(lines);
      break;
    case 'dedupe': case 'unique': {
      const seen = new Set();
      lines = lines.filter((line) => {
        const key = caseSensitive ? line : line.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      break;
    }
    default:
      break;
  }
  return lines.join('\n');
}

/* ------------------------------------------------------------------ */
/* 6. Find & replace                                                   */
/* ------------------------------------------------------------------ */

export function findReplace(text, find, repl, opts = {}) {
  const s = String(text ?? '');
  const needle = String(find ?? '');
  const replacement = String(repl ?? '');
  if (needle === '') return { text: s, count: 0 };
  const o = opts || {};
  const useRegex = boolOpt(o, ['regex', 'useRegex'], false);
  const caseSensitive = boolOpt(o, ['caseSensitive'], false);
  const global = boolOpt(o, ['global', 'replaceAll'], true);
  const pattern = useRegex ? needle : escapeRegExp(needle);
  const baseFlags = `${caseSensitive ? '' : 'i'}m`;
  const flags = `${global ? 'g' : ''}${baseFlags}`;
  const re = new RegExp(pattern, flags); // throws on a bad regex, by design
  const count = global
    ? [...s.matchAll(new RegExp(pattern, `g${baseFlags}`))].length
    : (re.test(s) ? 1 : 0);
  const out = useRegex
    ? s.replace(new RegExp(pattern, flags), replacement)
    : s.replace(new RegExp(pattern, flags), () => replacement);
  return { text: out, count };
}

/* ------------------------------------------------------------------ */
/* 7. Prefix / suffix / numbering                                      */
/* ------------------------------------------------------------------ */

export function prefixSuffix(text, opts = {}) {
  const o = opts || {};
  const prefix = String(o.prefix ?? '');
  const suffix = String(o.suffix ?? '');
  const wrapPresets = {
    quotes: '"', double: '"', single: "'", parentheses: '()', brackets: '[]',
    braces: '{}', angle: '<>', backticks: '`', none: '',
  };
  let open = '';
  let close = '';
  let wrap = o.wrap ?? '';
  if (wrap === true) wrap = '"';
  if (wrap && typeof wrap === 'object') {
    open = String(wrap.open ?? '');
    close = String(wrap.close ?? '');
  } else if (wrap) {
    const w = wrapPresets[String(wrap).toLowerCase()] ?? String(wrap);
    if (w.length === 1) { open = w; close = w; }
    else if (w.length === 2) { [open, close] = [w[0], w[1]]; }
    else if (w.length > 2) {
      const half = Math.floor(w.length / 2);
      open = w.slice(0, half);
      close = w.slice(w.length - half);
    }
  }

  const numbering = o.number ?? o.numbering ?? false;
  const start = Number.isFinite(Number(o.start)) ? Number(o.start) : 1;
  const step = Number.isFinite(Number(o.step)) && Number(o.step) !== 0 ? Number(o.step) : 1;
  const pad = clamp(Math.trunc(Number(o.pad) || 0), 0, 12);
  let n = start;

  return String(text ?? '').replace(/\r\n?/g, '\n').split('\n').map((line) => {
    if (line.trim() === '') return line;
    let numberPart = '';
    if (numbering) {
      const rendered = String(n).padStart(pad, '0');
      numberPart = typeof numbering === 'string' && numbering.includes('{n}')
        ? numbering.replace(/\{n\}/g, rendered)
        : `${rendered}. `;
      n += step;
    }
    return `${numberPart}${prefix}${open}${line}${close}${suffix}`;
  }).join('\n');
}

/* ------------------------------------------------------------------ */
/* 8. Lorem / placeholder generator                                    */
/* ------------------------------------------------------------------ */

const LOREM_WORDS = (
  'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ' +
  'enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in ' +
  'reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa ' +
  'qui officia deserunt mollit anim id est laborum perspiciatis unde omnis iste natus error voluptatem accusantium doloremque ' +
  'laudantium totam rem aperiam eaque ipsa quae ab illo inventore veritatis quasi architecto beatae vitae dicta explicabo nemo'
).split(' ');

const FIRST_NAMES = (
  'Alex Amelia Archie Ava Charlie Chloe Daisy Daniel Ella Ellie Emily Ethan Evie Finn Florence Freddie Freya George Grace ' +
  'Harry Henry Isla Ivy Jack Jacob Jessica Leo Lily Lucas Mia Noah Olivia Oliver Oscar Poppy Ruby Samuel Sophia Teddy Theo ' +
  'Thomas Violet Willow'
).split(' ');

const LAST_NAMES = (
  'Adams Ahmed Baker Bennett Brown Carter Clark Davies Evans Fletcher Green Hall Harris Hughes Hunt Jackson James Johnson ' +
  'Jones Kelly Khan King Lee Lewis Martin Mitchell Moore Morgan Murphy Patel Phillips Price Reed Roberts Robinson Scott ' +
  'Sharma Smith Taylor Thomas Thompson Turner Walker Walsh Ward Watson White Williams Wilson Wood Wright Young'
).split(' ');

const STREET_NAMES = (
  'Willow Lane Maple Drive Oak Avenue Cedar Close Birch Road Elm Grove Hawthorn Way Ash Terrace Poplar Street Juniper Court ' +
  'Magnolia Rise Chestnut Walk Rowan Crescent Linden Avenue Sycamore Drive Beechwood Lane'
).match(/[^ ]+ [^ ]+/g) || [];

const CITIES = [
  ['London', 'SW'], ['Manchester', 'M'], ['Leeds', 'LS'], ['Bristol', 'BS'], ['Sheffield', 'S'],
  ['Liverpool', 'L'], ['Newcastle', 'NE'], ['York', 'YO'], ['Oxford', 'OX'], ['Cambridge', 'CB'],
  ['Brighton', 'BN'], ['Exeter', 'EX'], ['Norwich', 'NR'], ['Cardiff', 'CF'], ['Edinburgh', 'EH'],
  ['Glasgow', 'G'], ['Belfast', 'BT'], ['Leicester', 'LE'], ['Nottingham', 'NG'], ['Southampton', 'SO'],
];

function loremSentence() {
  const count = 5 + randInt(10);
  const words = Array.from({ length: count }, () => pick(LOREM_WORDS));
  if (count > 8 && randInt(2) === 0) words[3 + randInt(count - 6)] += ',';
  const sentence = words.join(' ');
  return `${sentence[0].toUpperCase()}${sentence.slice(1)}.`;
}

export function lorem(opts = {}) {
  const o = typeof opts === 'string' ? { type: opts } : (opts || {});
  const type = String(o.type || 'paragraphs').toLowerCase();
  const defaults = { paragraphs: 3, sentences: 5, list: 8, names: 10, emails: 10, addresses: 5 };
  const requested = o.count === undefined || o.count === null || o.count === ''
    ? (defaults[type] ?? 3)
    : Number(o.count);
  const count = clamp(Math.trunc(Number.isFinite(requested) ? requested : 3), 0, 200);
  if (count === 0) return '';

  switch (type) {
    case 'sentences':
      return Array.from({ length: count }, loremSentence).join(' ');
    case 'list':
      return Array.from({ length: count }, () => {
        const words = Array.from({ length: 2 + randInt(5) }, () => pick(LOREM_WORDS)).join(' ');
        return `- ${words[0].toUpperCase()}${words.slice(1)}`;
      }).join('\n');
    case 'names':
      return Array.from({ length: count }, () => `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`).join('\n');
    case 'emails':
      return Array.from({ length: count }, () => {
        const first = pick(FIRST_NAMES).toLowerCase();
        const last = pick(LAST_NAMES).toLowerCase();
        const num = randInt(3) === 0 ? String(1 + randInt(99)) : '';
        return `${first}.${last}${num}@${pick(['example.com', 'example.org', 'example.net'])}`;
      }).join('\n');
    case 'addresses':
      return Array.from({ length: count }, () => {
        const [city, area] = pick(CITIES);
        const postcode = `${area}${1 + randInt(20)} ${randInt(10)}${String.fromCharCode(65 + randInt(26))}${String.fromCharCode(65 + randInt(26))}`;
        return `${1 + randInt(240)} ${pick(STREET_NAMES)}, ${city} ${postcode}`;
      }).join('\n');
    case 'paragraphs':
    default:
      return Array.from({ length: count }, () => (
        Array.from({ length: 3 + randInt(4) }, loremSentence).join(' ')
      )).join('\n\n');
  }
}

/* ------------------------------------------------------------------ */
/* 9. Unicode inspector                                                */
/* ------------------------------------------------------------------ */

const HOMOGLYPHS = new Set([...(
  'аеорсхуАВЕКМНОРСТХ' + // Cyrillic lookalikes
  'ορνχΑΒΕΗΙΚΜΝΟΡΤΧΖ' + // Greek lookalikes
  'ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ'
)]);

const CHAR_NAMES = {
  0x0009: 'Tab', 0x000a: 'Line feed', 0x000d: 'Carriage return', 0x0020: 'Space',
  0x00a0: 'No-break space', 0x00ad: 'Soft hyphen', 0x200b: 'Zero-width space',
  0x200c: 'Zero-width non-joiner', 0x200d: 'Zero-width joiner', 0x2060: 'Word joiner',
  0xfeff: 'Byte order mark / zero-width no-break space',
  0x202a: 'Left-to-right embedding', 0x202b: 'Right-to-left embedding',
  0x202c: 'Pop directional formatting', 0x202d: 'Left-to-right override',
  0x202e: 'Right-to-left override', 0x2066: 'Left-to-right isolate',
  0x2067: 'Right-to-left isolate', 0x2068: 'First strong isolate', 0x2069: 'Pop directional isolate',
  0xfffd: 'Replacement character',
};

function utf8Bytes(char) {
  if (typeof TextEncoder !== 'undefined') {
    return [...new TextEncoder().encode(char)];
  }
  const cp = char.codePointAt(0);
  if (cp < 0x80) return [cp];
  if (cp < 0x800) return [0xc0 | (cp >> 6), 0x80 | (cp & 0x3f)];
  if (cp < 0x10000) return [0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f)];
  return [0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f)];
}

export function inspectUnicode(text) {
  const chars = [...String(text ?? '')];
  return chars.map((char, index) => {
    const cp = char.codePointAt(0);
    const flags = [];
    if ([0x200b, 0x200c, 0x200d, 0x2060, 0xfeff, 0x180e].includes(cp)) flags.push('zero-width');
    if (cp === 0x00a0 || cp === 0x202f || cp === 0x2007) flags.push('NBSP');
    else if ((cp >= 0x2000 && cp <= 0x200a) || cp === 0x205f || cp === 0x3000) flags.push('unusual-space');
    if (HOMOGLYPHS.has(char) || (cp >= 0x1d400 && cp <= 0x1d7ff)) flags.push('homoglyph-lookalike');
    if ((cp < 0x20 && ![0x09, 0x0a, 0x0d].includes(cp)) || (cp >= 0x7f && cp <= 0x9f)) flags.push('control');
    if ([0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069, 0x200e, 0x200f, 0x061c].includes(cp)) flags.push('bidi');
    if (cp === 0x00ad) flags.push('soft-hyphen');
    if (cp === 0xfffd) flags.push('replacement-character');
    if ((cp >= 0xe000 && cp <= 0xf8ff) || (cp >= 0xf0000 && cp <= 0x10fffd)) flags.push('private-use');
    if (/\p{M}/u.test(char)) flags.push('combining-mark');
    if ((cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef)) flags.push('variation-selector');

    const bytes = utf8Bytes(char);
    const units = [];
    for (let i = 0; i < char.length; i += 1) {
      units.push(char.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'));
    }
    const utf8 = bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
    return {
      char,
      index,
      codePoint: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
      codePointValue: cp,
      name: CHAR_NAMES[cp] || '',
      utf8,
      utf8Bytes: utf8,
      utf16: units.join(' '),
      utf16Units: units,
      flags,
    };
  });
}

/* ------------------------------------------------------------------ */
/* 10. Slug generator                                                  */
/* ------------------------------------------------------------------ */

export function slugify(text, opts = {}) {
  const o = opts || {};
  const separator = o.separator === undefined || o.separator === null ? '-' : String(o.separator);
  let input = String(text ?? '').trim();
  let extension = '';

  if (boolOpt(o, ['filename', 'isFilename'], false)) {
    const match = input.match(/^(.*)\.([A-Za-z0-9]{1,10})$/);
    if (match && match[1].trim() !== '') {
      input = match[1];
      extension = match[2].toLowerCase().replace(/[^a-z0-9]/g, '');
    }
  }

  const special = {
    ß: 'ss', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE', ø: 'o', Ø: 'O', đ: 'd', Đ: 'D',
    ł: 'l', Ł: 'L', þ: 'th', Þ: 'TH', ð: 'd', Ð: 'D', '&': ' and ', '@': ' at ', '%': ' percent ',
  };
  let slug = [...input].map((ch) => special[ch] ?? ch).join('');
  slug = slug.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!boolOpt(o, ['preserveCase'], false)) slug = slug.toLowerCase();
  slug = slug.replace(/['’]/g, '');
  slug = slug.replace(/[^A-Za-z0-9]+/g, separator);
  if (separator) {
    const sepRe = new RegExp(`${escapeRegExp(separator)}+`, 'g');
    slug = slug.replace(sepRe, separator);
    const trimRe = new RegExp(`^${escapeRegExp(separator)}+|${escapeRegExp(separator)}+$`, 'g');
    slug = slug.replace(trimRe, '');
  }
  return extension ? `${slug}.${extension}` : slug;
}

/* ------------------------------------------------------------------ */
/* 11. Morse translator                                                */
/* ------------------------------------------------------------------ */

const MORSE_MAP = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....',
  6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--',
  '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...',
  ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', _: '..--.-',
  '"': '.-..-.', $: '...-..-', '@': '.--.-.',
};
const MORSE_REVERSE = Object.fromEntries(
  Object.entries(MORSE_MAP).map(([char, code]) => [code, char]),
);

export function morseEncode(text) {
  return String(text ?? '')
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => [...word].map((ch) => MORSE_MAP[ch]).filter(Boolean).join(' '))
    .filter(Boolean)
    .join(' / ');
}

export function morseDecode(code) {
  const normalized = String(code ?? '')
    .replace(/[•·]/g, '.')
    .replace(/[−–—_]/g, '-')
    .replace(/\|/g, ' / ');
  return normalized
    .split(/\s*\/\s*/)
    .map((word) => word.trim().split(/\s+/).filter(Boolean)
      .map((token) => MORSE_REVERSE[token] ?? '�').join(''))
    .filter((word) => word !== '')
    .join(' ');
}

/* ------------------------------------------------------------------ */
/* 12. NATO phonetic                                                   */
/* ------------------------------------------------------------------ */

const NATO_MAP = {
  A: 'Alpha', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot',
  G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima',
  M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo',
  S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray',
  Y: 'Yankee', Z: 'Zulu',
  0: 'Zero', 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five',
  6: 'Six', 7: 'Seven', 8: 'Eight', 9: 'Nine',
  '.': 'Period', ',': 'Comma', '-': 'Hyphen', _: 'Underscore', '@': 'At',
  '#': 'Hash', '/': 'Slash', '\\': 'Backslash', ':': 'Colon', ';': 'Semicolon',
  '!': 'Exclamation', '?': 'Question', "'": 'Apostrophe', '"': 'Quote',
  '(': 'Open bracket', ')': 'Close bracket', '+': 'Plus', '=': 'Equals',
  '*': 'Asterisk', '%': 'Percent', '&': 'Ampersand', '$': 'Dollar', '£': 'Pound',
};

export function nato(text) {
  return String(text ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => [...word.toUpperCase()]
      .map((ch) => NATO_MAP[ch])
      .filter(Boolean)
      .join(' '))
    .filter(Boolean)
    .join(' / ');
}

/* ------------------------------------------------------------------ */
/* 13. Fancy text                                                      */
/* ------------------------------------------------------------------ */

function mathMap(upperStart, lowerStart, digitStart) {
  return (ch) => {
    if (ch >= 'A' && ch <= 'Z') return String.fromCodePoint(upperStart + ch.charCodeAt(0) - 65);
    if (ch >= 'a' && ch <= 'z') return String.fromCodePoint(lowerStart + ch.charCodeAt(0) - 97);
    if (digitStart && ch >= '0' && ch <= '9') return String.fromCodePoint(digitStart + ch.charCodeAt(0) - 48);
    return ch;
  };
}

const UPSIDE_MAP = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ',
  k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ',
  u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
  A: '∀', B: '𐐒', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H', I: 'I', J: 'ſ',
  K: 'ʞ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ᴚ', S: 'S', T: '⊥',
  U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z',
  0: '0', 1: 'Ɩ', 2: 'ᄅ', 3: 'Ɛ', 4: 'ㄣ', 5: 'ϛ', 6: '9', 7: 'ㄥ', 8: '8', 9: '6',
  '.': '˙', ',': "'", "'": ',', '"': '„', '?': '¿', '!': '¡', '(': ')', ')': '(',
  '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', '_': '‾',
};

const ZALGO_UP = ['\u030d', '\u030e', '\u0304', '\u0305', '\u033f', '\u0311', '\u0306', '\u0310', '\u0352', '\u0357', '\u0351', '\u0307', '\u0308', '\u030a', '\u0342', '\u0343', '\u0344', '\u034a', '\u034b', '\u034c', '\u0303', '\u0302', '\u030c', '\u0350', '\u0300', '\u0301', '\u030b', '\u030f', '\u0312', '\u0313', '\u0314', '\u033d', '\u0309', '\u0363', '\u0364', '\u0365', '\u0366', '\u0367', '\u0368', '\u0369', '\u036a', '\u036b', '\u036c', '\u036d', '\u036e', '\u036f', '\u033e', '\u035b', '\u0346', '\u031a'];
const ZALGO_DOWN = ['\u0316', '\u0317', '\u0318', '\u0319', '\u031c', '\u031d', '\u031e', '\u031f', '\u0320', '\u0324', '\u0325', '\u0326', '\u0329', '\u032a', '\u032b', '\u032c', '\u032d', '\u032e', '\u032f', '\u0330', '\u0331', '\u0332', '\u0333', '\u0339', '\u033a', '\u033b', '\u033c', '\u0345', '\u0347', '\u0348', '\u0349', '\u034d', '\u034e', '\u0353', '\u0354', '\u0355', '\u0356', '\u0359', '\u035a', '\u0323'];
const ZALGO_MID = ['\u0315', '\u031b', '\u0340', '\u0341', '\u0358', '\u0321', '\u0322', '\u0327', '\u0328', '\u0334', '\u0335', '\u0336', '\u034f', '\u035c', '\u035d', '\u035e', '\u035f', '\u0360', '\u0362', '\u0338', '\u0337', '\u0361'];

export function fancyText(text, style = 'bold', intensity = 3) {
  const s = String(text ?? '');
  const m = String(style || 'bold').toLowerCase().replace(/[\s_-]+/g, '');
  switch (m) {
    case 'bold':
      return [...s].map(mathMap(0x1d400, 0x1d41a, 0x1d7ce)).join('');
    case 'italic': {
      const map = mathMap(0x1d434, 0x1d44e, null);
      return [...s].map((ch) => (ch === 'h' ? 'ℎ' : map(ch))).join('');
    }
    case 'monospace': case 'mono':
      return [...s].map(mathMap(0x1d670, 0x1d68a, 0x1d7f6)).join('');
    case 'bubble': case 'circled':
      return [...s].map((ch) => {
        if (ch >= 'A' && ch <= 'Z') return String.fromCodePoint(0x24b6 + ch.charCodeAt(0) - 65);
        if (ch >= 'a' && ch <= 'z') return String.fromCodePoint(0x24d0 + ch.charCodeAt(0) - 97);
        if (ch === '0') return '⓪';
        if (ch >= '1' && ch <= '9') return String.fromCodePoint(0x2460 + ch.charCodeAt(0) - 49);
        return ch;
      }).join('');
    case 'upside': case 'upsidedown': case 'flipped':
      return [...s].reverse().map((ch) => UPSIDE_MAP[ch] ?? ch).join('');
    case 'zalgo': {
      const levels = { low: 2, medium: 5, high: 9, extreme: 12 };
      const raw = typeof intensity === 'string' ? (levels[intensity.toLowerCase()] ?? 3) : Number(intensity);
      const level = clamp(Math.trunc(Number.isFinite(raw) ? raw : 3), 0, 15);
      return [...s].map((ch) => {
        if (/\s/.test(ch) || level === 0) return ch;
        let out = ch;
        for (let i = 0; i < level; i += 1) {
          out += pick(ZALGO_UP);
          out += pick(ZALGO_DOWN);
          if (i % 3 === 0) out += pick(ZALGO_MID);
        }
        return out;
      }).join('');
    }
    default:
      return s;
  }
}

/* ------------------------------------------------------------------ */
/* 14. Readability                                                     */
/* ------------------------------------------------------------------ */

function countSyllables(word) {
  const w = String(word).toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 1;
  if (w.length <= 3) return 1;
  const trimmed = w
    .replace(/(?:[^laeiouy]e|ed|es)$/, '')
    .replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function readability(text) {
  const s = String(text ?? '');
  const words = wordMatches(s);
  const sentences = sentenceTexts(s);
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const longSentenceList = sentences.filter((sentence) => wordMatches(sentence).length > 20);

  const irregular = 'built|done|given|gone|known|made|seen|sent|shown|taken|told|written|chosen|driven|eaten|forgotten|hidden|paid|read|said|sold|spent|taught|thought|understood|worn|brought|caught|found|held|kept|left|lost|met|put|set|shut|won';
  const passiveRe = new RegExp(
    `\\b(?:am|is|are|was|were|be|been|being|get|gets|got)\\b\\s+(?:\\w+ly\\s+)?(?:being\\s+)?(?:\\w+(?:ed|en)|${irregular})\\b`,
    'gi',
  );
  const passiveCount = (s.match(passiveRe) || []).length;

  if (words.length === 0 || sentences.length === 0) {
    return {
      flesch: 0, grade: 0, words: words.length, sentences: sentences.length,
      syllables, longSentences: 0, longSentenceList: [], passiveCount: 0,
      avgSentenceLength: 0, avgSyllablesPerWord: 0, complexWords: 0,
      warnings: ['Add some text to analyse.'],
    };
  }

  const avgSentenceLength = words.length / sentences.length;
  const avgSyllablesPerWord = syllables / words.length;
  const flesch = clamp(round1(206.835 - 1.015 * avgSentenceLength - 84.6 * avgSyllablesPerWord), 0, 100);
  const grade = Math.max(0, round1(0.39 * avgSentenceLength + 11.8 * avgSyllablesPerWord - 15.59));
  const complexWords = words.filter((w) => countSyllables(w) >= 3).length;

  const warnings = [];
  if (avgSentenceLength > 20) warnings.push(`Average sentence is ${round1(avgSentenceLength)} words — aim for under 20.`);
  if (longSentenceList.length) warnings.push(`${longSentenceList.length} sentence${longSentenceList.length === 1 ? ' is' : 's are'} over 20 words. Split the longest ones.`);
  if (passiveCount > 0 && passiveCount / sentences.length > 0.2) {
    warnings.push(`Passive voice in roughly ${passiveCount} place${passiveCount === 1 ? '' : 's'} — active voice usually reads clearer.`);
  }
  if (complexWords / words.length > 0.12) warnings.push('Lots of 3+ syllable words. Simpler words would lift the score.');
  if (flesch < 50) warnings.push('Flesch score under 50 is fairly hard to read for a general audience.');
  if (words.length < 30) warnings.push('Short sample — scores are rough until you pass ~100 words.');
  if (!warnings.length) warnings.push('No major readability issues spotted.');

  return {
    flesch,
    grade,
    words: words.length,
    sentences: sentences.length,
    syllables,
    longSentences: longSentenceList.length,
    longSentenceList,
    passiveCount,
    avgSentenceLength: round1(avgSentenceLength),
    avgSyllablesPerWord: round2(avgSyllablesPerWord),
    complexWords,
    warnings,
  };
}

/* ------------------------------------------------------------------ */
/* 15. Punctuation normalizer                                          */
/* ------------------------------------------------------------------ */

export function normalizePunctuation(text, mode = 'straight') {
  const s = String(text ?? '');
  const m = String(mode || 'straight').toLowerCase();
  if (m === 'curly' || m === 'smart' || m === 'typographic') {
    let out = s
      .replace(/\.\.\./g, '…')
      .replace(/---/g, '—')
      .replace(/--/g, '—')
      .replace(/(\d)\s*-\s*(\d)/g, '$1–$2')
      .replace(/``/g, '“')
      .replace(/''/g, '”');
    let result = '';
    for (let i = 0; i < out.length; i += 1) {
      const ch = out[i];
      const prev = result[result.length - 1] || '';
      const next = out[i + 1] || '';
      if (ch === '"') {
        result += (prev === '' || /[\s([{—–-]/.test(prev)) ? '“' : '”';
      } else if (ch === "'") {
        if (/\p{L}/u.test(prev) && /\p{L}/u.test(next)) result += '’';
        else if ((prev === '' || /[\s([{—–-]/.test(prev)) && /\p{L}/u.test(next)) result += '‘';
        else result += '’';
      } else {
        result += ch;
      }
    }
    return result;
  }
  // Straight / dumb punctuation.
  return s
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„«»]/g, '"')
    .replace(/[‹›]/g, "'")
    .replace(/…/g, '...')
    .replace(/—/g, '--')
    .replace(/–/g, '-')
    .replace(/′/g, "'")
    .replace(/″/g, '"')
    .replace(/\u00A0/g, ' ');
}

/* ------------------------------------------------------------------ */
/* UI mounting                                                         */
/* ------------------------------------------------------------------ */

let mountSeq = 0;

const q = (root, selector) => root.querySelector(selector);
const qa = (root, selector) => [...root.querySelectorAll(selector)];
const fieldVal = (root, key) => q(root, `[data-field="${key}"]`)?.value ?? '';
const fieldChecked = (root, key) => Boolean(q(root, `[data-field="${key}"]`)?.checked);
const fieldNum = (root, key, fallback = 0) => {
  const n = Number(fieldVal(root, key));
  return Number.isFinite(n) ? n : fallback;
};

function intro(text) {
  return `<p class="muted small" style="margin:0 0 .75rem">${escapeHtml(text)}</p>`;
}

function textField(uid, key, label, value, rows = 8, placeholder = '') {
  return `<div class="field"><label for="${uid}-${key}">${escapeHtml(label)}</label>` +
    `<textarea id="${uid}-${key}" class="textarea" data-field="${key}" data-input rows="${rows}" ` +
    `placeholder="${escapeHtml(placeholder)}" spellcheck="false">${escapeHtml(value)}</textarea></div>`;
}

function inputField(uid, key, label, value, type = 'text', extra = '') {
  return `<div class="field"><label for="${uid}-${key}">${escapeHtml(label)}</label>` +
    `<input id="${uid}-${key}" class="input" data-field="${key}" type="${type}" ` +
    `value="${escapeHtml(value)}" ${extra}></div>`;
}

function selectField(uid, key, label, options, value) {
  const opts = options.map(([v, l]) => (
    `<option value="${escapeHtml(v)}"${v === value ? ' selected' : ''}>${escapeHtml(l)}</option>`
  )).join('');
  return `<div class="field"><label for="${uid}-${key}">${escapeHtml(label)}</label>` +
    `<select id="${uid}-${key}" class="select" data-field="${key}">${opts}</select></div>`;
}

function checkField(key, label, checked = false) {
  return `<label class="check"><input type="checkbox" data-field="${key}"${checked ? ' checked' : ''}> ${escapeHtml(label)}</label>`;
}

function rangeField(uid, key, label, min, max, value, step = 1) {
  return `<div class="field"><label for="${uid}-${key}">${escapeHtml(label)} ` +
    `<span class="muted" data-range-value="${key}">${escapeHtml(value)}</span></label>` +
    `<input id="${uid}-${key}" class="range" data-field="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></div>`;
}

function outputField(uid, label = 'Output', rows = 8) {
  return `<div class="field"><label for="${uid}-output">${escapeHtml(label)}</label>` +
    `<textarea id="${uid}-output" class="textarea output" data-output rows="${rows}" readonly ` +
    `aria-live="polite" spellcheck="false"></textarea></div>`;
}

function outputPre(uid, label = 'Output') {
  return `<div class="field"><label for="${uid}-output">${escapeHtml(label)}</label>` +
    `<pre id="${uid}-output" class="output output-box" data-output aria-live="polite" ` +
    `style="white-space:pre-wrap;word-break:break-word;min-height:6rem;margin:0"></pre></div>`;
}

function statsBox() {
  return '<div class="stats" data-stats style="margin:.75rem 0"></div>';
}

function setStats(root, items) {
  const box = q(root, '[data-stats]');
  if (!box) return;
  box.innerHTML = items.map(([label, value]) => (
    `<div class="stat"><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div>`
  )).join('');
}

function setOutput(root, text) {
  const out = q(root, '[data-output]');
  if (!out) return;
  if ('value' in out) out.value = String(text ?? '');
  else out.textContent = String(text ?? '');
}

function setError(root, message) {
  const box = q(root, '[data-error]');
  if (!box) return;
  box.textContent = message || '';
  box.hidden = !message;
}

function live(root, update) {
  qa(root, 'input, select, textarea').forEach((el) => {
    if (el.hasAttribute('data-output')) return;
    el.addEventListener('input', update);
  });
  update();
}

function modeButtons(key, options, active) {
  return `<div class="row" style="display:flex;flex-wrap:wrap;gap:.4rem;margin:.5rem 0" data-mode-group="${key}">` +
    options.map(([v, l]) => (
      `<button type="button" class="btn ${v === active ? 'btn-primary' : 'btn-ghost'}" data-mode-value="${escapeHtml(v)}">${escapeHtml(l)}</button>`
    )).join('') + '</div>';
}

function wireModeButtons(root, key, selectKey, update) {
  qa(root, `[data-mode-group="${key}"] [data-mode-value]`).forEach((btn) => {
    btn.addEventListener('click', () => {
      const select = q(root, `[data-field="${selectKey}"]`);
      if (select) select.value = btn.dataset.modeValue;
      update();
    });
  });
}

function syncModeButtons(root, key, active) {
  qa(root, `[data-mode-group="${key}"] [data-mode-value]`).forEach((btn) => {
    const isActive = btn.dataset.modeValue === active;
    btn.classList.toggle('btn-primary', isActive);
    btn.classList.toggle('btn-ghost', !isActive);
  });
}

const CASE_MODES = [
  ['camel', 'camelCase'], ['Pascal', 'PascalCase'], ['snake', 'snake_case'],
  ['kebab', 'kebab-case'], ['constant', 'CONSTANT_CASE'], ['title', 'Title Case'],
  ['sentence', 'Sentence case'], ['upper', 'UPPERCASE'], ['lower', 'lowercase'],
  ['alternating', 'aLtErNaTiNg'],
];

/* --- 1. Text / Markdown cleaner --- */
function mountCleaner(root, helpers, uid) {
  const sample = '#  Hello   **world**  \n\n\n<p>Welcome to   the “cleaner”.</p>\n\n- one\n- one\n- two\n\n> A   quote   with    gaps.';
  root.innerHTML = intro('Tidy messy text or Markdown: collapse gaps, strip HTML or formatting, drop duplicates and straighten quotes. Preview updates live.') +
    '<div class="tool-grid" style="align-items:start">' +
    `<section>${textField(uid, 'input', 'Input', sample, 12, 'Paste messy text or Markdown…')}` +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:.6rem 1rem;margin-top:.6rem">' +
    checkField('stripHtml', 'Strip HTML', true) +
    checkField('stripMarkdown', 'Strip Markdown formatting') +
    checkField('collapseSpaces', 'Collapse spaces', true) +
    checkField('collapseBlankLines', 'Collapse blank lines', true) +
    checkField('dedupeLines', 'Remove duplicate lines', true) +
    checkField('straightenQuotes', 'Straighten quotes', true) +
    checkField('removeZeroWidth', 'Remove zero-width chars', true) +
    checkField('fixPunctuation', 'Fix punctuation spacing') +
    '</div></section>' +
    `<section>${outputField(uid, 'Cleaned output', 12)}${statsBox()}` +
    '<div class="field"><label>Preview</label>' +
    '<div class="md-preview output-box" data-preview style="min-height:6rem"></div></div></section></div>';

  const update = () => {
    const input = fieldVal(root, 'input');
    const cleaned = cleanText(input, {
      stripHtml: fieldChecked(root, 'stripHtml'),
      stripMarkdown: fieldChecked(root, 'stripMarkdown'),
      collapseSpaces: fieldChecked(root, 'collapseSpaces'),
      collapseBlankLines: fieldChecked(root, 'collapseBlankLines'),
      dedupeLines: fieldChecked(root, 'dedupeLines'),
      straightenQuotes: fieldChecked(root, 'straightenQuotes'),
      removeZeroWidth: fieldChecked(root, 'removeZeroWidth'),
      fixPunctuationSpacing: fieldChecked(root, 'fixPunctuation'),
    });
    setOutput(root, cleaned);
    q(root, '[data-preview]').innerHTML = cleaned ? markdownToHtml(cleaned) : '<p class="muted">Nothing to preview.</p>';
    setStats(root, [
      ['chars before', [...input].length],
      ['chars after', [...cleaned].length],
      ['chars removed', Math.max(0, [...input].length - [...cleaned].length)],
      ['words after', countText(cleaned).words],
    ]);
  };
  live(root, update);
}

/* --- 2. Text diff --- */
function mountDiff(root, helpers, uid) {
  root.innerHTML = intro('Compare two texts line by line or word by word. Added lines are highlighted, removed lines are struck through by colour.') +
    '<div class="tool-grid" style="align-items:start">' +
    textField(uid, 'a', 'Original (A)', 'the quick brown fox\njumps over the lazy dog\nline three stays', 8) +
    textField(uid, 'b', 'Changed (B)', 'the quick red fox\njumps over the lazy dog\nline three stays\nbrand new line', 8) +
    '</div>' +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:.75rem 1rem;align-items:end;margin:.6rem 0">' +
    selectField(uid, 'view', 'View', [['inline', 'Inline'], ['side', 'Side by side']], 'inline') +
    selectField(uid, 'grain', 'Compare by', [['lines', 'Lines'], ['words', 'Words']], 'lines') +
    checkField('trim', 'Trim lines', true) +
    checkField('ignoreBlank', 'Ignore blank lines') +
    '<button type="button" class="btn btn-ghost" data-action="swap">Swap A / B</button></div>' +
    statsBox() + outputPre(uid, 'Diff');

  const prepare = (text) => {
    if (fieldVal(root, 'grain') !== 'lines') return text;
    let lines = text.split('\n');
    if (fieldChecked(root, 'trim')) lines = lines.map((l) => l.trim());
    if (fieldChecked(root, 'ignoreBlank')) lines = lines.filter((l) => l.trim() !== '');
    return lines.join('\n');
  };

  const update = () => {
    const a = prepare(fieldVal(root, 'a'));
    const b = prepare(fieldVal(root, 'b'));
    const grain = fieldVal(root, 'grain');
    const view = fieldVal(root, 'view');
    const items = grain === 'words' ? diffWords(a, b) : diffLines(a, b);
    const adds = items.filter((i) => i.type === 'add').length;
    const dels = items.filter((i) => i.type === 'del').length;
    const same = items.filter((i) => i.type === 'same').length;
    const total = (same + dels) + (same + adds);
    const similarity = total === 0 ? 100 : Math.round(((same * 2) / total) * 100);
    setStats(root, [
      ['added', adds], ['removed', dels], ['unchanged', same], ['similarity', `${similarity}%`],
    ]);

    const out = q(root, '[data-output]');
    if (!items.length) { out.innerHTML = ''; return; }
    const cls = { add: 'diff-add', del: 'diff-del', same: 'diff-same' };

    if (grain === 'words') {
      if (view === 'side') {
        const left = items.filter((i) => i.type !== 'add')
          .map((i) => `<span class="${cls[i.type]}">${escapeHtml(i.text)}</span>`).join('');
        const right = items.filter((i) => i.type !== 'del')
          .map((i) => `<span class="${cls[i.type]}">${escapeHtml(i.text)}</span>`).join('');
        out.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem"><div>${left}</div><div>${right}</div></div>`;
      } else {
        out.innerHTML = items.map((i) => `<span class="${cls[i.type]}">${escapeHtml(i.text)}</span>`).join('');
      }
      return;
    }

    if (view === 'inline') {
      const sign = { add: '+ ', del: '- ', same: '  ' };
      out.innerHTML = items.map((i) => (
        `<div class="${cls[i.type]}" style="white-space:pre-wrap;word-break:break-word">${sign[i.type]}${escapeHtml(i.text) || ' '}</div>`
      )).join('');
      return;
    }

    // Side by side: pair up removed/added blocks row by row.
    const rows = [];
    let i = 0;
    const cell = (item, side) => {
      if (!item) return '<div></div>';
      const sign = side === 'left' ? (item.type === 'del' ? '- ' : '  ') : (item.type === 'add' ? '+ ' : '  ');
      return `<div class="${cls[item.type]}" style="white-space:pre-wrap;word-break:break-word">${sign}${escapeHtml(item.text) || ' '}</div>`;
    };
    while (i < items.length) {
      if (items[i].type === 'same') {
        rows.push(`<div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem">${cell(items[i], 'left')}${cell(items[i], 'right')}</div>`);
        i += 1;
      } else {
        const delBlock = [];
        const addBlock = [];
        while (i < items.length && items[i].type !== 'same') {
          (items[i].type === 'del' ? delBlock : addBlock).push(items[i]);
          i += 1;
        }
        const rowsNeeded = Math.max(delBlock.length, addBlock.length);
        for (let r = 0; r < rowsNeeded; r += 1) {
          rows.push(`<div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem">${cell(delBlock[r], 'left')}${cell(addBlock[r], 'right')}</div>`);
        }
      }
    }
    out.innerHTML = rows.join('');
  };

  q(root, '[data-action="swap"]').addEventListener('click', () => {
    const aEl = q(root, '[data-field="a"]');
    const bEl = q(root, '[data-field="b"]');
    [aEl.value, bEl.value] = [bEl.value, aEl.value];
    update();
    helpers.setStatus('Swapped A and B.');
  });
  live(root, update);
}

/* --- 3. Word counter --- */
function mountCounter(root, helpers, uid) {
  const sample = 'The quick brown fox jumps over the lazy dog. The dog was not impressed, ' +
    'but the fox kept running through the forest, past the river, and over the hill. ' +
    'Running is what foxes do best.';
  root.innerHTML = intro('Live word, character, sentence and reading-time counts, plus keyword density.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Your text', sample, 12, 'Type or paste text…') +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:.75rem 1rem;align-items:end;margin-top:.6rem">' +
    selectField(uid, 'top', 'Keywords to show', [['10', 'Top 10'], ['20', 'Top 20'], ['50', 'Top 50']], '10') +
    checkField('stopwords', 'Exclude stopwords', true) +
    '</div></section><section>' + statsBox() +
    '<div class="field"><label>Keyword density</label><div data-keywords></div></div>' +
    outputPre(uid, 'Summary') + '</section></div>';

  const update = () => {
    const text = fieldVal(root, 'input');
    const stats = countText(text);
    const fmtMin = (mins) => (mins < 1 ? `${Math.round(mins * 60)} sec` : `${mins} min`);
    setStats(root, [
      ['words', stats.words],
      ['characters', stats.chars],
      ['chars (no spaces)', stats.charsNoSpaces],
      ['sentences', stats.sentences],
      ['paragraphs', stats.paragraphs],
      ['unique words', stats.uniqueWords],
      ['reading time', fmtMin(stats.readingMin)],
      ['speaking time', fmtMin(stats.speakingMin)],
    ]);
    const top = Number(fieldVal(root, 'top')) || 10;
    const keywords = fieldChecked(root, 'stopwords')
      ? stats.keywords.slice(0, top)
      : keywordList(text, { limit: top, excludeStopwords: false });
    q(root, '[data-keywords]').innerHTML = keywords.length
      ? keywords.map((k) => (
        '<div class="row" style="display:flex;align-items:center;gap:.6rem;margin:.25rem 0">' +
        `<span class="chip">${escapeHtml(k.word)}</span>` +
        `<span style="flex:1;height:.45rem;background:rgba(127,127,127,.25);border-radius:99px;overflow:hidden">` +
        `<span style="display:block;height:100%;width:${clamp(k.pct * 4, 2, 100)}%;background:currentColor;opacity:.65"></span></span>` +
        `<span class="small muted">${k.count} · ${k.pct}%</span></div>`
      )).join('')
      : '<p class="muted small">No keywords yet.</p>';
    setOutput(root, [
      `Words: ${stats.words}`,
      `Characters: ${stats.chars} (${stats.charsNoSpaces} without spaces)`,
      `Sentences: ${stats.sentences} · Paragraphs: ${stats.paragraphs}`,
      `Reading time: ${fmtMin(stats.readingMin)} · Speaking time: ${fmtMin(stats.speakingMin)}`,
      keywords.length ? `Top keyword: ${keywords[0].word} (${keywords[0].count}×, ${keywords[0].pct}%)` : '',
    ].filter(Boolean).join('\n'));
  };
  live(root, update);
}

/* --- 4. Case converter --- */
function mountCase(root, helpers, uid) {
  root.innerHTML = intro('Convert text between naming and writing cases. Handles camelCase, acronyms and mixed separators.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Input', 'hello world, this is a Test String', 6) +
    modeButtons('case', CASE_MODES, 'camel') +
    selectField(uid, 'mode', 'Case', CASE_MODES, 'camel') +
    `</section><section>${outputField(uid, 'Converted', 6)}${statsBox()}</section></div>`;

  const update = () => {
    const mode = fieldVal(root, 'mode');
    const out = convertCase(fieldVal(root, 'input'), mode);
    setOutput(root, out);
    syncModeButtons(root, 'case', mode);
    setStats(root, [['characters', [...out].length], ['words', countText(out).words]]);
  };
  wireModeButtons(root, 'case', 'mode', update);
  live(root, update);
}

/* --- 5. List sorter --- */
function mountSorter(root, helpers, uid) {
  const sample = 'banana\nApple\ncherry\napple\n10 green bottles\n2 fast cars\nBanana';
  const modes = [
    ['az', 'A → Z'], ['za', 'Z → A'], ['length', 'Shortest first'],
    ['length-desc', 'Longest first'], ['numeric', 'Numeric'], ['reverse', 'Reverse order'],
    ['shuffle', 'Shuffle'], ['dedupe', 'Remove duplicates'],
  ];
  root.innerHTML = intro('Sort, shuffle or de-duplicate a list — one item per line.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'List (one per line)', sample, 12) +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:.75rem 1rem;align-items:end;margin-top:.6rem">' +
    selectField(uid, 'mode', 'Mode', modes, 'az') +
    '<button type="button" class="btn btn-primary" data-action="shuffle">Shuffle</button></div>' +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:.6rem 1rem;margin-top:.6rem">' +
    checkField('trim', 'Trim lines', true) +
    checkField('removeEmpty', 'Remove empty lines', true) +
    checkField('caseSensitive', 'Case-sensitive') +
    `</div></section><section>${outputField(uid, 'Sorted list', 12)}${statsBox()}</section></div>`;

  const update = () => {
    const input = fieldVal(root, 'input');
    const out = sortList(input, {
      mode: fieldVal(root, 'mode'),
      trim: fieldChecked(root, 'trim'),
      removeEmpty: fieldChecked(root, 'removeEmpty'),
      caseSensitive: fieldChecked(root, 'caseSensitive'),
    });
    setOutput(root, out);
    const inLines = input.split('\n').filter((l) => l.trim() !== '').length;
    const outLines = out === '' ? 0 : out.split('\n').length;
    const unique = new Set(out.split('\n').filter(Boolean).map((l) => l.toLowerCase())).size;
    setStats(root, [['lines in', inLines], ['lines out', outLines], ['unique', unique]]);
  };
  q(root, '[data-action="shuffle"]').addEventListener('click', () => {
    q(root, '[data-field="mode"]').value = 'shuffle';
    update();
    helpers.setStatus('List shuffled.');
  });
  live(root, update);
}

/* --- 6. Find & replace --- */
function mountFindReplace(root, helpers, uid) {
  root.innerHTML = intro('Find and replace with optional regex. Matches are highlighted below; capture groups like $1 work in regex mode.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Text', 'The cat sat on the mat. Another cat watched the cat.', 8) +
    '<div class="row" style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;margin-top:.6rem">' +
    inputField(uid, 'find', 'Find', 'cat') +
    inputField(uid, 'repl', 'Replace with', 'dog') +
    '</div>' +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:.6rem 1rem;margin-top:.6rem">' +
    checkField('regex', 'Regular expression') +
    checkField('caseSensitive', 'Case-sensitive') +
    checkField('global', 'Replace all', true) +
    '</div><p class="error" data-error hidden></p></section>' +
    `<section>${outputField(uid, 'Result', 8)}${statsBox()}` +
    '<div class="field"><label>Matches</label>' +
    '<div class="output-box" data-preview style="white-space:pre-wrap;word-break:break-word;min-height:4rem"></div></div>' +
    '</section></div>';

  const update = () => {
    const text = fieldVal(root, 'input');
    const find = fieldVal(root, 'find');
    const opts = {
      regex: fieldChecked(root, 'regex'),
      caseSensitive: fieldChecked(root, 'caseSensitive'),
      global: fieldChecked(root, 'global'),
    };
    try {
      const { text: out, count } = findReplace(text, find, fieldVal(root, 'repl'), opts);
      setError(root, '');
      setOutput(root, out);
      setStats(root, [['matches', count], ['characters', [...out].length]]);
      // Highlight preview (capped for very large inputs).
      const preview = q(root, '[data-preview]');
      if (!find || text.length > 20000) {
        preview.textContent = text;
      } else {
        const pattern = opts.regex ? find : escapeRegExp(find);
        const flags = `${opts.global ? 'g' : ''}${opts.caseSensitive ? '' : 'i'}m`;
        const re = new RegExp(pattern, flags.includes('g') ? flags : `${flags}g`);
        let html = '';
        let last = 0;
        let shown = 0;
        for (const match of text.matchAll(re)) {
          if (shown >= 200) break;
          html += escapeHtml(text.slice(last, match.index));
          html += `<mark style="background:rgba(255,213,79,.55);color:inherit;border-radius:2px">${escapeHtml(match[0])}</mark>`;
          last = match.index + Math.max(match[0].length, 0);
          shown += 1;
          if (!opts.global) break;
        }
        html += escapeHtml(text.slice(last));
        preview.innerHTML = html || '<span class="muted">No matches.</span>';
      }
    } catch (err) {
      setError(root, `Invalid regular expression: ${err.message}`);
      setOutput(root, text);
      setStats(root, [['matches', 0], ['characters', [...text].length]]);
      q(root, '[data-preview]').textContent = text;
      helpers.setStatus('Invalid regular expression.');
    }
  };
  live(root, update);
}

/* --- 7. Prefix / suffix --- */
function mountPrefixSuffix(root, helpers, uid) {
  const wraps = [
    ['none', 'No wrap'], ['double', '"double quotes"'], ['single', "'single quotes'"],
    ['parentheses', '(parentheses)'], ['brackets', '[brackets]'], ['braces', '{braces}'],
    ['angle', '<angle>'], ['backticks', '`backticks`'], ['custom', 'Custom…'],
  ];
  root.innerHTML = intro('Add a prefix, suffix, wrapping characters and/or numbering to every line. Blank lines are left alone.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Lines', 'apples\nbananas\ncherries', 8) +
    '<div class="row" style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;margin-top:.6rem">' +
    inputField(uid, 'prefix', 'Prefix', '- ') +
    inputField(uid, 'suffix', 'Suffix', '') +
    selectField(uid, 'wrap', 'Wrap each line in', wraps, 'none') +
    inputField(uid, 'customWrap', 'Custom wrap (e.g. <<>>)', '<<>>') +
    '</div>' +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:.6rem 1rem;margin-top:.6rem;align-items:end">' +
    checkField('number', 'Number lines') +
    inputField(uid, 'start', 'Start', '1', 'number', 'min="0" style="max-width:6rem"') +
    inputField(uid, 'step', 'Step', '1', 'number', 'style="max-width:6rem"') +
    inputField(uid, 'pad', 'Pad zeros', '0', 'number', 'min="0" max="12" style="max-width:6rem"') +
    `</div></section><section>${outputField(uid, 'Result', 10)}${statsBox()}</section></div>`;

  const update = () => {
    const wrapValue = fieldVal(root, 'wrap');
    const out = prefixSuffix(fieldVal(root, 'input'), {
      prefix: fieldVal(root, 'prefix'),
      suffix: fieldVal(root, 'suffix'),
      wrap: wrapValue === 'custom' ? fieldVal(root, 'customWrap') : wrapValue,
      number: fieldChecked(root, 'number'),
      start: fieldNum(root, 'start', 1),
      step: fieldNum(root, 'step', 1),
      pad: fieldNum(root, 'pad', 0),
    });
    setOutput(root, out);
    setStats(root, [
      ['lines', out === '' ? 0 : out.split('\n').length],
      ['characters', [...out].length],
    ]);
  };
  live(root, update);
}

/* --- 8. Lorem generator --- */
function mountLorem(root, helpers, uid) {
  const types = [
    ['paragraphs', 'Paragraphs'], ['sentences', 'Sentences'], ['list', 'List items'],
    ['names', 'Names'], ['emails', 'Email addresses'], ['addresses', 'UK addresses'],
  ];
  root.innerHTML = intro('Placeholder text, names, emails and addresses — generated locally, nothing leaves your browser.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    selectField(uid, 'type', 'Generate', types, 'paragraphs') +
    rangeField(uid, 'countRange', 'How many', 1, 50, 3) +
    inputField(uid, 'count', 'Exact count', '3', 'number', 'min="0" max="200"') +
    '<button type="button" class="btn btn-primary" data-action="regen" style="margin-top:.6rem">Regenerate</button>' +
    `</section><section>${outputField(uid, 'Generated', 12)}${statsBox()}</section></div>`;

  const update = () => {
    const out = lorem({ type: fieldVal(root, 'type'), count: fieldNum(root, 'count', 3) });
    setOutput(root, out);
    const rangeLabel = q(root, '[data-range-value="countRange"]');
    if (rangeLabel) rangeLabel.textContent = fieldVal(root, 'count');
    setStats(root, [
      ['words', countText(out).words],
      ['characters', [...out].length],
      ['lines', out === '' ? 0 : out.split('\n').length],
    ]);
  };

  q(root, '[data-field="countRange"]').addEventListener('input', (e) => {
    q(root, '[data-field="count"]').value = e.target.value;
  });
  q(root, '[data-field="count"]').addEventListener('input', (e) => {
    q(root, '[data-field="countRange"]').value = clamp(Number(e.target.value) || 1, 1, 50);
  });
  q(root, '[data-field="type"]').addEventListener('change', (e) => {
    const defaults = { paragraphs: 3, sentences: 5, list: 8, names: 10, emails: 10, addresses: 5 };
    const next = defaults[e.target.value] ?? 3;
    q(root, '[data-field="count"]').value = next;
    q(root, '[data-field="countRange"]').value = next;
    update();
  });
  q(root, '[data-action="regen"]').addEventListener('click', () => {
    update();
    helpers.setStatus('Generated fresh placeholder text.');
  });
  live(root, update);
}

/* --- 9. Unicode inspector --- */
function mountUnicode(root, helpers, uid) {
  const sample = 'Hello\u200B w\u043Erld\u00A0!\u202E hidden tricks';
  root.innerHTML = intro('Spot invisible and deceptive characters: zero-width spaces, non-breaking spaces, Cyrillic/Greek lookalikes, bidi controls and more.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Text to inspect', sample, 6, 'Paste suspicious text…') +
    '<div class="row" style="margin-top:.6rem">' + checkField('flaggedOnly', 'Only show flagged characters', true) + '</div>' +
    `</section><section>${statsBox()}${outputPre(uid, 'Report')}</section></div>` +
    '<div class="field" style="margin-top:.75rem"><label>Characters</label><div data-table></div></div>';

  const displayChar = (item) => {
    if (item.char === ' ') return '␣';
    if (item.char === '\t') return '⇥';
    if (item.char === '\n') return '↵';
    if (item.char === '\u00A0') return '␣';
    if (item.flags.includes('zero-width') || item.flags.includes('control') || item.flags.includes('bidi')) return '∅';
    return item.char;
  };

  const update = () => {
    const items = inspectUnicode(fieldVal(root, 'input'));
    const flagged = items.filter((i) => i.flags.length > 0);
    const shown = fieldChecked(root, 'flaggedOnly') ? flagged : items;
    setStats(root, [
      ['characters', items.length],
      ['flagged', flagged.length],
      ['unique', new Set(items.map((i) => i.char)).size],
      ['UTF-8 bytes', items.reduce((sum, i) => sum + i.utf8.split(' ').length, 0)],
    ]);
    setOutput(root, shown.map((i) => (
      `${i.codePoint} ${JSON.stringify(i.char)}${i.name ? ` (${i.name})` : ''} utf8=${i.utf8} utf16=${i.utf16}` +
      (i.flags.length ? ` flags=${i.flags.join(',')}` : '')
    )).join('\n'));

    const capped = shown.slice(0, 400);
    const header = '<div class="row small muted" style="display:grid;grid-template-columns:3rem 6.5rem 1fr;gap:.6rem;padding:.3rem 0">' +
      '<span>Char</span><span>Code point</span><span>UTF-8 · UTF-16 · flags</span></div>';
    const rows = capped.map((i) => (
      '<div class="row" style="display:grid;grid-template-columns:3rem 6.5rem 1fr;gap:.6rem;padding:.3rem 0;align-items:center">' +
      `<span style="font-size:1.15rem">${escapeHtml(displayChar(i))}</span>` +
      `<span class="small">${escapeHtml(i.codePoint)}</span>` +
      `<span class="small muted">${escapeHtml(i.utf8)} · ${escapeHtml(i.utf16)}` +
      (i.name ? ` · ${escapeHtml(i.name)}` : '') +
      (i.flags.length ? ` ${i.flags.map((f) => `<span class="chip">${escapeHtml(f)}</span>`).join(' ')}` : '') +
      '</span></div>'
    )).join('');
    q(root, '[data-table]').innerHTML = shown.length
      ? header + rows + (shown.length > capped.length
        ? `<p class="muted small">Showing first ${capped.length} of ${shown.length} — the report above has them all.</p>` : '')
      : '<p class="muted small">Nothing flagged. Untick the filter to see every character.</p>';
  };
  live(root, update);
}

/* --- 10. Slug generator --- */
function mountSlug(root, helpers, uid) {
  root.innerHTML = intro('Turn titles and filenames into clean URL slugs. Accents are transliterated (café → cafe).') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Title or filename', 'My Fancy Café Project!.PNG', 3) +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:.75rem 1rem;align-items:end;margin-top:.6rem">' +
    selectField(uid, 'separator', 'Separator', [['-', 'Hyphen -'], ['_', 'Underscore _'], ['.', 'Dot .'], ['', 'None']], '-') +
    inputField(uid, 'maxLength', 'Max length (0 = none)', '0', 'number', 'min="0" max="500" style="max-width:9rem"') +
    '</div><div class="row" style="display:flex;flex-wrap:wrap;gap:.6rem 1rem;margin-top:.6rem">' +
    checkField('filename', 'Keep file extension') +
    checkField('uppercase', 'UPPERCASE') +
    `</div></section><section>${outputField(uid, 'Slug', 3)}${statsBox()}` +
    '<p class="small muted" data-url-preview></p></section></div>';

  const update = () => {
    const separator = fieldVal(root, 'separator');
    let slug = slugify(fieldVal(root, 'input'), {
      separator,
      filename: fieldChecked(root, 'filename'),
    });
    const maxLength = fieldNum(root, 'maxLength', 0);
    if (maxLength > 0 && slug.length > maxLength) {
      slug = slug.slice(0, maxLength);
      if (separator) slug = slug.replace(new RegExp(`${escapeRegExp(separator)}+$`), '');
    }
    if (fieldChecked(root, 'uppercase')) slug = slug.toUpperCase();
    setOutput(root, slug);
    setStats(root, [['length', slug.length], ['words', slug ? slug.split(separator || '-').filter(Boolean).length : 0]]);
    q(root, '[data-url-preview]').textContent = slug && !fieldChecked(root, 'filename')
      ? `vorhand.co.uk/${slug}` : '';
  };
  live(root, update);
}

/* --- 11. Morse translator --- */
function mountMorse(root, helpers, uid) {
  root.innerHTML = intro('Translate to and from Morse code, then play it as audio. Auto-detect works out the direction for you.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Input', 'SOS help is on the way', 6) +
    '<div class="row" style="display:flex;flex-wrap:wrap;gap:.75rem 1rem;align-items:end;margin-top:.6rem">' +
    selectField(uid, 'direction', 'Direction', [['auto', 'Auto-detect'], ['encode', 'Text → Morse'], ['decode', 'Morse → Text']], 'auto') +
    '<button type="button" class="btn btn-ghost" data-action="swap">Swap</button></div>' +
    rangeField(uid, 'wpm', 'Speed (WPM)', 5, 40, 18) +
    rangeField(uid, 'freq', 'Tone (Hz)', 400, 900, 650, 10) +
    '<div class="row" style="display:flex;gap:.6rem;align-items:center;margin-top:.4rem">' +
    '<button type="button" class="btn btn-primary" data-action="play">▶ Play</button>' +
    '<button type="button" class="btn btn-ghost" data-action="stop">■ Stop</button>' +
    '<span data-indicator aria-hidden="true" style="width:.8rem;height:.8rem;border-radius:50%;background:currentColor;opacity:.15;display:inline-block"></span>' +
    '<span class="small muted" data-play-state></span></div>' +
    `</section><section>${outputField(uid, 'Translation', 6)}${statsBox()}</section></div>`;

  let audio = null; // { ctx, osc, gain, timers: [] }

  const currentMorse = () => {
    const input = fieldVal(root, 'input');
    const direction = fieldVal(root, 'direction');
    const looksMorse = /^[.\-/\s|•·_]+$/.test(input.trim()) && /[.\-]/.test(input);
    const decode = direction === 'decode' || (direction === 'auto' && looksMorse);
    return decode ? input : morseEncode(input);
  };

  const update = () => {
    const input = fieldVal(root, 'input');
    const direction = fieldVal(root, 'direction');
    const looksMorse = /^[.\-/\s|•·_]+$/.test(input.trim()) && /[.\-]/.test(input);
    const decode = direction === 'decode' || (direction === 'auto' && looksMorse);
    const out = decode ? morseDecode(input) : morseEncode(input);
    setOutput(root, out);
    const wpm = fieldNum(root, 'wpm', 18);
    const freq = fieldNum(root, 'freq', 650);
    q(root, '[data-range-value="wpm"]').textContent = wpm;
    q(root, '[data-range-value="freq"]').textContent = freq;
    const units = [...currentMorse()].reduce((sum, ch) => {
      if (ch === '.') return sum + 2;
      if (ch === '-') return sum + 4;
      if (ch === '/') return sum + 4;
      return sum + 2;
    }, 0);
    setStats(root, [
      ['direction', decode ? 'Morse → Text' : 'Text → Morse'],
      ['characters', [...out].length],
      ['play time', `${round1((units * 1200) / wpm / 1000)} sec`],
    ]);
  };

  const stop = (announce = true) => {
    if (!audio) return;
    audio.timers.forEach(clearTimeout);
    try { audio.gain.gain.cancelScheduledValues(audio.ctx.currentTime); } catch { /* already stopped */ }
    try { audio.osc.stop(); } catch { /* already stopped */ }
    try { audio.ctx.close(); } catch { /* already closed */ }
    audio = null;
    q(root, '[data-indicator]').style.opacity = '.15';
    q(root, '[data-play-state]').textContent = '';
    if (announce) helpers.setStatus('Morse playback stopped.');
  };

  const play = () => {
    const code = currentMorse().replace(/[•·]/g, '.').replace(/_/g, '-');
    if (!/[.\-]/.test(code)) {
      helpers.setStatus('Nothing to play — add some text or Morse first.');
      return;
    }
    const AudioCtor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtor) {
      helpers.setStatus('Web Audio is not available in this browser.');
      return;
    }
    stop(false);
    const ctx = new AudioCtor();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = fieldNum(root, 'freq', 650);
    gain.gain.value = 0;
    osc.connect(gain).connect(ctx.destination);

    const unit = 1200 / fieldNum(root, 'wpm', 18) / 1000; // seconds per dot
    let t = ctx.currentTime + 0.05;
    const timers = [];
    const indicator = q(root, '[data-indicator]');
    const beep = (durationUnits) => {
      const dur = durationUnits * unit;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.005);
      gain.gain.setValueAtTime(0.2, t + Math.max(dur - 0.005, 0.005));
      gain.gain.linearRampToValueAtTime(0, t + dur);
      const startMs = Math.max(0, (t - ctx.currentTime) * 1000);
      timers.push(setTimeout(() => { indicator.style.opacity = '1'; }, startMs));
      timers.push(setTimeout(() => { indicator.style.opacity = '.15'; }, startMs + dur * 1000));
      t += dur + unit; // gap between symbols
    };
    for (const token of code.split(/\s+/).filter(Boolean)) {
      if (token === '/') { t += unit * 4; continue; }
      for (const symbol of token) {
        if (symbol === '.') beep(1);
        else if (symbol === '-') beep(3);
      }
      t += unit * 2; // extra gap between letters
    }
    osc.start();
    osc.stop(t + 0.1);
    audio = { ctx, osc, gain, timers };
    q(root, '[data-play-state]').textContent = 'Playing…';
    helpers.setStatus('Playing Morse code.');
    timers.push(setTimeout(() => {
      stop(false);
      helpers.setStatus('Morse playback finished.');
    }, Math.max(0, (t - ctx.currentTime) * 1000) + 150));
  };

  q(root, '[data-action="play"]').addEventListener('click', play);
  q(root, '[data-action="stop"]').addEventListener('click', () => stop(true));
  q(root, '[data-action="swap"]').addEventListener('click', () => {
    stop(false);
    const inputEl = q(root, '[data-field="input"]');
    inputEl.value = q(root, '[data-output]').value;
    const dirEl = q(root, '[data-field="direction"]');
    dirEl.value = 'auto';
    update();
  });
  live(root, update);
  return () => stop(false);
}

/* --- 12. NATO phonetic --- */
function mountNato(root, helpers, uid) {
  const reference = Object.entries(NATO_MAP)
    .filter(([ch]) => /[A-Z]/.test(ch))
    .map(([ch, word]) => `<span class="chip">${ch} · ${escapeHtml(word)}</span>`)
    .join(' ');
  root.innerHTML = intro('Spell anything out clearly over the phone — postcodes, codes, names.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Text to spell', 'AB12 3CD', 4) +
    selectField(uid, 'format', 'Format', [['inline', 'Inline'], ['lines', 'One word per line'], ['table', 'Letter — word']], 'inline') +
    `</section><section>${outputField(uid, 'Phonetic', 6)}${statsBox()}</section></div>` +
    `<details style="margin-top:.75rem"><summary class="small muted">Full alphabet reference</summary>` +
    `<div class="row" style="display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.5rem">${reference}</div></details>`;

  const update = () => {
    const input = fieldVal(root, 'input');
    const format = fieldVal(root, 'format');
    let out;
    if (format === 'inline') {
      out = nato(input);
    } else {
      out = input.split(/\s+/).filter(Boolean).map((word) => [...word.toUpperCase()]
        .map((ch) => NATO_MAP[ch] ? (format === 'table' ? `${ch} — ${NATO_MAP[ch]}` : NATO_MAP[ch]) : null)
        .filter(Boolean).join('\n')).filter(Boolean).join('\n\n');
    }
    setOutput(root, out);
    setStats(root, [
      ['characters spelled', [...input.replace(/\s/g, '')].length],
      ['words', input.split(/\s+/).filter(Boolean).length],
    ]);
  };
  live(root, update);
}

/* --- 13. Fancy text --- */
function mountFancy(root, helpers, uid) {
  const styles = [
    ['bold', '𝐁𝐨𝐥𝐝'], ['italic', '𝐼𝑡𝑎𝑙𝑖𝑐'], ['monospace', '𝙼𝚘𝚗𝚘'],
    ['bubble', 'Ⓑⓤⓑⓑⓛⓔ'], ['upside', 'uʍop ǝpᴉsdn'], ['zalgo', 'Z̷a̷l̷g̷o̷'],
  ];
  root.innerHTML = intro('Unicode text styles for bios, usernames and messages. Zalgo intensity controls the chaos.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Your text', 'Hello world 123', 4) +
    modeButtons('fancy', styles, 'bold') +
    selectField(uid, 'style', 'Style', styles, 'bold') +
    rangeField(uid, 'intensity', 'Zalgo intensity', 0, 12, 4) +
    '<button type="button" class="btn btn-ghost" data-action="regen">Regenerate zalgo</button>' +
    `</section><section>${outputField(uid, 'Fancy output', 4)}${statsBox()}` +
    '<p class="small muted">Note: fancy Unicode can confuse screen readers — use sparingly.</p></section></div>';

  const update = () => {
    const style = fieldVal(root, 'style');
    const intensity = fieldNum(root, 'intensity', 4);
    q(root, '[data-range-value="intensity"]').textContent = intensity;
    const out = fancyText(fieldVal(root, 'input'), style, intensity);
    setOutput(root, out);
    syncModeButtons(root, 'fancy', style);
    setStats(root, [['characters', [...out].length], ['style', style]]);
  };
  wireModeButtons(root, 'fancy', 'style', update);
  q(root, '[data-action="regen"]').addEventListener('click', update);
  live(root, update);
}

/* --- 14. Readability analyzer --- */
function mountReadability(root, helpers, uid) {
  const sample = 'The report was written by the committee over several months. ' +
    'It explains, in considerable detail, how the organisation might improve the way that it communicates ' +
    'with the people who use its services every single day of the week. Short sentences help. ' +
    'Clear words help too. When a sentence is short, readers follow it easily, and the message lands first time.';
  root.innerHTML = intro('Flesch reading ease and Flesch–Kincaid grade level, with flags for long sentences and passive voice.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Your text', sample, 12, 'Paste a paragraph or two…') +
    `</section><section>${statsBox()}` +
    '<div class="field"><label>Warnings</label><div data-warnings></div></div>' +
    outputPre(uid, 'Summary') + '</section></div>' +
    '<div class="field" style="margin-top:.75rem"><label>Long sentences (over 20 words)</label><div data-long></div></div>';

  const levelLabel = (flesch) => {
    if (flesch >= 90) return 'Very easy';
    if (flesch >= 80) return 'Easy';
    if (flesch >= 70) return 'Fairly easy';
    if (flesch >= 60) return 'Standard';
    if (flesch >= 50) return 'Fairly difficult';
    if (flesch >= 30) return 'Difficult';
    return 'Very difficult';
  };

  const update = () => {
    const r = readability(fieldVal(root, 'input'));
    setStats(root, [
      ['Flesch score', r.flesch],
      ['reading level', levelLabel(r.flesch)],
      ['grade level', r.grade],
      ['words', r.words],
      ['sentences', r.sentences],
      ['avg sentence', `${r.avgSentenceLength} words`],
      ['long sentences', r.longSentences],
      ['passive spots', r.passiveCount],
    ]);
    q(root, '[data-warnings]').innerHTML = r.warnings
      .map((w) => `<p class="small" style="margin:.25rem 0">• ${escapeHtml(w)}</p>`).join('');
    q(root, '[data-long]').innerHTML = r.longSentenceList.length
      ? r.longSentenceList.map((s, i) => (
        `<p class="small" style="margin:.35rem 0"><span class="chip">${i + 1} · ${countText(s).words} words</span> ${escapeHtml(s)}</p>`
      )).join('')
      : '<p class="muted small">None — nice and punchy.</p>';
    setOutput(root, [
      `Flesch reading ease: ${r.flesch} (${levelLabel(r.flesch)})`,
      `Flesch–Kincaid grade: ${r.grade}`,
      `Words: ${r.words} · Sentences: ${r.sentences} · Syllables: ${r.syllables}`,
      `Average sentence: ${r.avgSentenceLength} words · Long sentences: ${r.longSentences} · Passive spots: ${r.passiveCount}`,
      ...r.warnings.map((w) => `- ${w}`),
    ].join('\n'));
  };
  live(root, update);
}

/* --- 15. Punctuation normalizer --- */
function mountPunctuation(root, helpers, uid) {
  const sample = '“Hello,” she said… ‘It’s a test — really!’ The range was 10–20, not 10-20.';
  const modes = [['straight', 'Straighten ( " \' ... -- )'], ['curly', 'Curlify ( “ ” ‘ ’ … — )']];
  root.innerHTML = intro('Convert between typographic (“curly”) punctuation and plain ASCII (“straight”) punctuation.') +
    '<div class="tool-grid" style="align-items:start"><section>' +
    textField(uid, 'input', 'Input', sample, 8) +
    modeButtons('punct', modes, 'straight') +
    selectField(uid, 'mode', 'Convert to', modes, 'straight') +
    `</section><section>${outputField(uid, 'Converted', 8)}${statsBox()}</section></div>`;

  const update = () => {
    const input = fieldVal(root, 'input');
    const mode = fieldVal(root, 'mode');
    const out = normalizePunctuation(input, mode);
    setOutput(root, out);
    syncModeButtons(root, 'punct', mode);
    const a = [...input];
    const b = [...out];
    let changed = Math.abs(a.length - b.length);
    for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
      if (a[i] !== b[i]) changed += 1;
    }
    setStats(root, [
      ['characters changed', changed],
      ['curly quotes left', (out.match(/[“”‘’]/g) || []).length],
      ['characters', b.length],
    ]);
  };
  wireModeButtons(root, 'punct', 'mode', update);
  live(root, update);
}

/* ------------------------------------------------------------------ */
/* Dispatcher                                                          */
/* ------------------------------------------------------------------ */

const MOUNTERS = {
  'text-markdown-cleaner': mountCleaner,
  'text-diff': mountDiff,
  'word-counter': mountCounter,
  'case-converter': mountCase,
  'list-sorter': mountSorter,
  'find-replace': mountFindReplace,
  'prefix-suffix': mountPrefixSuffix,
  'lorem-generator': mountLorem,
  'unicode-inspector': mountUnicode,
  'slug-generator': mountSlug,
  'morse-translator': mountMorse,
  'nato-phonetic': mountNato,
  'fancy-text': mountFancy,
  'readability-analyzer': mountReadability,
  'punctuation-normalizer': mountPunctuation,
};

export function mountCatA(id, root, helpers = {}) {
  const h = {
    copy: () => {},
    download: () => {},
    setStatus: () => {},
    ...(helpers || {}),
  };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${escapeHtml(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-a-${mountSeq}`;
  root.dataset.toolId = id;
  const cleanup = mounter(root, h, uid);
  h.setStatus('Ready.');
  return typeof cleanup === 'function' ? cleanup : () => {};
}
