// Category C tools (31-42) PDFs, Files & Data Formats for vorhand.co.uk Tools Phase 3.
// Vanilla ES module: no imports, no external dependencies, no network requests.
// Pure functions are DOM-free and node-testable; mountCatC builds the UI.
// PDF merge/split, ZIP and QR encoding are implemented from scratch here
// (no pdf-lib / JSZip / qrcode) so the static site stays dependency-free.
import { encodeQr, qrToSvg, qrByteCapacity, qrFormatBits } from './tools-qr.js?v=1.73.0';

export const CAT_C_IDS = [
  'pdf-merger-splitter-and-page-extractor',
  'images-to-pdf-converter',
  'csv-to-json-to-markdown-table-converter',
  'yaml-to-json-to-toml-converter',
  'xml-formatter-and-xml-to-json-converter',
  'html-table-rich-text-to-markdown-converter',
  'client-side-zip-creator-and-extractor',
  'file-size-and-bandwidth-transfer-calculator',
  'sql-formatter-and-minifier',
  'env-env-to-json-config-converter',
  'text-csv-to-ics-calendar-event-generator',
  'vcard-vcf-contact-qr-and-file-generator',
];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export function formatBytesC(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024; let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i += 1; }
  return `${v >= 100 ? Math.round(v) : Math.round(v * 100) / 100} ${units[i]}`;
}
const isPlainObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/* ================= 33. CSV / JSON / Markdown table ================= */

export function detectDelimiter(text) {
  const first = String(text || '').split(/\r?\n/).find((l) => l.trim() !== '') || '';
  let best = ','; let bestCount = -1;
  for (const d of [',', ';', '\t', '|']) {
    let count = 0; let inQ = false;
    for (const ch of first) {
      if (ch === '"') inQ = !inQ;
      else if (ch === d && !inQ) count += 1;
    }
    if (count > bestCount) { bestCount = count; best = d; }
  }
  return best;
}

export function parseCsv(text, delimiter) {
  const src = String(text ?? '').replace(/^\uFEFF/, '');
  const delim = delimiter && delimiter !== 'auto' ? delimiter : detectDelimiter(src);
  const rows = [];
  let row = []; let cell = ''; let inQuotes = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i += 1; } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') inQuotes = true;
    else if (ch === delim) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0].trim() !== '') rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (inQuotes) throw new Error('CSV has an unclosed quoted field.');
  row.push(cell);
  if (row.length > 1 || row[0].trim() !== '') rows.push(row);
  return { delimiter: delim, rows };
}

const coerceCell = (v) => {
  const s = String(v).trim();
  if (s === '') return '';
  if (/^(true|false)$/i.test(s)) return s.toLowerCase() === 'true';
  if (/^-?\d+$/.test(s) && String(Number(s)) === s.replace(/^(-?)0+(?=\d)/, '$1')) return Number(s);
  if (/^-?(\d+\.\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return Number(s);
  return v;
};

export function csvToObjects(text, { delimiter = 'auto', header = true, types = true } = {}) {
  const { rows } = parseCsv(text, delimiter);
  if (!rows.length) return [];
  const width = Math.max(...rows.map((r) => r.length));
  const norm = rows.map((r) => [...r, ...Array(width - r.length).fill('')]);
  if (!header) return norm.map((r) => r.map((c) => (types ? coerceCell(c) : c)));
  const heads = norm[0].map((h, i) => String(h).trim() || `column_${i + 1}`);
  const seen = new Map();
  const uniq = heads.map((h) => { const n = (seen.get(h) || 0) + 1; seen.set(h, n); return n > 1 ? `${h}_${n}` : h; });
  return norm.slice(1).map((r) => Object.fromEntries(uniq.map((h, i) => [h, types ? coerceCell(r[i]) : r[i]])));
}

const csvEscape = (v, delim) => {
  const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return s.includes(delim) || /["\n\r]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
};

export function objectsToCsv(data, delimiter = ',') {
  const arr = Array.isArray(data) ? data : [data];
  if (!arr.length) return '';
  if (arr.every((r) => Array.isArray(r))) {
    return arr.map((r) => r.map((c) => csvEscape(c, delimiter)).join(delimiter)).join('\n');
  }
  const heads = [];
  for (const r of arr) {
    if (!isPlainObj(r)) throw new Error('JSON must be an array of objects (or an array of arrays).');
    for (const k of Object.keys(r)) if (!heads.includes(k)) heads.push(k);
  }
  const lines = [heads.map((h) => csvEscape(h, delimiter)).join(delimiter)];
  for (const r of arr) lines.push(heads.map((h) => csvEscape(r[h], delimiter)).join(delimiter));
  return lines.join('\n');
}

export function rowsToMarkdownTable(rows) {
  if (!rows.length) return '';
  const width = Math.max(...rows.map((r) => r.length));
  const norm = rows.map((r) => [...r, ...Array(width - r.length).fill('')]);
  const cell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
  const out = [`| ${norm[0].map(cell).join(' | ')} |`, `| ${norm[0].map(() => '---').join(' | ')} |`];
  for (const r of norm.slice(1)) out.push(`| ${r.map(cell).join(' | ')} |`);
  return out.join('\n');
}

export function markdownTableToRows(text) {
  const lines = String(text || '').split(/\r?\n/).filter((l) => l.includes('|'));
  const rows = [];
  for (const line of lines) {
    const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
    const cells = [];
    let cur = '';
    for (let i = 0; i < trimmed.length; i += 1) {
      if (trimmed[i] === '\\' && trimmed[i + 1] === '|') { cur += '|'; i += 1; }
      else if (trimmed[i] === '|') { cells.push(cur.trim()); cur = ''; }
      else cur += trimmed[i];
    }
    cells.push(cur.trim());
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
    rows.push(cells.map((c) => c.replace(/<br\s*\/?>/gi, '\n')));
  }
  return rows;
}

export function convertTable(input, from, to, opts = {}) {
  const delim = opts.delimiter === 'tab' ? '\t' : opts.delimiter || 'auto';
  let rows; let objects = null;
  if (from === 'csv') {
    rows = parseCsv(input, delim).rows;
    objects = csvToObjects(input, { delimiter: delim, header: opts.header !== false, types: opts.types !== false });
  } else if (from === 'json') {
    let data;
    try { data = JSON.parse(input); } catch (e) { throw new Error(`Invalid JSON: ${e.message}`); }
    objects = Array.isArray(data) ? data : [data];
    const csv = objectsToCsv(objects, delim === 'auto' ? ',' : delim);
    rows = parseCsv(csv, delim === 'auto' ? ',' : delim).rows;
  } else if (from === 'markdown') {
    rows = markdownTableToRows(input);
    if (!rows.length) throw new Error('No Markdown table found (lines need | separators).');
    objects = csvToObjects(objectsToCsv(rows), { header: opts.header !== false, types: opts.types !== false });
  } else throw new Error(`Unknown input format ${from}`);
  if (to === 'json') return JSON.stringify(objects, null, 2);
  if (to === 'csv') return objectsToCsv(rows, delim === 'auto' ? ',' : delim);
  if (to === 'markdown') return rowsToMarkdownTable(rows);
  throw new Error(`Unknown output format ${to}`);
}

/* ================= 34. YAML / JSON / TOML (common subset) ================= */

function yamlScalar(raw, lineNo) {
  const s = raw.trim();
  if (s === '' || s === '~' || /^null$/i.test(s)) return null;
  if (/^(true|false)$/i.test(s)) return s.toLowerCase() === 'true';
  if (/^-?\d+$/.test(s)) return Number(s);
  if (/^-?(\d+\.\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return Number(s);
  if (s.startsWith('"') && s.endsWith('"')) { try { return JSON.parse(s); } catch { throw new Error(`YAML line ${lineNo}: bad double-quoted string.`); } }
  if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
  if (s.startsWith('[') || s.startsWith('{')) return parseFlow(s, lineNo);
  return s;
}
function splitFlow(inner) {
  const parts = []; let cur = ''; let depth = 0; let quote = null;
  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (quote) { cur += ch; if (ch === quote && inner[i - 1] !== '\\') quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if ('[{'.includes(ch)) depth += 1;
    if (']}'.includes(ch)) depth -= 1;
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim() !== '') parts.push(cur);
  return parts;
}
function parseFlow(s, lineNo) {
  const t = s.trim();
  if (t.startsWith('[') && t.endsWith(']')) {
    const inner = t.slice(1, -1).trim();
    return inner === '' ? [] : splitFlow(inner).map((p) => yamlScalar(p, lineNo));
  }
  if (t.startsWith('{') && t.endsWith('}')) {
    const inner = t.slice(1, -1).trim();
    const obj = {};
    if (inner) for (const part of splitFlow(inner)) {
      const idx = part.indexOf(':');
      if (idx < 0) throw new Error(`YAML line ${lineNo}: expected key: value in flow mapping.`);
      obj[String(yamlScalar(part.slice(0, idx), lineNo))] = yamlScalar(part.slice(idx + 1), lineNo);
    }
    return obj;
  }
  throw new Error(`YAML line ${lineNo}: unclosed flow collection.`);
}
const stripYamlComment = (line) => {
  let quote = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) { if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).replace(/\s+$/, '');
  }
  return line;
};

export function parseYaml(text) {
  const rawLines = String(text ?? '').split(/\r?\n/);
  const lines = [];
  rawLines.forEach((raw, i) => {
    if (raw.includes('\t')) throw new Error(`YAML line ${i + 1}: tabs are not allowed for indentation.`);
    const noComment = stripYamlComment(raw);
    if (noComment.trim() === '' || noComment.trim() === '---' || noComment.trim() === '...') return;
    const indent = noComment.length - noComment.replace(/^ +/, '').length;
    lines.push({ indent, content: noComment.trim(), lineNo: i + 1 });
  });
  if (!lines.length) return null;
  let pos = 0;
  function parseBlock(indent) {
    if (pos >= lines.length) return null;
    if (lines[pos].content === '-' || lines[pos].content.startsWith('- ')) return parseList(indent);
    if (/^[^:\[\]{},]+:(\s|$)/.test(lines[pos].content)) return parseMap(indent);
    const v = yamlScalar(lines[pos].content, lines[pos].lineNo); pos += 1; return v;
  }
  function parseMap(indent) {
    const obj = {};
    while (pos < lines.length && lines[pos].indent === indent
      && !lines[pos].content.startsWith('- ') && lines[pos].content !== '-') {
      const { content, lineNo } = lines[pos];
      const m = content.match(/^("(?:[^"\\]|\\.)*"|'[^']*'|[^:]+?):(?:\s+(.*))?$/);
      if (!m) throw new Error(`YAML line ${lineNo}: expected "key: value".`);
      const key = String(yamlScalar(m[1].trim(), lineNo));
      const rest = (m[2] ?? '').trim();
      pos += 1;
      if (rest === '|' || rest === '>' || rest === '|-' || rest === '>-') {
        const parts = [];
        let blockIndent = null;
        while (pos < lines.length && lines[pos].indent > indent) {
          if (blockIndent == null) blockIndent = lines[pos].indent;
          parts.push(' '.repeat(Math.max(0, lines[pos].indent - blockIndent)) + lines[pos].content);
          pos += 1;
        }
        obj[key] = (rest.startsWith('>') ? parts.join(' ') : parts.join('\n')) + (rest.endsWith('-') ? '' : '\n');
      } else if (rest !== '') obj[key] = yamlScalar(rest, lineNo);
      else if (pos < lines.length && lines[pos].indent > indent) obj[key] = parseBlock(lines[pos].indent);
      else if (pos < lines.length && lines[pos].indent === indent
        && (lines[pos].content === '-' || lines[pos].content.startsWith('- '))) obj[key] = parseList(indent);
      else obj[key] = null;
    }
    return obj;
  }
  function parseList(indent) {
    const arr = [];
    while (pos < lines.length && lines[pos].indent === indent
      && (lines[pos].content === '-' || lines[pos].content.startsWith('- '))) {
      const { content, lineNo } = lines[pos];
      const rest = content === '-' ? '' : content.slice(2).trim();
      if (rest === '') {
        pos += 1;
        arr.push(pos < lines.length && lines[pos].indent > indent ? parseBlock(lines[pos].indent) : null);
      } else if (/^[^:\[\]{},]+:(\s|$)/.test(rest)) {
        // inline first key of a mapping inside the list item
        lines[pos] = { indent: indent + 2, content: rest, lineNo };
        arr.push(parseMap(indent + 2));
      } else { arr.push(yamlScalar(rest, lineNo)); pos += 1; }
    }
    return arr;
  }
  const result = parseBlock(lines[0].indent);
  if (pos < lines.length) throw new Error(`YAML line ${lines[pos].lineNo}: unexpected indentation or content.`);
  return result;
}

const yamlNeedsQuote = (s) => s === '' || /^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(s) || /:\s|\s#|\n/.test(s)
  || /^(true|false|null|~)$/i.test(s) || /^-?[\d.]+$/.test(s);
export function toYaml(value, indent = 0) {
  const pad = ' '.repeat(indent);
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  if (typeof value === 'string') return yamlNeedsQuote(value) ? JSON.stringify(value) : value;
  if (Array.isArray(value)) {
    if (!value.length) return '[]';
    return value.map((item) => {
      if (isPlainObj(item) || Array.isArray(item)) {
        const inner = toYaml(item, indent + 2);
        return `${pad}- ${inner.trimStart()}`;
      }
      return `${pad}- ${toYaml(item, 0)}`;
    }).join('\n');
  }
  const entries = Object.entries(value);
  if (!entries.length) return '{}';
  return entries.map(([k, v]) => {
    const key = yamlNeedsQuote(k) ? JSON.stringify(k) : k;
    if (isPlainObj(v) && Object.keys(v).length) return `${pad}${key}:\n${toYaml(v, indent + 2)}`;
    if (Array.isArray(v) && v.length) return `${pad}${key}:\n${toYaml(v, indent)}`;
    return `${pad}${key}: ${toYaml(v, 0)}`;
  }).join('\n');
}

function tomlScalar(raw, lineNo) {
  const s = raw.trim();
  if (s.startsWith('"') && s.endsWith('"')) { try { return JSON.parse(s); } catch { throw new Error(`TOML line ${lineNo}: bad string.`); } }
  if (s.startsWith("'") && s.endsWith("'")) return s.slice(1, -1);
  if (/^(true|false)$/.test(s)) return s === 'true';
  if (/^-?\d[\d_]*$/.test(s)) return Number(s.replace(/_/g, ''));
  if (/^-?(\d[\d_]*\.\d+|\d[\d_]*)([eE][+-]?\d+)?$/.test(s) && /[.eE]/.test(s)) return Number(s.replace(/_/g, ''));
  if (/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?)?/.test(s)) return s; // dates kept as strings
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    return inner === '' ? [] : splitFlow(inner).map((p) => tomlScalar(p, lineNo));
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    const obj = {}; const inner = s.slice(1, -1).trim();
    if (inner) for (const part of splitFlow(inner)) {
      const idx = part.indexOf('=');
      if (idx < 0) throw new Error(`TOML line ${lineNo}: expected key = value in inline table.`);
      obj[part.slice(0, idx).trim().replace(/^"|"$/g, '')] = tomlScalar(part.slice(idx + 1), lineNo);
    }
    return obj;
  }
  throw new Error(`TOML line ${lineNo}: unsupported or invalid value "${s.slice(0, 40)}".`);
}
const tomlKeyPath = (s) => splitFlow(s.replace(/\./g, ',')).map((p) => p.trim().replace(/^"|"$/g, '').replace(/^'|'$/g, ''));

export function parseToml(text) {
  const root = {};
  let current = root;
  const lines = String(text ?? '').split(/\r?\n/);
  lines.forEach((raw, i) => {
    const lineNo = i + 1;
    let line = '';
    let quote = null;
    for (let j = 0; j < raw.length; j += 1) {
      const ch = raw[j];
      if (quote) { line += ch; if (ch === quote && raw[j - 1] !== '\\') quote = null; continue; }
      if (ch === '"' || ch === "'") { quote = ch; line += ch; continue; }
      if (ch === '#') break;
      line += ch;
    }
    line = line.trim();
    if (!line) return;
    const tableArr = line.match(/^\[\[(.+)\]\]$/);
    const table = line.match(/^\[(.+)\]$/);
    if (tableArr || table) {
      const path = tomlKeyPath((tableArr || table)[1]);
      let node = root;
      path.forEach((key, idx) => {
        const last = idx === path.length - 1;
        if (last && tableArr) {
          if (!Array.isArray(node[key])) node[key] = [];
          const item = {}; node[key].push(item); current = item;
        } else {
          if (Array.isArray(node[key])) node = node[key][node[key].length - 1];
          if (!isPlainObj(node[key])) node[key] = {};
          node = node[key];
          if (last) current = node;
        }
      });
      return;
    }
    const eq = line.indexOf('=');
    if (eq < 0) throw new Error(`TOML line ${lineNo}: expected key = value.`);
    const path = tomlKeyPath(line.slice(0, eq).trim());
    const value = tomlScalar(line.slice(eq + 1), lineNo);
    let node = current;
    path.forEach((key, idx) => {
      if (idx === path.length - 1) node[key] = value;
      else { if (!isPlainObj(node[key])) node[key] = {}; node = node[key]; }
    });
  });
  return root;
}

const tomlKey = (k) => (/^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k));
function tomlValue(v) {
  if (v === null || v === undefined) throw new Error('TOML has no null value — remove nulls or use an empty string.');
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return `[${v.map(tomlValue).join(', ')}]`;
  if (isPlainObj(v)) return `{ ${Object.entries(v).map(([k, val]) => `${tomlKey(k)} = ${tomlValue(val)}`).join(', ')} }`;
  return JSON.stringify(String(v));
}
export function toToml(value) {
  if (!isPlainObj(value)) throw new Error('TOML root must be a table/object.');
  const lines = [];
  const emit = (obj, path) => {
    const scalars = Object.entries(obj).filter(([, v]) => !isPlainObj(v)
      && !(Array.isArray(v) && v.length && v.every(isPlainObj)));
    const tables = Object.entries(obj).filter(([, v]) => isPlainObj(v));
    const tableArrs = Object.entries(obj).filter(([, v]) => Array.isArray(v) && v.length && v.every(isPlainObj));
    if (path.length) lines.push('', `[${path.map(tomlKey).join('.')}]`);
    for (const [k, v] of scalars) lines.push(`${tomlKey(k)} = ${tomlValue(v)}`);
    for (const [k, v] of tables) emit(v, [...path, k]);
    for (const [k, v] of tableArrs) {
      for (const item of v) {
        lines.push('', `[[${[...path, k].map(tomlKey).join('.')}]]`);
        const sub = { ...item };
        const nested = Object.entries(sub).filter(([, val]) => isPlainObj(val));
        for (const [sk, sv] of Object.entries(sub).filter(([, val]) => !isPlainObj(val))) {
          lines.push(`${tomlKey(sk)} = ${tomlValue(sv)}`);
        }
        for (const [sk, sv] of nested) emit(sv, [...path, k, sk]);
      }
    }
  };
  emit(value, []);
  return lines.join('\n').replace(/^\n+/, '') + '\n';
}

export function convertConfig(input, from, to) {
  let data;
  if (from === 'json') { try { data = JSON.parse(input); } catch (e) { throw new Error(`Invalid JSON: ${e.message}`); } }
  else if (from === 'yaml') data = parseYaml(input);
  else if (from === 'toml') data = parseToml(input);
  else throw new Error(`Unknown format ${from}`);
  if (to === 'json') return JSON.stringify(data, null, 2);
  if (to === 'yaml') return toYaml(data) + '\n';
  if (to === 'toml') return toToml(data);
  throw new Error(`Unknown format ${to}`);
}

/* ================= 35. XML ================= */

const xmlUnescape = (s) => String(s).replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&amp;/g, '&');
const xmlEscape = (s, attr = false) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(attr ? /"/g : /$^/, '&quot;');

export function parseXml(text) {
  const src = String(text ?? '');
  let i = 0;
  const lineAt = (pos) => src.slice(0, pos).split('\n').length;
  const fail = (msg, pos = i) => { throw new Error(`XML line ${lineAt(pos)}: ${msg}`); };
  function parseNodes(endTag) {
    const nodes = [];
    while (i < src.length) {
      if (src.startsWith('<!--', i)) {
        const end = src.indexOf('-->', i + 4);
        if (end < 0) fail('unclosed comment');
        i = end + 3; continue;
      }
      if (src.startsWith('<![CDATA[', i)) {
        const end = src.indexOf(']]>', i + 9);
        if (end < 0) fail('unclosed CDATA');
        nodes.push({ type: 'text', value: src.slice(i + 9, end) });
        i = end + 3; continue;
      }
      if (src.startsWith('<?', i)) {
        const end = src.indexOf('?>', i + 2);
        if (end < 0) fail('unclosed processing instruction');
        i = end + 2; continue;
      }
      if (/^<!DOCTYPE/i.test(src.slice(i, i + 9))) {
        let depth = 0;
        while (i < src.length) {
          if (src[i] === '[') depth += 1;
          if (src[i] === ']') depth -= 1;
          if (src[i] === '>' && depth <= 0) { i += 1; break; }
          i += 1;
        }
        continue;
      }
      if (src.startsWith('</', i)) {
        const m = src.slice(i).match(/^<\/\s*([^\s>]+)\s*>/);
        if (!m) fail('malformed closing tag');
        if (!endTag) fail(`unexpected closing tag </${m[1]}>`);
        if (m[1] !== endTag) fail(`expected </${endTag}> but found </${m[1]}>`);
        i += m[0].length;
        return nodes;
      }
      if (src[i] === '<') {
        const start = i;
        const m = src.slice(i).match(/^<\s*([A-Za-z_][\w:.-]*)/);
        if (!m) fail('malformed tag', start);
        const name = m[1];
        i += m[0].length;
        const attrs = {};
        let selfClose = false;
        for (;;) {
          while (i < src.length && /\s/.test(src[i])) i += 1;
          if (src.startsWith('/>', i)) { selfClose = true; i += 2; break; }
          if (src[i] === '>') { i += 1; break; }
          if (i >= src.length) fail(`unclosed tag <${name}>`, start);
          const am = src.slice(i).match(/^([A-Za-z_][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/);
          if (!am) fail(`bad attribute in <${name}>`);
          attrs[am[1]] = xmlUnescape(am[3] ?? am[4] ?? '');
          i += am[0].length;
        }
        const children = selfClose ? [] : parseNodes(name);
        nodes.push({ type: 'element', name, attrs, children });
        continue;
      }
      const next = src.indexOf('<', i);
      const chunk = src.slice(i, next < 0 ? src.length : next);
      if (chunk.trim() !== '') nodes.push({ type: 'text', value: xmlUnescape(chunk) });
      i = next < 0 ? src.length : next;
    }
    if (endTag) fail(`unclosed tag <${endTag}>`);
    return nodes;
  }
  const nodes = parseNodes(null);
  const roots = nodes.filter((n) => n.type === 'element');
  if (!roots.length) throw new Error('XML: no root element found.');
  if (roots.length > 1) throw new Error('XML: multiple root elements — wrap them in a single root.');
  return roots[0];
}

function xmlNodeToJson(node) {
  const elements = node.children.filter((c) => c.type === 'element');
  const text = node.children.filter((c) => c.type === 'text').map((c) => c.value).join('').trim();
  const attrKeys = Object.keys(node.attrs);
  if (!elements.length && !attrKeys.length) return coerceCell(text);
  const obj = {};
  for (const k of attrKeys) obj[`@${k}`] = coerceCell(node.attrs[k]);
  for (const child of elements) {
    const val = xmlNodeToJson(child);
    if (child.name in obj) {
      if (!Array.isArray(obj[child.name])) obj[child.name] = [obj[child.name]];
      obj[child.name].push(val);
    } else obj[child.name] = val;
  }
  if (text) obj['#text'] = coerceCell(text);
  return obj;
}
export function xmlToJson(text) {
  const root = parseXml(text);
  return { [root.name]: xmlNodeToJson(root) };
}

function jsonToXmlNode(name, value, indent) {
  const pad = '  '.repeat(indent);
  if (value === null || value === undefined) return `${pad}<${name}/>`;
  if (!isPlainObj(value) && !Array.isArray(value)) {
    return `${pad}<${name}>${xmlEscape(value)}</${name}>`;
  }
  if (Array.isArray(value)) return value.map((v) => jsonToXmlNode(name, v, indent)).join('\n');
  const attrs = Object.entries(value).filter(([k]) => k.startsWith('@'));
  const children = Object.entries(value).filter(([k]) => !k.startsWith('@') && k !== '#text');
  const attrStr = attrs.map(([k, v]) => ` ${k.slice(1)}="${xmlEscape(v, true)}"`).join('');
  if (!children.length) {
    const text = value['#text'];
    return text == null || text === '' ? `${pad}<${name}${attrStr}/>`
      : `${pad}<${name}${attrStr}>${xmlEscape(text)}</${name}>`;
  }
  const inner = children.map(([k, v]) => jsonToXmlNode(k, v, indent + 1)).join('\n');
  const text = value['#text'] != null && value['#text'] !== '' ? `\n${pad}  ${xmlEscape(value['#text'])}` : '';
  return `${pad}<${name}${attrStr}>${text}\n${inner}\n${pad}</${name}>`;
}
export function jsonToXml(data, rootName) {
  let name = rootName; let value = data;
  if (!name && isPlainObj(data) && Object.keys(data).length === 1) {
    [name] = Object.keys(data); value = data[name];
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n${jsonToXmlNode(name || 'root', value, 0)}\n`;
}

function formatXmlNode(node, indent) {
  const pad = '  '.repeat(indent);
  const attrs = Object.entries(node.attrs).map(([k, v]) => ` ${k}="${xmlEscape(v, true)}"`).join('');
  const elements = node.children.filter((c) => c.type === 'element');
  const text = node.children.filter((c) => c.type === 'text').map((c) => c.value).join('').trim();
  if (!elements.length && !text) return `${pad}<${node.name}${attrs}/>`;
  if (!elements.length) return `${pad}<${node.name}${attrs}>${xmlEscape(text)}</${node.name}>`;
  const inner = elements.map((c) => formatXmlNode(c, indent + 1)).join('\n');
  const textLine = text ? `\n${pad}  ${xmlEscape(text)}` : '';
  return `${pad}<${node.name}${attrs}>${textLine}\n${inner}\n${pad}</${node.name}>`;
}
export function formatXml(text) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${formatXmlNode(parseXml(text), 0)}\n`;
}
export function minifyXml(text) {
  const root = parseXml(text);
  const render = (node) => {
    const attrs = Object.entries(node.attrs).map(([k, v]) => ` ${k}="${xmlEscape(v, true)}"`).join('');
    const inner = node.children.map((c) => (c.type === 'text' ? xmlEscape(c.value.trim()) : render(c))).join('');
    return inner ? `<${node.name}${attrs}>${inner}</${node.name}>` : `<${node.name}${attrs}/>`;
  };
  return render(root);
}

/* ================= 36. HTML / rich text -> Markdown ================= */

export function htmlToMarkdown(html) {
  let src = String(html ?? '');
  src = src.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  // Tables first (before generic tag handling)
  src = src.replace(/<table[\s\S]*?<\/table>/gi, (table) => {
    const rows = [];
    const rowMatches = table.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    for (const tr of rowMatches) {
      const cells = [...tr.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)]
        .map((m) => htmlInline(m[1]).replace(/\|/g, '\\|').trim());
      if (cells.length) rows.push(cells);
    }
    return rows.length ? `\n\n${rowsToMarkdownTable(rows)}\n\n` : '\n\n';
  });
  src = src.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi,
    (_, lvl, inner) => `\n\n${'#'.repeat(Number(lvl))} ${htmlInline(inner).trim()}\n\n`);
  src = src.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi,
    (_, inner) => `\n\n${htmlInline(inner).trim().split('\n').map((l) => `> ${l}`).join('\n')}\n\n`);
  src = src.replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi,
    (_, inner) => `\n\n\`\`\`\n${xmlUnescape(inner.replace(/<[^>]+>/g, '')).replace(/\n$/, '')}\n\`\`\`\n\n`);
  src = src.replace(/<hr[^>]*>/gi, '\n\n---\n\n');
  // Lists: convert items, keep nesting shallow but ordered markers right
  src = src.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_, inner) => {
    const items = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)];
    return `\n\n${items.map((m, idx) => `${idx + 1}. ${htmlInline(m[1]).trim()}`).join('\n')}\n\n`;
  });
  src = src.replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_, inner) => {
    const items = [...inner.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)];
    return `\n\n${items.map((m) => `- ${htmlInline(m[1]).trim()}`).join('\n')}\n\n`;
  });
  src = src.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, inner) => `\n- ${htmlInline(inner).trim()}`);
  src = src.replace(/<\/(p|div|section|article|header|footer|main)>/gi, '\n\n');
  src = src.replace(/<br[^>]*>/gi, '\n');
  return htmlInline(src).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
function htmlInline(fragment) {
  let s = String(fragment ?? '');
  s = s.replace(/<img[^>]*\bsrc="([^"]*)"[^>]*\balt="([^"]*)"[^>]*>/gi, '![$2]($1)');
  s = s.replace(/<img[^>]*\balt="([^"]*)"[^>]*\bsrc="([^"]*)"[^>]*>/gi, '![$1]($2)');
  s = s.replace(/<img[^>]*\bsrc="([^"]*)"[^>]*>/gi, '![]($1)');
  s = s.replace(/<a[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
    (_, href, inner) => `[${htmlInline(inner).trim() || href}](${href})`);
  s = s.replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, (_, _t, inner) => `**${htmlInline(inner).trim()}**`);
  s = s.replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, (_, _t, inner) => `*${htmlInline(inner).trim()}*`);
  s = s.replace(/<(s|del|strike)[^>]*>([\s\S]*?)<\/\1>/gi, (_, _t, inner) => `~~${htmlInline(inner).trim()}~~`);
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi,
    (_, inner) => `\`${xmlUnescape(inner.replace(/<[^>]+>/g, ''))}\``);
  s = s.replace(/<br[^>]*>/gi, '\n');
  s = s.replace(/<[^>]+>/g, '');
  return xmlUnescape(s).replace(/&nbsp;/g, ' ');
}

/* ================= 38. File size & bandwidth ================= */

export const SIZE_UNITS = {
  B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, PB: 1e15,
  KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4, PiB: 1024 ** 5,
  bit: 0.125, Kbit: 125, Mbit: 125000, Gbit: 1.25e8,
};
export function convertSize(value, from, to) {
  if (!(from in SIZE_UNITS) || !(to in SIZE_UNITS)) throw new Error('Unknown size unit.');
  return (Number(value) * SIZE_UNITS[from]) / SIZE_UNITS[to];
}
export function transferSeconds(sizeBytes, megabitsPerSec, overheadPct = 0) {
  const mbps = Number(megabitsPerSec);
  if (!(mbps > 0)) throw new Error('Speed must be above 0.');
  const effective = mbps * 1e6 * (1 - clamp(Number(overheadPct) || 0, 0, 95) / 100);
  return (Number(sizeBytes) * 8) / effective;
}
export function humanDuration(seconds) {
  const s = Math.max(0, Number(seconds) || 0);
  if (s < 1) return `${Math.round(s * 1000)} ms`;
  if (s < 60) return `${Math.round(s * 10) / 10} s`;
  const units = [['day', 86400], ['hour', 3600], ['min', 60], ['s', 1]];
  const parts = [];
  let rest = Math.round(s);
  for (const [label, size] of units) {
    const v = Math.floor(rest / size);
    if (v) { parts.push(`${v} ${label}${v > 1 && label !== 'min' && label !== 's' ? 's' : ''}`); rest -= v * size; }
    if (parts.length === 2) break;
  }
  return parts.join(' ') || '0 s';
}

/* ================= 39. SQL formatter ================= */

const SQL_KEYWORDS = ['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'NULL', 'IS', 'IN', 'LIKE', 'BETWEEN',
  'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS', 'ON', 'GROUP', 'BY', 'ORDER', 'HAVING',
  'LIMIT', 'OFFSET', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'DROP',
  'ALTER', 'ADD', 'PRIMARY', 'KEY', 'UNIQUE', 'INDEX', 'VIEW', 'AS', 'DISTINCT', 'ALL', 'UNION', 'CASE',
  'WHEN', 'THEN', 'ELSE', 'END', 'EXISTS', 'ASC', 'DESC', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'RETURNING',
  'WITH', 'OVER', 'PARTITION', 'ROW_NUMBER', 'COALESCE', 'CAST', 'TRUE', 'FALSE'];
function sqlTokens(sql) {
  const tokens = [];
  const re = /('(?:[^']|'')*'|"(?:[^"]|"")*"|`[^`]*`|--[^\n]*|\/\*[\s\S]*?\*\/|\s+|[(),;]|[^\s(),;']+)/g;
  let m;
  while ((m = re.exec(String(sql ?? ''))) !== null) tokens.push(m[0]);
  return tokens;
}
export function formatSql(sql, { uppercase = true, indent = 2 } = {}) {
  const pad = ' '.repeat(indent);
  const clauseStarts = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET',
    'INSERT INTO', 'VALUES', 'UPDATE', 'DELETE FROM', 'SET', 'UNION', 'RETURNING', 'WITH'];
  const joinStarts = ['JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'LEFT OUTER JOIN',
    'RIGHT OUTER JOIN', 'FULL OUTER JOIN', 'CROSS JOIN'];
  let s = sqlTokens(sql).filter((t) => !/^\s+$/.test(t)).join(' ');
  s = s.replace(/\s+([,;)])/g, '$1').replace(/([(])\s+/g, '$1').replace(/\s+\./g, '.').replace(/\.\s+/g, '.');
  if (uppercase) {
    for (const kw of SQL_KEYWORDS) {
      s = s.replace(new RegExp(`\\b${kw}\\b`, 'gi'), (match, offset, whole) => {
        // leave quoted strings alone (rough check: odd number of quotes before)
        const before = whole.slice(0, offset);
        return (before.match(/'/g) || []).length % 2 === 1 ? match : kw;
      });
    }
  }
  const upper = s.toUpperCase();
  const breaks = [...clauseStarts, ...joinStarts].sort((a, b) => b.length - a.length);
  let out = '';
  let i = 0;
  let parenDepth = 0;
  while (i < s.length) {
    if (s[i] === '(') parenDepth += 1;
    if (s[i] === ')') parenDepth = Math.max(0, parenDepth - 1);
    let matched = null;
    if (parenDepth === 0 && (i === 0 || s[i - 1] === ' ')) {
      for (const phrase of breaks) {
        if (upper.startsWith(phrase, i) && /[\s(]/.test(s[i + phrase.length] || ' ')) { matched = phrase; break; }
      }
    }
    if (matched && i > 0) {
      out = out.replace(/\s+$/, '') + '\n' + (joinStarts.includes(matched) ? pad : '') + s.slice(i, i + matched.length);
      i += matched.length;
    } else if (s[i] === ',' && parenDepth === 0 && /^\s*(SELECT|SET)\b/i.test(out.split('\n')[0]) === false
      && /\bSELECT\b/i.test(out) && !/\bFROM\b/i.test(out.slice(out.lastIndexOf('\n')))) {
      out += ',\n' + pad; i += 1;
      while (s[i] === ' ') i += 1;
    } else { out += s[i]; i += 1; }
  }
  return out.replace(/[ \t]+\n/g, '\n').trim().replace(/;?$/, ';\n');
}
export function minifySql(sql) {
  return sqlTokens(sql).filter((t) => !/^\s+$/.test(t) && !t.startsWith('--') && !t.startsWith('/*'))
    .join(' ').replace(/\s+([,;)])/g, '$1').replace(/([(])\s+/g, '$1').trim();
}

/* ================= 40. .env <-> JSON ================= */

export function parseEnv(text) {
  const obj = {};
  const lines = String(text ?? '').split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    let line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) line = line.slice(7).trim();
    const eq = line.indexOf('=');
    if (eq < 0) throw new Error(`.env line ${i + 1}: expected KEY=value.`);
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(key)) throw new Error(`.env line ${i + 1}: invalid key "${key}".`);
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && !value.endsWith('"')) || (value.startsWith("'") && !value.endsWith("'"))) {
      const quote = value[0];
      while (i + 1 < lines.length && !value.endsWith(quote)) { i += 1; value += `\n${lines[i]}`; }
    }
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
      value = value.slice(1, -1).replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t')
        .replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    } else if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    obj[key] = value;
  }
  return obj;
}
export function envToJson(text, { mask = false, types = false } = {}) {
  const obj = parseEnv(text);
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = mask && v !== '' ? '••••••••' : types ? coerceCell(v) : v;
  }
  return JSON.stringify(out, null, 2);
}
export function jsonToEnv(input) {
  let data;
  try { data = typeof input === 'string' ? JSON.parse(input) : input; } catch (e) { throw new Error(`Invalid JSON: ${e.message}`); }
  if (!isPlainObj(data)) throw new Error('JSON root must be an object of key/value pairs.');
  return Object.entries(data).map(([k, v]) => {
    if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(k)) throw new Error(`Invalid env key "${k}".`);
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    const needsQuote = /[\s#"'\\]/.test(s) || s === '';
    const value = needsQuote
      ? `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"` : s;
    return `${k}=${value}`;
  }).join('\n') + '\n';
}

/* ================= 41. ICS calendar ================= */

const icsEscape = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;')
  .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function icsFold(line) {
  if (line.length <= 73) return line;
  const parts = [];
  let rest = line;
  parts.push(rest.slice(0, 73)); rest = rest.slice(73);
  while (rest.length > 72) { parts.push(` ${rest.slice(0, 72)}`); rest = rest.slice(72); }
  if (rest) parts.push(` ${rest}`);
  return parts.join('\r\n');
}
export function icsDate(value, { utc = false, allDay = false } = {}) {
  const s = String(value ?? '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) throw new Error(`Bad date/time "${s}" — use YYYY-MM-DD or YYYY-MM-DDTHH:MM.`);
  const [, y, mo, d, hh = '00', mm = '00', ss = '00'] = m;
  if (allDay) return `${y}${mo}${d}`;
  if (utc) {
    const dt = new Date(Date.UTC(+y, +mo - 1, +d, +hh, +mm, +ss));
    const p = (n) => String(n).padStart(2, '0');
    return `${dt.getUTCFullYear()}${p(dt.getUTCMonth() + 1)}${p(dt.getUTCDate())}T${p(dt.getUTCHours())}${p(dt.getUTCMinutes())}${p(dt.getUTCSeconds())}Z`;
  }
  return `${y}${mo}${d}T${hh}${mm}${ss}`;
}
export function buildIcs(events, { utc = false, now = new Date() } = {}) {
  if (!Array.isArray(events) || !events.length) throw new Error('Add at least one event.');
  const stamp = icsDate(now.toISOString().slice(0, 19), { utc: true });
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LAZER TOOLS//vorhand.co.uk//EN', 'CALSCALE:GREGORIAN'];
  events.forEach((ev, idx) => {
    if (!ev.title?.trim()) throw new Error(`Event ${idx + 1}: title is required.`);
    if (!ev.start) throw new Error(`Event ${idx + 1} (${ev.title}): start is required.`);
    const allDay = Boolean(ev.allDay);
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${Date.now().toString(36)}-${idx}@vorhand.co.uk`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(allDay ? `DTSTART;VALUE=DATE:${icsDate(ev.start, { allDay })}`
      : `DTSTART:${icsDate(ev.start, { utc })}`);
    if (ev.end) {
      lines.push(allDay ? `DTEND;VALUE=DATE:${icsDate(ev.end, { allDay })}`
        : `DTEND:${icsDate(ev.end, { utc })}`);
    }
    lines.push(`SUMMARY:${icsEscape(ev.title.trim())}`);
    if (ev.location) lines.push(`LOCATION:${icsEscape(ev.location)}`);
    if (ev.description) lines.push(`DESCRIPTION:${icsEscape(ev.description)}`);
    if (ev.url) lines.push(`URL:${ev.url}`);
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.map(icsFold).join('\r\n') + '\r\n';
}
export function csvToEvents(text) {
  const objects = csvToObjects(text, { types: false });
  if (!objects.length) throw new Error('CSV needs a header row: title,start,end,location,description');
  return objects.map((row, i) => {
    const get = (...keys) => {
      for (const k of keys) {
        const found = Object.keys(row).find((rk) => rk.toLowerCase() === k);
        if (found && String(row[found]).trim() !== '') return String(row[found]).trim();
      }
      return '';
    };
    const title = get('title', 'summary', 'event', 'name');
    const start = get('start', 'dtstart', 'begin', 'date');
    if (!title || !start) throw new Error(`CSV row ${i + 2}: needs title and start columns.`);
    return {
      title, start,
      end: get('end', 'dtend', 'finish'),
      location: get('location', 'place', 'where'),
      description: get('description', 'desc', 'notes'),
      allDay: /^(true|yes|1)$/i.test(get('allday', 'all_day', 'all-day')),
    };
  });
}

/* ================= 42. vCard ================= */

export function buildVCard(f = {}) {
  const name = String(f.name || '').trim();
  if (!name) throw new Error('Name is required for a vCard.');
  const parts = name.split(/\s+/);
  const family = parts.length > 1 ? parts[parts.length - 1] : '';
  const given = parts.length > 1 ? parts.slice(0, -1).join(' ') : name;
  const escV = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;')
    .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${escV(family)};${escV(given)};;;`, `FN:${escV(name)}`];
  if (f.org) lines.push(`ORG:${escV(f.org)}`);
  if (f.title) lines.push(`TITLE:${escV(f.title)}`);
  if (f.phone) lines.push(`TEL;TYPE=CELL:${escV(f.phone)}`);
  if (f.phoneWork) lines.push(`TEL;TYPE=WORK:${escV(f.phoneWork)}`);
  if (f.email) lines.push(`EMAIL;TYPE=INTERNET:${escV(f.email)}`);
  if (f.url) lines.push(`URL:${escV(f.url)}`);
  if (f.address) lines.push(`ADR;TYPE=HOME:;;${escV(f.address)};;;;`);
  if (f.note) lines.push(`NOTE:${escV(f.note)}`);
  lines.push('END:VCARD');
  return lines.map(icsFold).join('\r\n') + '\r\n';
}

/* ================= 37. ZIP create / extract ================= */

const CRC_TABLE_C = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
export function crc32C(bytes) {
  let crc = -1;
  for (let i = 0; i < bytes.length; i += 1) crc = (crc >>> 8) ^ CRC_TABLE_C[(crc ^ bytes[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}
export const safeZipName = (name) => String(name || 'file')
  .replace(/\\/g, '/').split('/').filter((p) => p && p !== '.' && p !== '..').join('/') || 'file';

async function deflateRaw(bytes) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch { return null; }
}
async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot decompress deflated ZIP entries (no DecompressionStream).');
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function createZipC(files, { compress = true } = {}) {
  const enc = new TextEncoder();
  const chunks = []; const central = []; let offset = 0;
  const u16 = (v) => [v & 255, (v >> 8) & 255];
  const u32 = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
  for (const f of files) {
    const name = enc.encode(safeZipName(f.name));
    const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
    let method = 0; let stored = data;
    if (compress && data.length > 64) {
      const deflated = await deflateRaw(data);
      if (deflated && deflated.length < data.length) { method = 8; stored = deflated; }
    }
    const crc = crc32C(data);
    const local = new Uint8Array([
      ...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(method), ...u16(0), ...u16(0x21),
      ...u32(crc), ...u32(stored.length), ...u32(data.length), ...u16(name.length), ...u16(0),
    ]);
    chunks.push(local, name, stored);
    central.push({ name, crc, method, comp: stored.length, size: data.length, offset });
    offset += local.length + name.length + stored.length;
  }
  const centralStart = offset;
  for (const c of central) {
    const head = new Uint8Array([
      ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(c.method), ...u16(0), ...u16(0x21),
      ...u32(c.crc), ...u32(c.comp), ...u32(c.size), ...u16(c.name.length),
      ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(c.offset),
    ]);
    chunks.push(head, c.name);
    offset += head.length + c.name.length;
  }
  chunks.push(new Uint8Array([
    ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(central.length), ...u16(central.length),
    ...u32(offset - centralStart), ...u32(centralStart), ...u16(0),
  ]));
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total); let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}

export function parseZip(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  // find End Of Central Directory
  let eocd = -1;
  for (let i = data.length - 22; i >= Math.max(0, data.length - 22 - 65536); i -= 1) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Not a ZIP file (no end-of-central-directory record).');
  const count = dv.getUint16(eocd + 10, true);
  let pos = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const entries = [];
  for (let n = 0; n < count; n += 1) {
    if (pos + 46 > data.length || dv.getUint32(pos, true) !== 0x02014b50) {
      throw new Error('Corrupt ZIP central directory.');
    }
    const method = dv.getUint16(pos + 10, true);
    const crc = dv.getUint32(pos + 16, true);
    const compSize = dv.getUint32(pos + 20, true);
    const size = dv.getUint32(pos + 24, true);
    const nameLen = dv.getUint16(pos + 28, true);
    const extraLen = dv.getUint16(pos + 30, true);
    const commentLen = dv.getUint16(pos + 32, true);
    const localOffset = dv.getUint32(pos + 42, true);
    const name = dec.decode(data.slice(pos + 46, pos + 46 + nameLen));
    entries.push({
      name, safeName: safeZipName(name), method, crc, compSize, size, localOffset,
      isDirectory: name.endsWith('/'),
    });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export async function extractZipEntry(bytes, entry) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const pos = entry.localOffset;
  if (pos + 30 > data.length || dv.getUint32(pos, true) !== 0x04034b50) {
    throw new Error(`Corrupt ZIP local header for ${entry.name}.`);
  }
  const nameLen = dv.getUint16(pos + 26, true);
  const extraLen = dv.getUint16(pos + 28, true);
  const start = pos + 30 + nameLen + extraLen;
  const comp = data.slice(start, start + entry.compSize);
  let out;
  if (entry.method === 0) out = comp;
  else if (entry.method === 8) out = await inflateRaw(comp);
  else throw new Error(`Unsupported ZIP compression method ${entry.method} for ${entry.name}.`);
  if (out.length !== entry.size) throw new Error(`Size mismatch extracting ${entry.name}.`);
  if (crc32C(out) !== entry.crc) throw new Error(`CRC check failed for ${entry.name} — file may be corrupt.`);
  return out;
}

/* ================= 31/32. PDF engine (from scratch) =================
   Parses unencrypted PDFs with a classic object layout: indirect objects,
   page tree, inherited MediaBox/Resources/Rotate. Merge/split/extract copies
   the reachable object graph with renumbering and rewrites a fresh xref.
   Encrypted PDFs and PDFs whose page objects live only inside compressed
   object streams are detected and rejected with a clear message. */

const latin1 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return s;
};
const latin1Bytes = (str) => {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) out[i] = str.charCodeAt(i) & 0xff;
  return out;
};

function pdfParseValue(src, pos) {
  let i = pos;
  const skip = () => {
    for (;;) {
      while (i < src.length && /\s/.test(src[i])) i += 1;
      if (src[i] === '%') { while (i < src.length && src[i] !== '\n') i += 1; continue; }
      break;
    }
  };
  skip();
  if (src.startsWith('<<', i)) {
    i += 2;
    const dict = {};
    for (;;) {
      skip();
      if (src.startsWith('>>', i)) { i += 2; break; }
      if (i >= src.length) throw new Error('Unclosed PDF dictionary.');
      const key = pdfParseValue(src, i);
      if (!key || key.__name === undefined) throw new Error('Bad PDF dictionary key.');
      i = key.__end;
      const val = pdfParseValue(src, i);
      dict[key.__name] = val;
      i = val.__end;
    }
    dict.__end = i;
    return dict;
  }
  if (src[i] === '[') {
    i += 1;
    const arr = [];
    for (;;) {
      skip();
      if (src[i] === ']') { i += 1; break; }
      if (i >= src.length) throw new Error('Unclosed PDF array.');
      const val = pdfParseValue(src, i);
      arr.push(val);
      i = val.__end;
    }
    arr.__end = i;
    return arr;
  }
  if (src[i] === '/') {
    const m = src.slice(i).match(/^\/([^\s<>\[\]{}()/%]+)/);
    const name = m[1].replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
    return { __name: name, __end: i + m[0].length };
  }
  if (src[i] === '(') {
    i += 1;
    const bytes = [];
    let depth = 1;
    while (i < src.length && depth > 0) {
      const ch = src[i];
      if (ch === '\\') {
        const next = src[i + 1];
        const escapes = { n: 10, r: 13, t: 9, b: 8, f: 12, '(': 40, ')': 41, '\\': 92 };
        if (next in escapes) { bytes.push(escapes[next]); i += 2; } else if (/[0-7]/.test(next || '')) {
          let oct = '';
          let j = i + 1;
          while (j < src.length && oct.length < 3 && /[0-7]/.test(src[j])) { oct += src[j]; j += 1; }
          bytes.push(parseInt(oct, 8) & 0xff); i = j;
        } else if (next === '\n') i += 2;
        else if (next === '\r') { i += 2; if (src[i] === '\n') i += 1; }
        else { bytes.push(next.charCodeAt(0) & 0xff); i += 2; }
      } else if (ch === '(') { depth += 1; bytes.push(40); i += 1; } else if (ch === ')') {
        depth -= 1;
        if (depth > 0) bytes.push(41);
        i += 1;
      } else { bytes.push(ch.charCodeAt(0) & 0xff); i += 1; }
    }
    return { __str: new Uint8Array(bytes), __end: i };
  }
  if (src[i] === '<') {
    const end = src.indexOf('>', i);
    if (end < 0) throw new Error('Unclosed PDF hex string.');
    let hex = src.slice(i + 1, end).replace(/\s/g, '');
    if (hex.length % 2) hex += '0';
    const bytes = new Uint8Array(hex.length / 2);
    for (let j = 0; j < bytes.length; j += 1) bytes[j] = parseInt(hex.slice(j * 2, j * 2 + 2), 16);
    return { __str: bytes, __end: end + 1 };
  }
  const word = src.slice(i).match(/^[^\s<>\[\]{}()/%]+/);
  if (!word) throw new Error(`Unexpected PDF token at offset ${i}.`);
  const token = word[0];
  const after = i + token.length;
  if (/^-?\d+$/.test(token)) {
    // possible indirect reference: N G R
    const refMatch = src.slice(after).match(/^\s+(\d+)\s+R(?![\w])/);
    if (refMatch) return { __ref: [Number(token), Number(refMatch[1])], __end: after + refMatch[0].length };
    return { __num: Number(token), __end: after };
  }
  if (/^-?(\d+\.\d*|\.\d+)$/.test(token)) return { __num: Number(token), __end: after };
  if (token === 'true') return { __bool: true, __end: after };
  if (token === 'false') return { __bool: false, __end: after };
  if (token === 'null') return { __null: true, __end: after };
  return { __keyword: token, __end: after };
}

export function parsePdf(bytesInput) {
  const bytes = bytesInput instanceof Uint8Array ? bytesInput : new Uint8Array(bytesInput);
  const src = latin1(bytes);
  const headerAt = src.indexOf('%PDF-');
  if (headerAt < 0 || headerAt > 1024) throw new Error('Not a PDF file (missing %PDF- header).');
  const version = src.slice(headerAt + 5, headerAt + 8);
  if (/\/Encrypt\b/.test(src.slice(src.lastIndexOf('trailer')))) {
    throw new Error('This PDF is encrypted/password-protected — decrypt it first, then retry.');
  }
  const objects = new Map();
  const objRe = /(?:^|[\r\n])(\d+)\s+(\d+)\s+obj(?=[\s<>\[\]()/%])/g;
  let m;
  while ((m = objRe.exec(src)) !== null) {
    const num = Number(m[1]);
    const bodyStart = m.index + m[0].length;
    const endObj = src.indexOf('endobj', bodyStart);
    if (endObj < 0) continue;
    let value;
    try { value = pdfParseValue(src, bodyStart); } catch { continue; }
    let stream = null;
    let cursor = value.__end;
    while (cursor < src.length && /\s/.test(src[cursor])) cursor += 1;
    if (src.startsWith('stream', cursor)) {
      let dataStart = cursor + 6;
      if (src[dataStart] === '\r' && src[dataStart + 1] === '\n') dataStart += 2;
      else if (src[dataStart] === '\n' || src[dataStart] === '\r') dataStart += 1;
      let length = null;
      if (isPlainObj(value) && value.Length && value.Length.__num !== undefined) length = value.Length.__num;
      if (length != null && dataStart + length <= bytes.length) {
        stream = bytes.slice(dataStart, dataStart + length);
      } else {
        const endStream = src.indexOf('endstream', dataStart);
        if (endStream > dataStart) {
          let end = endStream;
          if (src[end - 1] === '\n') end -= 1;
          if (src[end - 1] === '\r') end -= 1;
          stream = bytes.slice(dataStart, end);
        }
      }
    }
    const prev = objects.get(num);
    if (!prev || Number(m[2]) >= prev.gen) objects.set(num, { gen: Number(m[2]), value, stream });
  }
  if (!objects.size) throw new Error('No PDF objects found — file may be corrupt.');
  const hasObjStm = [...objects.values()].some((o) => isPlainObj(o.value)
    && o.value.Type && o.value.Type.__name === 'ObjStm');
  // find catalog
  let catalog = null;
  const trailerMatch = [...src.matchAll(/\/Root\s+(\d+)\s+(\d+)\s+R/g)].pop();
  if (trailerMatch) catalog = objects.get(Number(trailerMatch[1]))?.value || null;
  if (!catalog) {
    for (const o of objects.values()) {
      if (isPlainObj(o.value) && o.value.Type && o.value.Type.__name === 'Catalog') { catalog = o.value; break; }
    }
  }
  if (!catalog || !catalog.Pages) {
    throw new Error(hasObjStm
      ? 'This PDF stores its structure in compressed object streams, which this local tool cannot read yet. Try re-saving/printing it to a standard PDF first.'
      : 'Could not find the PDF page tree — file may be corrupt or unsupported.');
  }
  const resolve = (v) => {
    let cur = v;
    let guard = 0;
    while (cur && cur.__ref && guard < 20) { cur = objects.get(cur.__ref[0])?.value; guard += 1; }
    return cur;
  };
  const numOf = (v, fb = 0) => {
    const r = resolve(v);
    return r && r.__num !== undefined ? r.__num : fb;
  };
  const pages = [];
  const walk = (nodeRef, inherited, depth) => {
    if (depth > 30) throw new Error('PDF page tree too deep.');
    const node = resolve(nodeRef);
    if (!isPlainObj(node)) return;
    const inh = {
      MediaBox: node.MediaBox || inherited.MediaBox,
      CropBox: node.CropBox || inherited.CropBox,
      Resources: node.Resources || inherited.Resources,
      Rotate: node.Rotate || inherited.Rotate,
    };
    const type = node.Type && node.Type.__name;
    if (type === 'Page' || (!node.Kids && node.Contents !== undefined)) {
      const box = resolve(inh.CropBox || inh.MediaBox);
      let width = 612; let height = 792;
      if (Array.isArray(box) && box.length === 4) {
        width = Math.abs(numOf(box[2]) - numOf(box[0]));
        height = Math.abs(numOf(box[3]) - numOf(box[1]));
      }
      pages.push({
        ref: nodeRef && nodeRef.__ref ? nodeRef.__ref[0] : null,
        dict: node, inherited: inh, width, height, rotate: numOf(inh.Rotate, 0),
      });
      return;
    }
    const kids = resolve(node.Kids);
    if (Array.isArray(kids)) for (const kid of kids) walk(kid, inh, depth + 1);
  };
  walk(catalog.Pages, {}, 0);
  if (!pages.length) {
    throw new Error(hasObjStm
      ? 'This PDF stores pages in compressed object streams, which this local tool cannot read yet. Try re-saving/printing it to a standard PDF first.'
      : 'No pages found in this PDF.');
  }
  return { version, objects, pages, pageCount: pages.length, hasObjStm };
}

function pdfSerialize(value, refMap) {
  if (value === null || value === undefined || value.__null) return 'null';
  if (value.__bool !== undefined) return value.__bool ? 'true' : 'false';
  if (value.__num !== undefined) return Number.isInteger(value.__num) ? String(value.__num) : String(Math.round(value.__num * 10000) / 10000);
  if (value.__name !== undefined) return `/${value.__name.replace(/[^\w+.-]/g, (c) => `#${c.charCodeAt(0).toString(16).padStart(2, '0')}`)}`;
  if (value.__str) return `<${[...value.__str].map((b) => b.toString(16).padStart(2, '0')).join('')}>`;
  if (value.__ref) {
    const mapped = refMap.get(value.__ref[0]);
    if (mapped == null) throw new Error('Internal PDF reference error.');
    return `${mapped} 0 R`;
  }
  if (value.__keyword) return value.__keyword;
  if (Array.isArray(value)) return `[${value.map((v) => pdfSerialize(v, refMap)).join(' ')}]`;
  if (isPlainObj(value)) {
    const parts = Object.entries(value)
      .filter(([k]) => k !== '__end')
      .map(([k, v]) => `/${k} ${pdfSerialize(v, refMap)}`);
    return `<< ${parts.join(' ')} >>`;
  }
  return 'null';
}

function writePdf(objectList) {
  // objectList: [{num, body:Uint8Array}] contiguous from 1; object 1 = catalog
  const chunks = [latin1Bytes('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n')];
  let offset = chunks[0].length;
  const offsets = new Map();
  for (const obj of objectList) {
    offsets.set(obj.num, offset);
    const head = latin1Bytes(`${obj.num} 0 obj\n`);
    const tail = latin1Bytes('\nendobj\n');
    chunks.push(head, obj.body, tail);
    offset += head.length + obj.body.length + tail.length;
  }
  const xrefAt = offset;
  const count = objectList.length + 1;
  let xref = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let n = 1; n < count; n += 1) {
    xref += `${String(offsets.get(n) || 0).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  chunks.push(latin1Bytes(xref));
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}

export function buildPdfFromPages(sources) {
  // sources: [{pdf: parsePdf result, pageIndexes: [0-based]}]
  const selected = [];
  for (const { pdf, pageIndexes } of sources) {
    for (const idx of pageIndexes) {
      if (idx < 0 || idx >= pdf.pageCount) throw new Error(`Page ${idx + 1} is out of range (PDF has ${pdf.pageCount}).`);
      selected.push({ pdf, page: pdf.pages[idx] });
    }
  }
  if (!selected.length) throw new Error('Select at least one page.');
  // collect reachable objects per source document
  const copied = []; // {sourcePdf, oldNum, value, stream, isPage, page}
  const keyOf = (pdf, num) => `${sources.findIndex((s) => s.pdf === pdf)}:${num}`;
  const seen = new Map();
  const queue = [];
  const enqueue = (pdf, num, pageInfo = null) => {
    const key = keyOf(pdf, num);
    if (seen.has(key)) return seen.get(key);
    const entry = { pdf, oldNum: num, pageInfo };
    seen.set(key, entry);
    queue.push(entry);
    copied.push(entry);
    return entry;
  };
  const collectRefs = (value, pdf, out) => {
    if (!value || typeof value !== 'object') return;
    if (value.__ref) { out.push(value.__ref[0]); return; }
    if (Array.isArray(value)) { value.forEach((v) => collectRefs(v, pdf, out)); return; }
    if (isPlainObj(value)) {
      for (const [k, v] of Object.entries(value)) {
        if (k === '__end' || k === 'Parent') continue;
        collectRefs(v, pdf, out);
      }
    }
  };
  for (const { pdf, page } of selected) {
    if (page.ref == null) throw new Error('A page object could not be located for copying.');
    enqueue(pdf, page.ref, page);
  }
  while (queue.length) {
    const entry = queue.shift();
    const obj = entry.pdf.objects.get(entry.oldNum);
    if (!obj) throw new Error(`PDF object ${entry.oldNum} is missing (compressed object stream?).`);
    entry.value = obj.value;
    entry.stream = obj.stream;
    const refs = [];
    collectRefs(obj.value, entry.pdf, refs);
    if (entry.pageInfo) {
      // inherited resources/box may reference objects not in the page dict
      for (const key of ['MediaBox', 'CropBox', 'Resources', 'Rotate']) {
        collectRefs(entry.pageInfo.inherited[key], entry.pdf, refs);
      }
    }
    for (const ref of refs) {
      const target = entry.pdf.objects.get(ref);
      if (target && isPlainObj(target.value) && target.value.Type
        && target.value.Type.__name === 'Pages') continue; // page-tree nodes are rebuilt
      enqueue(entry.pdf, ref);
    }
  }
  // assign new numbers: 1 catalog, 2 pages root, then copied objects
  const refMaps = new Map();
  copied.forEach((entry, i) => {
    const srcIdx = sources.findIndex((s) => s.pdf === entry.pdf);
    if (!refMaps.has(srcIdx)) refMaps.set(srcIdx, new Map());
    refMaps.get(srcIdx).set(entry.oldNum, i + 3);
  });
  const pageNums = selected.map(({ pdf, page }) => {
    const srcIdx = sources.findIndex((s) => s.pdf === pdf);
    return refMaps.get(srcIdx).get(page.ref);
  });
  const objects = [
    { num: 1, body: latin1Bytes('<< /Type /Catalog /Pages 2 0 R >>') },
    { num: 2, body: latin1Bytes(`<< /Type /Pages /Kids [${pageNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageNums.length} >>`) },
  ];
  copied.forEach((entry, i) => {
    const srcIdx = sources.findIndex((s) => s.pdf === entry.pdf);
    const refMap = refMaps.get(srcIdx);
    let value = entry.value;
    if (entry.pageInfo && isPlainObj(value)) {
      value = { ...value };
      delete value.Parent;
      value.Type = { __name: 'Page' };
      value.Parent = { __ref: [2, 0] };
      refMap.set(2, 2);
      for (const key of ['MediaBox', 'CropBox', 'Resources', 'Rotate']) {
        if (value[key] === undefined && entry.pageInfo.inherited[key] !== undefined) {
          value[key] = entry.pageInfo.inherited[key];
        }
      }
      if (!value.MediaBox) value.MediaBox = [{ __num: 0 }, { __num: 0 }, { __num: entry.pageInfo.width }, { __num: entry.pageInfo.height }];
    }
    let dict = { ...value };
    if (entry.stream) dict = { ...dict, Length: { __num: entry.stream.length } };
    const head = latin1Bytes(pdfSerialize(dict, refMap));
    if (entry.stream) {
      const body = new Uint8Array(head.length + 8 + entry.stream.length + 10);
      body.set(head, 0);
      body.set(latin1Bytes('\nstream\n'), head.length);
      body.set(entry.stream, head.length + 8);
      body.set(latin1Bytes('\nendstream'), head.length + 8 + entry.stream.length);
      objects.push({ num: i + 3, body });
    } else {
      objects.push({ num: i + 3, body: head });
    }
  });
  return writePdf(objects);
}

export function parsePageRange(text, pageCount) {
  const s = String(text ?? '').trim().toLowerCase();
  if (!s || s === 'all') return Array.from({ length: pageCount }, (_, i) => i);
  const out = [];
  for (const part of s.split(',')) {
    const p = part.trim();
    if (!p) continue;
    const range = p.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      let [a, b] = [Number(range[1]), Number(range[2])];
      if (a > b) [a, b] = [b, a];
      for (let n = a; n <= b; n += 1) {
        if (n < 1 || n > pageCount) throw new Error(`Page ${n} is out of range (1–${pageCount}).`);
        if (!out.includes(n - 1)) out.push(n - 1);
      }
    } else if (/^\d+$/.test(p)) {
      const n = Number(p);
      if (n < 1 || n > pageCount) throw new Error(`Page ${n} is out of range (1–${pageCount}).`);
      if (!out.includes(n - 1)) out.push(n - 1);
    } else throw new Error(`Cannot understand page selection "${p}" — use e.g. 1-3, 5, 8.`);
  }
  if (!out.length) throw new Error('Select at least one page.');
  return out;
}

/* --- 32. images -> PDF --- */

export function jpegDimensions(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i += 1; continue; }
    const marker = b[i + 1];
    const len = (b[i + 2] << 8) | b[i + 3];
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      return { height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8], components: b[i + 9] };
    }
    i += 2 + len;
  }
  return null;
}

export const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792], a5: [420.94, 595.28] };
export function buildImagesPdf(images, { pageSize = 'a4', orientation = 'portrait', margin = 36, fit = 'contain' } = {}) {
  // images: [{jpeg:Uint8Array,width,height}] JPEG bytes embedded directly.
  if (!images.length) throw new Error('Add at least one image.');
  let [pw, ph] = PAGE_SIZES[pageSize] || PAGE_SIZES.a4;
  if (orientation === 'landscape') [pw, ph] = [ph, pw];
  const m = clamp(Number(margin) || 0, 0, 200);
  const objects = [];
  const pageNums = [];
  let next = 3;
  const bodies = new Map();
  for (const img of images) {
    const imgNum = next; const contentNum = next + 1; const pageNum = next + 2; next += 3;
    pageNums.push(pageNum);
    const availW = pw - m * 2; const availH = ph - m * 2;
    let dw; let dh;
    if (fit === 'fill') { dw = availW; dh = availH; } else if (fit === 'actual') {
      dw = Math.min(img.width * 0.75, availW); dh = dw * (img.height / img.width);
      if (dh > availH) { dh = availH; dw = dh * (img.width / img.height); }
    } else {
      const scale = Math.min(availW / img.width, availH / img.height);
      dw = img.width * scale; dh = img.height * scale;
    }
    const x = (pw - dw) / 2; const y = (ph - dh) / 2;
    const colourSpace = img.components === 1 ? '/DeviceGray' : img.components === 4 ? '/DeviceCMYK' : '/DeviceRGB';
    const imgDict = `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} `
      + `/ColorSpace ${colourSpace} /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.jpeg.length} >>`;
    const imgBody = new Uint8Array(imgDict.length + 8 + img.jpeg.length + 10);
    imgBody.set(latin1Bytes(imgDict), 0);
    imgBody.set(latin1Bytes('\nstream\n'), imgDict.length);
    imgBody.set(img.jpeg, imgDict.length + 8);
    imgBody.set(latin1Bytes('\nendstream'), imgDict.length + 8 + img.jpeg.length);
    bodies.set(imgNum, imgBody);
    const content = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${imgNum} Do Q`;
    bodies.set(contentNum, latin1Bytes(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    bodies.set(pageNum, latin1Bytes(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] `
      + `/Resources << /XObject << /Im${imgNum} ${imgNum} 0 R >> >> /Contents ${contentNum} 0 R >>`));
  }
  objects.push({ num: 1, body: latin1Bytes('<< /Type /Catalog /Pages 2 0 R >>') });
  objects.push({ num: 2, body: latin1Bytes(`<< /Type /Pages /Kids [${pageNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageNums.length} >>`) });
  for (let n = 3; n < next; n += 1) objects.push({ num: n, body: bodies.get(n) });
  return writePdf(objects);
}

/* QR encoder moved to shared tools-qr.js (Phase 4) */
export { encodeQr, qrToSvg, qrByteCapacity, qrFormatBits }; // re-exported for tests/back-compat

/* ---------------- UI helpers (same patterns as Category B) ---------------- */

let mountSeq = 0;
const q = (root, s) => root.querySelector(s);
const qa = (root, s) => [...root.querySelectorAll(s)];
const fieldVal = (root, k) => q(root, `[data-field="${k}"]`)?.value ?? '';
const fieldNum = (root, k, fb = 0) => { const n = Number(fieldVal(root, k)); return Number.isFinite(n) ? n : fb; };
const fieldChecked = (root, k) => Boolean(q(root, `[data-field="${k}"]`)?.checked);
const intro = (text) => `<p class="muted small" style="margin:0 0 .75rem">${esc(text)}</p>`;
function field(uid, key, label, inner) {
  return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>${inner}</div>`;
}
const textIn = (uid, key, label, value = '', extra = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="text" value="${esc(value)}" ${extra}>`);
const numIn = (uid, key, label, value, extra = '') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`);
function selectIn(uid, key, label, options, value) {
  const opts = options.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return field(uid, key, label, `<select id="${uid}-${key}" class="select" data-field="${key}">${opts}</select>`);
}
const checkIn = (key, label, checked = false) =>
  `<label class="check"><input type="checkbox" data-field="${key}"${checked ? ' checked' : ''}> ${esc(label)}</label>`;
const areaIn = (uid, key, label, value = '', rows = 8, extra = '') => field(uid, key, label,
  `<textarea id="${uid}-${key}" class="textarea" data-field="${key}" rows="${rows}" spellcheck="false" ${extra}>${esc(value)}</textarea>`);
const outputBox = (uid, label = 'Output', rows = 10, filename = '') => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output${filename ? ` data-filename="${esc(filename)}"` : ''} rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const statsBox = () => '<div class="stats" data-stats style="margin:.75rem 0"></div>';
function setStats(root, items) {
  const box = q(root, '[data-stats]'); if (!box) return;
  box.innerHTML = items.map(([l, v]) => `<div class="stat"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join('');
}
function setOutput(root, text) {
  const out = q(root, '[data-output]'); if (out) out.value = String(text ?? '');
}
const btnRow = (buttons) => `<div class="row" style="display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0">${buttons}</div>`;
const btn = (action, label, primary = false) =>
  `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" data-action="${action}">${esc(label)}</button>`;

function dropZone(uid, key, label, accept, multiple = false) {
  return `<div class="field"><label for="${uid}-${key}">${esc(label)}</label>`
    + `<div data-drop="${key}" style="border:2px dashed var(--border,#2a3a32);border-radius:14px;padding:1rem;text-align:center;cursor:pointer" role="button" tabindex="0" aria-label="${esc(label)} — tap or drop files">`
    + `<span class="muted small" data-drop-label>Tap to choose or drop ${multiple ? 'files' : 'a file'} here — stays on this device</span>`
    + `<input id="${uid}-${key}" data-file="${key}" type="file" accept="${esc(accept)}"${multiple ? ' multiple' : ''} hidden></div></div>`;
}
function wireDrop(root, key, onFiles) {
  const zone = q(root, `[data-drop="${key}"]`);
  const input = q(root, `[data-file="${key}"]`);
  if (!zone || !input) return;
  zone.addEventListener('click', () => input.click());
  zone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => { if (input.files?.length) onFiles([...input.files]); input.value = ''; });
  ['dragover', 'dragenter'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.style.borderColor = 'var(--accent,#39ff9a)'; }));
  ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.style.borderColor = ''; }));
  zone.addEventListener('drop', (e) => { const f = e.dataTransfer?.files; if (f?.length) onFiles([...f]); });
}
function setDropLabel(root, key, text) {
  const el = q(root, `[data-drop="${key}"] [data-drop-label]`);
  if (el) el.textContent = text;
}
function downloadBlob(blob, filename, helpers) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  helpers.setStatus(`Downloaded ${filename} (${formatBytesC(blob.size)}).`, 'ok');
}
const downloadBytes = (bytes, filename, type, helpers) =>
  downloadBlob(new Blob([bytes], { type }), filename, helpers);

function liveText(root, helpers, convert, { emptyStatus = 'Paste or type input to see the result.' } = {}) {
  const update = () => {
    try {
      const result = convert();
      setOutput(root, result ?? '');
      if (result) helpers.setStatus('Done — result updates as you type.', 'ok');
    } catch (e) {
      setOutput(root, '');
      helpers.setStatus(e.message, 'error');
    }
  };
  qa(root, 'input, select, textarea').forEach((el) => {
    if (el.hasAttribute('data-output') || el.type === 'file') return;
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });
  update();
  if (!q(root, '[data-output]')?.value) helpers.setStatus(emptyStatus);
  return update;
}

/* --- 31. PDF merger / splitter / extractor --- */
function mountPdf(root, helpers, uid) {
  const docs = []; // {name, pdf, bytes}
  let pages = []; // {doc, page, selected}
  root.innerHTML = intro('Merge, split, reorder and extract pages from unencrypted PDFs entirely on this device. Encrypted PDFs and PDFs using compressed object streams are detected and reported clearly — nothing is uploaded.')
    + dropZone(uid, 'file', 'PDF files', 'application/pdf,.pdf', true)
    + textIn(uid, 'range', 'Page selection (e.g. 1-3, 5 — applies to all loaded pages in order)', '')
    + btnRow(btn('applyRange', 'Apply selection') + btn('all', 'Select all')
      + btn('download', 'Download selected pages as PDF', true)
      + btn('split', 'Split selected into ZIP of single pages') + btn('clearList', 'Remove all'))
    + statsBox()
    + '<div data-pages style="display:grid;gap:.5rem;margin:.75rem 0"></div>'
    + outputBox(uid, 'Loaded documents', 4, 'pdf-info.txt');
  const render = () => {
    const box = q(root, '[data-pages]');
    box.innerHTML = pages.map((p, i) => {
      const info = docs[p.doc].pdf.pages[p.page];
      return `<div style="display:flex;gap:.5rem;align-items:center;border:1px solid var(--border,#2a3a32);border-radius:12px;padding:.55rem .7rem;flex-wrap:wrap">
        <label class="check" style="margin:0"><input type="checkbox" data-page-check="${i}"${p.selected ? ' checked' : ''}> Page ${i + 1}</label>
        <span class="muted small" style="flex:1;min-width:10rem">${esc(docs[p.doc].name)} · original p.${p.page + 1} · ${Math.round(info.width)}×${Math.round(info.height)}pt${info.rotate ? ` · ${info.rotate}°` : ''}</span>
        <button type="button" class="btn btn-ghost" data-page-up="${i}" aria-label="Move page ${i + 1} up">↑</button>
        <button type="button" class="btn btn-ghost" data-page-down="${i}" aria-label="Move page ${i + 1} down">↓</button>
        <button type="button" class="btn btn-ghost" data-page-del="${i}" aria-label="Remove page ${i + 1}">✕</button>
      </div>`;
    }).join('') || '<p class="muted small">No PDFs loaded yet.</p>';
    qa(root, '[data-page-check]').forEach((el) => el.addEventListener('change', () => {
      pages[Number(el.dataset.pageCheck)].selected = el.checked; renderStats();
    }));
    qa(root, '[data-page-up]').forEach((el) => el.addEventListener('click', () => {
      const i = Number(el.dataset.pageUp);
      if (i > 0) { [pages[i - 1], pages[i]] = [pages[i], pages[i - 1]]; render(); }
    }));
    qa(root, '[data-page-down]').forEach((el) => el.addEventListener('click', () => {
      const i = Number(el.dataset.pageDown);
      if (i < pages.length - 1) { [pages[i + 1], pages[i]] = [pages[i], pages[i + 1]]; render(); }
    }));
    qa(root, '[data-page-del]').forEach((el) => el.addEventListener('click', () => {
      pages.splice(Number(el.dataset.pageDel), 1); render();
    }));
    renderStats();
    setOutput(root, docs.map((d) => `${d.name}: ${d.pdf.pageCount} pages, PDF ${d.pdf.version}, ${formatBytesC(d.bytes.length)}`).join('\n'));
  };
  const renderStats = () => setStats(root, [
    ['documents', docs.length], ['pages loaded', pages.length],
    ['pages selected', pages.filter((p) => p.selected).length],
  ]);
  const selectedSources = () => {
    // group consecutive selections per document while preserving order via single-page sources
    return pages.filter((p) => p.selected)
      .map((p) => ({ pdf: docs[p.doc].pdf, pageIndexes: [p.page] }));
  };
  wireDrop(root, 'file', async (files) => {
    const startedAt = Date.now();
    const job = helpers.progress?.('Reading PDFs');
    let loadedCount = 0;
    for (const file of files) {
      try {
        if (file.size > 100 * 1024 * 1024) throw new Error(`${file.name} is over 100 MB — too large for safe in-browser processing.`);
        const bytes = new Uint8Array(helpers.readFileWithProgress
          ? await helpers.readFileWithProgress(file, (frac) => job?.update((loadedCount + frac) / files.length, file.name))
          : await file.arrayBuffer());
        loadedCount += 1;
        const pdf = parsePdf(bytes);
        const docIdx = docs.length;
        docs.push({ name: file.name, pdf, bytes });
        pdf.pages.forEach((_, page) => pages.push({ doc: docIdx, page, selected: true }));
        helpers.setStatus(`Loaded ${file.name} (${pdf.pageCount} pages) locally.`, 'ok');
      } catch (e) { helpers.setStatus(e.message, 'error'); }
    }
    setDropLabel(root, 'file', docs.length ? `${docs.length} PDF(s) loaded — tap to add more` : 'Tap to choose or drop files here');
    job?.done('PDFs loaded.');
    helpers.notifyJobDone?.('📄 PDFs loaded', `${docs.length} PDF(s) ready on this device.`, startedAt);
    render();
  });
  q(root, '[data-action="applyRange"]').addEventListener('click', () => {
    try {
      const chosen = new Set(parsePageRange(fieldVal(root, 'range'), pages.length));
      pages.forEach((p, i) => { p.selected = chosen.has(i); });
      render();
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="all"]').addEventListener('click', () => { pages.forEach((p) => { p.selected = true; }); render(); });
  q(root, '[data-action="clearList"]').addEventListener('click', () => {
    docs.length = 0; pages = []; setDropLabel(root, 'file', 'Tap to choose or drop files here — stays on this device'); render();
  });
  q(root, '[data-action="download"]').addEventListener('click', async () => {
    const startedAt = Date.now();
    const job = helpers.progress?.('Building PDF');
    try {
      const sources = selectedSources();
      if (!sources.length) throw new Error('Load a PDF and select at least one page first.');
      job?.update(0.5, `${sources.length} page(s)`);
      await new Promise((r) => setTimeout(r, 0));
      const out = buildPdfFromPages(sources);
      downloadBytes(out, sources.length === pages.length && docs.length > 1 ? 'merged.pdf' : 'extracted-pages.pdf', 'application/pdf', helpers);
      job?.done('PDF ready.');
      helpers.notifyJobDone?.('📄 PDF ready', 'Your PDF finished building on this device.', startedAt);
    } catch (e) { job?.fail(e.message); helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="split"]').addEventListener('click', async () => {
    const startedAt = Date.now();
    let cancelled = false;
    const job = helpers.progress?.('Splitting PDF pages', { onCancel: () => { cancelled = true; } });
    try {
      const sources = selectedSources();
      if (!sources.length) throw new Error('Load a PDF and select at least one page first.');
      helpers.setStatus('Splitting pages…');
      const files = [];
      for (let i = 0; i < sources.length; i++) {
        if (cancelled) throw new Error('Cancelled.');
        files.push({
          name: `page-${String(i + 1).padStart(3, '0')}.pdf`,
          data: buildPdfFromPages([sources[i]]),
        });
        job?.update((i + 1) / sources.length, `page ${i + 1} of ${sources.length}`);
        if (i % 10 === 9) await new Promise((r) => setTimeout(r, 0));
      }
      downloadBytes(await createZipC(files), 'split-pages.zip', 'application/zip', helpers);
      job?.done('Split pages ready.');
      helpers.notifyJobDone?.('📄 PDF split ready', `${files.length} single-page PDFs zipped on this device.`, startedAt);
    } catch (e) { job?.fail(e.message); helpers.setStatus(e.message, 'error'); }
  });
  render();
  return () => {};
}

/* --- 32. Images to PDF --- */
function mountImagesPdf(root, helpers, uid) {
  const images = []; // {name,url,img,width,height}
  root.innerHTML = intro('Combine JPG, PNG or WebP images into one PDF locally — one image per page.')
    + dropZone(uid, 'file', 'Images', 'image/*,.heic,.heif,.avif,.svg,.bmp,.tif,.tiff,.ico', true)
    + '<div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'pageSize', 'Page size', [['a4', 'A4'], ['letter', 'Letter'], ['a5', 'A5']], 'a4')
    + selectIn(uid, 'orientation', 'Orientation', [['portrait', 'Portrait'], ['landscape', 'Landscape']], 'portrait')
    + selectIn(uid, 'fit', 'Fit', [['contain', 'Fit inside page'], ['fill', 'Fill page (stretch)'], ['actual', 'Actual size (96dpi)']], 'contain')
    + numIn(uid, 'margin', 'Margin (points, 72 = 1 inch)', 36, 'min="0" max="200"')
    + btnRow(btn('download', 'Download PDF', true) + btn('clearList', 'Remove all'))
    + statsBox() + '</section><section><div data-list style="display:grid;gap:.5rem"></div></section></div>'
    + outputBox(uid, 'Images', 4, 'images.txt');
  const render = () => {
    q(root, '[data-list]').innerHTML = images.map((im, i) =>
      `<div style="display:flex;gap:.6rem;align-items:center;border:1px solid var(--border,#2a3a32);border-radius:12px;padding:.5rem">
        <img src="${im.url}" alt="" style="width:3.2rem;height:3.2rem;object-fit:cover;border-radius:8px">
        <span class="muted small" style="flex:1">${i + 1}. ${esc(im.name)} · ${im.width}×${im.height}</span>
        <button type="button" class="btn btn-ghost" data-up="${i}" aria-label="Move image ${i + 1} up">↑</button>
        <button type="button" class="btn btn-ghost" data-del="${i}" aria-label="Remove image ${i + 1}">✕</button>
      </div>`).join('') || '<p class="muted small">No images yet.</p>';
    qa(root, '[data-up]').forEach((el) => el.addEventListener('click', () => {
      const i = Number(el.dataset.up);
      if (i > 0) { [images[i - 1], images[i]] = [images[i], images[i - 1]]; render(); }
    }));
    qa(root, '[data-del]').forEach((el) => el.addEventListener('click', () => {
      const [gone] = images.splice(Number(el.dataset.del), 1);
      if (gone) URL.revokeObjectURL(gone.url);
      render();
    }));
    setStats(root, [['images', images.length], ['pages', images.length]]);
    setOutput(root, images.map((im, i) => `${i + 1}. ${im.name} ${im.width}x${im.height}`).join('\n'));
  };
  wireDrop(root, 'file', async (files) => {
    for (const file of files) {
      const url = URL.createObjectURL(file);
      try {
        const img = new Image();
        await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
        images.push({ name: file.name, url, img, width: img.naturalWidth, height: img.naturalHeight });
      } catch { URL.revokeObjectURL(url); helpers.setStatus(`Could not decode ${file.name}.`, 'error'); }
    }
    setDropLabel(root, 'file', `${images.length} image(s) loaded — tap to add more`);
    render();
  });
  q(root, '[data-action="clearList"]').addEventListener('click', () => {
    images.forEach((im) => URL.revokeObjectURL(im.url)); images.length = 0; render();
  });
  q(root, '[data-action="download"]').addEventListener('click', async () => {
    try {
      if (!images.length) throw new Error('Add at least one image first.');
      helpers.setStatus('Building PDF…');
      const prepared = [];
      for (const im of images) {
        const scale = Math.min(1, 2400 / Math.max(im.width, im.height));
        const w = Math.max(1, Math.round(im.width * scale));
        const h = Math.max(1, Math.round(im.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
        ctx.drawImage(im.img, 0, 0, w, h);
        const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
        prepared.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), width: w, height: h, components: 3 });
      }
      const pdf = buildImagesPdf(prepared, {
        pageSize: fieldVal(root, 'pageSize'), orientation: fieldVal(root, 'orientation'),
        fit: fieldVal(root, 'fit'), margin: fieldNum(root, 'margin', 36),
      });
      downloadBytes(pdf, 'images.pdf', 'application/pdf', helpers);
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  render();
  return () => images.forEach((im) => URL.revokeObjectURL(im.url));
}

/* --- 33. Table converter --- */
function mountTable(root, helpers, uid) {
  root.innerHTML = intro('Convert between CSV, JSON arrays and Markdown tables. Quoted fields, custom delimiters and pipe-escaping handled.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'from', 'Input format', [['csv', 'CSV'], ['json', 'JSON'], ['markdown', 'Markdown table']], 'csv')
    + selectIn(uid, 'to', 'Output format', [['json', 'JSON'], ['csv', 'CSV'], ['markdown', 'Markdown table']], 'json')
    + selectIn(uid, 'delimiter', 'Delimiter', [['auto', 'Auto-detect'], [',', 'Comma ,'], [';', 'Semicolon ;'], ['tab', 'Tab'], ['|', 'Pipe |']], 'auto')
    + checkIn('header', 'First row is a header', true)
    + checkIn('types', 'Detect numbers / booleans in JSON', true)
    + areaIn(uid, 'input', 'Input', 'name,age,city\nAda,36,London\nGrace,85,"New York, NY"', 8)
    + '</section><section>' + outputBox(uid, 'Output', 12, 'table.json') + '</section></div>';
  liveText(root, helpers, () => {
    const out = q(root, '[data-output]');
    if (out) out.dataset.filename = `table.${fieldVal(root, 'to') === 'markdown' ? 'md' : fieldVal(root, 'to')}`;
    return convertTable(fieldVal(root, 'input'), fieldVal(root, 'from'), fieldVal(root, 'to'), {
      delimiter: fieldVal(root, 'delimiter'), header: fieldChecked(root, 'header'), types: fieldChecked(root, 'types'),
    });
  });
  return () => {};
}

/* --- 34. YAML/JSON/TOML --- */
function mountConfig(root, helpers, uid) {
  root.innerHTML = intro('Convert config between YAML, JSON and TOML. Covers nested maps, lists, inline tables/arrays and scalars; anchors, tags and multiline TOML strings are not supported and will error clearly.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'from', 'Input format', [['yaml', 'YAML'], ['json', 'JSON'], ['toml', 'TOML']], 'yaml')
    + selectIn(uid, 'to', 'Output format', [['json', 'JSON'], ['yaml', 'YAML'], ['toml', 'TOML']], 'json')
    + areaIn(uid, 'input', 'Input', 'name: lazer\ntools: 165\nlocal: true\ntags:\n  - fast\n  - private\nowner:\n  site: vorhand.co.uk', 10)
    + '</section><section>' + outputBox(uid, 'Output', 12, 'config.json') + '</section></div>';
  liveText(root, helpers, () => {
    const out = q(root, '[data-output]');
    if (out) out.dataset.filename = `config.${fieldVal(root, 'to') === 'yaml' ? 'yaml' : fieldVal(root, 'to')}`;
    return convertConfig(fieldVal(root, 'input'), fieldVal(root, 'from'), fieldVal(root, 'to'));
  });
  return () => {};
}

/* --- 35. XML --- */
function mountXml(root, helpers, uid) {
  root.innerHTML = intro('Format, minify and convert XML ↔ JSON. Attributes become "@name", repeated elements become arrays, text becomes "#text" when mixed with children.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'mode', 'Mode', [['format', 'Pretty-print XML'], ['minify', 'Minify XML'], ['xml2json', 'XML → JSON'], ['json2xml', 'JSON → XML']], 'format')
    + areaIn(uid, 'input', 'Input', '<site name="vorhand"><tool id="31">PDF merger</tool><tool id="42">vCard QR</tool></site>', 8)
    + '</section><section>' + outputBox(uid, 'Output', 12, 'output.xml') + '</section></div>';
  liveText(root, helpers, () => {
    const mode = fieldVal(root, 'mode');
    const input = fieldVal(root, 'input');
    const out = q(root, '[data-output]');
    if (out) out.dataset.filename = mode === 'xml2json' ? 'output.json' : 'output.xml';
    if (mode === 'format') return formatXml(input);
    if (mode === 'minify') return minifyXml(input);
    if (mode === 'xml2json') return JSON.stringify(xmlToJson(input), null, 2);
    let data;
    try { data = JSON.parse(input); } catch (e) { throw new Error(`Invalid JSON: ${e.message}`); }
    return jsonToXml(data);
  });
  return () => {};
}

/* --- 36. HTML -> Markdown --- */
function mountHtmlMd(root, helpers, uid) {
  root.innerHTML = intro('Paste copied web content or raw HTML and get clean Markdown. Scripts and styles are stripped; tables, headings, lists, links, bold/italic and code are converted.')
    + field(uid, 'paste', 'Paste rich text here (or type HTML below)',
      `<div id="${uid}-paste" data-paste contenteditable="true" role="textbox" aria-label="Paste rich text here" style="border:2px dashed var(--border,#2a3a32);border-radius:14px;padding:1rem;min-height:4rem">Tap here and paste…</div>`)
    + areaIn(uid, 'input', 'HTML input', '<h2>Tools</h2><p>Fast <strong>local</strong> tools — see <a href="https://vorhand.co.uk./">the list</a>.</p>', 7)
    + outputBox(uid, 'Markdown output', 10, 'converted.md');
  const update = liveText(root, helpers, () => htmlToMarkdown(fieldVal(root, 'input')));
  const pasteBox = q(root, '[data-paste]');
  pasteBox.addEventListener('paste', (e) => {
    e.preventDefault();
    const html = e.clipboardData?.getData('text/html');
    const text = e.clipboardData?.getData('text/plain') || '';
    const input = q(root, '[data-field="input"]');
    input.value = html || text;
    pasteBox.textContent = 'Pasted — Markdown below. Paste again to replace.';
    update();
  });
  return () => {};
}

/* --- 37. ZIP --- */
function mountZip(root, helpers, uid) {
  let createFiles = [];
  let zipBytes = null; let zipEntries = [];
  root.innerHTML = intro('Create or extract ZIP files locally. Deflate compression and CRC checking included; extracted names are sanitised against path traversal.')
    + selectIn(uid, 'mode', 'Mode', [['create', 'Create ZIP'], ['extract', 'Extract ZIP']], 'create')
    + '<div data-create>'
    + dropZone(uid, 'files', 'Files to zip', '*/*', true)
    + checkIn('compress', 'Compress (deflate)', true)
    + btnRow(btn('makeZip', 'Download ZIP', true) + btn('clearFiles', 'Remove all'))
    + '</div><div data-extract hidden>'
    + dropZone(uid, 'zipfile', 'ZIP file', '.zip,application/zip', false)
    + '<div data-entries style="display:grid;gap:.5rem;margin:.75rem 0"></div>'
    + '</div>'
    + statsBox() + outputBox(uid, 'Contents', 6, 'zip-contents.txt');
  const syncMode = () => {
    const mode = fieldVal(root, 'mode');
    q(root, '[data-create]').hidden = mode !== 'create';
    q(root, '[data-extract]').hidden = mode !== 'extract';
  };
  q(root, '[data-field="mode"]').addEventListener('change', syncMode);
  const renderCreate = () => {
    setStats(root, [['files', createFiles.length],
      ['total size', formatBytesC(createFiles.reduce((s, f) => s + f.size, 0))]]);
    setOutput(root, createFiles.map((f) => `${f.name} (${formatBytesC(f.size)})`).join('\n'));
  };
  wireDrop(root, 'files', (files) => {
    createFiles.push(...files);
    setDropLabel(root, 'files', `${createFiles.length} file(s) ready — tap to add more`);
    renderCreate();
  });
  q(root, '[data-action="clearFiles"]').addEventListener('click', () => { createFiles = []; renderCreate(); });
  q(root, '[data-action="makeZip"]').addEventListener('click', async () => {
    const startedAt = Date.now();
    let cancelled = false;
    const job = helpers.progress?.('Creating ZIP', { onCancel: () => { cancelled = true; } });
    try {
      if (!createFiles.length) throw new Error('Add at least one file first.');
      helpers.setStatus('Zipping…');
      const files = [];
      for (let i = 0; i < createFiles.length; i++) {
        if (cancelled) throw new Error('Cancelled.');
        const f = createFiles[i];
        const buffer = helpers.readFileWithProgress
          ? await helpers.readFileWithProgress(f, (frac) => job?.update((i + frac) / createFiles.length, f.name))
          : await f.arrayBuffer();
        files.push({ name: f.name, data: new Uint8Array(buffer) });
      }
      job?.setIndeterminate('compressing…');
      downloadBytes(await createZipC(files, { compress: fieldChecked(root, 'compress') }),
        'archive.zip', 'application/zip', helpers);
      job?.done('ZIP ready.');
      helpers.notifyJobDone?.('🗜️ ZIP ready', 'Your archive finished on this device.', startedAt);
    } catch (e) { job?.fail(e.message); helpers.setStatus(e.message, 'error'); }
  });
  const renderEntries = () => {
    q(root, '[data-entries]').innerHTML = zipEntries.map((entry, i) =>
      `<div style="display:flex;gap:.6rem;align-items:center;border:1px solid var(--border,#2a3a32);border-radius:12px;padding:.5rem .7rem;flex-wrap:wrap">
        <span class="muted small" style="flex:1;min-width:10rem">${esc(entry.safeName)} · ${formatBytesC(entry.size)}${entry.isDirectory ? ' · folder' : ''}</span>
        ${entry.isDirectory ? '' : `<button type="button" class="btn btn-ghost" data-extract-one="${i}">Download</button>`}
      </div>`).join('');
    qa(root, '[data-extract-one]').forEach((el) => el.addEventListener('click', async () => {
      try {
        const entry = zipEntries[Number(el.dataset.extractOne)];
        const data = await extractZipEntry(zipBytes, entry);
        downloadBytes(data, entry.safeName.split('/').pop(), 'application/octet-stream', helpers);
      } catch (e) { helpers.setStatus(e.message, 'error'); }
    }));
    setStats(root, [['entries', zipEntries.length],
      ['uncompressed', formatBytesC(zipEntries.reduce((s, e) => s + e.size, 0))]]);
    setOutput(root, zipEntries.map((e) => `${e.safeName} (${formatBytesC(e.size)})`).join('\n'));
  };
  wireDrop(root, 'zipfile', async ([file]) => {
    const startedAt = Date.now();
    const job = helpers.progress?.('Reading ZIP');
    try {
      if (file.size > 200 * 1024 * 1024) throw new Error('ZIP is over 200 MB — too large for safe in-browser extraction.');
      zipBytes = new Uint8Array(helpers.readFileWithProgress
        ? await helpers.readFileWithProgress(file, (frac) => job?.update(frac, file.name))
        : await file.arrayBuffer());
      zipEntries = parseZip(zipBytes);
      setDropLabel(root, 'zipfile', `${file.name} · ${zipEntries.length} entries`);
      renderEntries();
      job?.done('ZIP read.');
      helpers.notifyJobDone?.('🗜️ ZIP read', `${zipEntries.length} entries ready on this device.`, startedAt);
      helpers.setStatus('ZIP read locally. Download individual files below.', 'ok');
    } catch (e) { job?.fail(e.message); helpers.setStatus(e.message, 'error'); }
  });
  syncMode(); renderCreate();
  return () => {};
}

/* --- 38. File size & bandwidth --- */
function mountFileSize(root, helpers, uid) {
  const units = Object.keys(SIZE_UNITS).map((u) => [u, u]);
  root.innerHTML = intro('Convert file sizes (decimal KB vs binary KiB included) and estimate transfer times with optional protocol overhead.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + numIn(uid, 'size', 'File size', 700, 'min="0" step="any"')
    + selectIn(uid, 'unit', 'Size unit', units, 'MB')
    + numIn(uid, 'speed', 'Connection speed', 100, 'min="0" step="any"')
    + selectIn(uid, 'speedUnit', 'Speed unit', [['Mbps', 'Mbps'], ['Gbps', 'Gbps'], ['Kbps', 'Kbps'], ['MBps', 'MB/s']], 'Mbps')
    + numIn(uid, 'overhead', 'Overhead % (headers, congestion)', 5, 'min="0" max="95" step="any"')
    + '</section><section>' + statsBox() + outputBox(uid, 'Conversions', 10, 'file-size.txt') + '</section></div>';
  liveText(root, helpers, () => {
    const bytes = convertSize(fieldNum(root, 'size'), fieldVal(root, 'unit'), 'B');
    const speedRaw = fieldNum(root, 'speed');
    const mbps = { Mbps: speedRaw, Gbps: speedRaw * 1000, Kbps: speedRaw / 1000, MBps: speedRaw * 8 }[fieldVal(root, 'speedUnit')];
    const secs = transferSeconds(bytes, mbps, fieldNum(root, 'overhead'));
    setStats(root, [['transfer time', humanDuration(secs)],
      ['exact seconds', secs.toFixed(2)], ['size in bytes', Math.round(bytes).toLocaleString('en-GB')]]);
    return ['B', 'KB', 'MB', 'GB', 'TB', 'KiB', 'MiB', 'GiB', 'TiB']
      .map((u) => `${u}: ${convertSize(bytes, 'B', u).toPrecision(6).replace(/\.?0+$/, '')}`)
      .join('\n')
      + `\n\nAt ${speedRaw} ${fieldVal(root, 'speedUnit')} with ${fieldNum(root, 'overhead')}% overhead: ${humanDuration(secs)} (${secs.toFixed(2)} s)`;
  });
  return () => {};
}

/* --- 39. SQL --- */
function mountSql(root, helpers, uid) {
  root.innerHTML = intro('Pretty-print SQL with clause breaks and uppercase keywords, or minify it. Strings and comments are preserved.')
    + selectIn(uid, 'mode', 'Mode', [['format', 'Format'], ['minify', 'Minify']], 'format')
    + checkIn('uppercase', 'Uppercase keywords', true)
    + areaIn(uid, 'input', 'SQL input', "select u.id, u.name, count(*) as orders from users u left join orders o on o.user_id = u.id where u.city = 'London' and u.age > 18 group by u.id, u.name order by orders desc limit 10", 7)
    + outputBox(uid, 'SQL output', 10, 'query.sql');
  liveText(root, helpers, () => (fieldVal(root, 'mode') === 'minify'
    ? minifySql(fieldVal(root, 'input'))
    : formatSql(fieldVal(root, 'input'), { uppercase: fieldChecked(root, 'uppercase') })));
  return () => {};
}

/* --- 40. .env --- */
function mountEnv(root, helpers, uid) {
  root.innerHTML = intro('Convert .env files to JSON and back. Comments, export prefixes and quoted values handled; masking is handy before sharing screenshots.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + selectIn(uid, 'mode', 'Mode', [['env2json', '.env → JSON'], ['json2env', 'JSON → .env']], 'env2json')
    + checkIn('mask', 'Mask values (JSON output)', false)
    + checkIn('types', 'Detect numbers / booleans', false)
    + areaIn(uid, 'input', 'Input', '# app config\nexport PORT=3000\nDATABASE_URL="postgres://localhost/app"\nDEBUG=true', 8)
    + '</section><section>' + outputBox(uid, 'Output', 10, 'config.json') + '</section></div>';
  liveText(root, helpers, () => {
    const out = q(root, '[data-output]');
    if (fieldVal(root, 'mode') === 'env2json') {
      if (out) out.dataset.filename = 'config.json';
      return envToJson(fieldVal(root, 'input'), { mask: fieldChecked(root, 'mask'), types: fieldChecked(root, 'types') });
    }
    if (out) out.dataset.filename = '.env';
    return jsonToEnv(fieldVal(root, 'input'));
  });
  return () => {};
}

/* --- 41. ICS --- */
function mountIcs(root, helpers, uid) {
  root.innerHTML = intro('Create .ics calendar files for Apple, Google and Outlook Calendar — one event from the form, or many from CSV (title,start,end,location,description).')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + textIn(uid, 'title', 'Event title', 'Team meeting')
    + field(uid, 'start', 'Start', `<input id="${uid}-start" class="input" data-field="start" type="datetime-local">`)
    + field(uid, 'end', 'End', `<input id="${uid}-end" class="input" data-field="end" type="datetime-local">`)
    + textIn(uid, 'location', 'Location', '')
    + areaIn(uid, 'description', 'Description', '', 3)
    + checkIn('allDay', 'All-day event (uses dates only)', false)
    + checkIn('utc', 'Treat times as UTC (adds Z)', false)
    + areaIn(uid, 'csv', '…or paste CSV events (overrides form)', '', 4)
    + btnRow(btn('downloadIcs', 'Download .ics', true))
    + '</section><section>' + outputBox(uid, 'ICS output', 14, 'event.ics') + '</section></div>';
  const build = () => {
    const csv = fieldVal(root, 'csv').trim();
    const events = csv ? csvToEvents(csv) : [{
      title: fieldVal(root, 'title'), start: fieldVal(root, 'start'), end: fieldVal(root, 'end'),
      location: fieldVal(root, 'location'), description: fieldVal(root, 'description'),
      allDay: fieldChecked(root, 'allDay'),
    }];
    if (!csv && !events[0].start) throw new Error('Pick a start date/time, or paste CSV events.');
    return buildIcs(events, { utc: fieldChecked(root, 'utc') });
  };
  liveText(root, helpers, build, { emptyStatus: 'Fill in the event or paste CSV.' });
  q(root, '[data-action="downloadIcs"]').addEventListener('click', () => {
    try { downloadBytes(new TextEncoder().encode(build()), 'event.ics', 'text/calendar', helpers); }
    catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  return () => {};
}

/* --- 42. vCard + QR --- */
function mountVCard(root, helpers, uid) {
  root.innerHTML = intro('Generate a .vcf contact card plus a scannable QR code (encoded locally, byte mode, ECC selectable). Download the card, or the QR as PNG/SVG.')
    + '<div class="tool-grid" style="align-items:start"><section>'
    + textIn(uid, 'name', 'Full name', 'Lazer')
    + textIn(uid, 'org', 'Organisation', '')
    + textIn(uid, 'title', 'Job title', '')
    + textIn(uid, 'phone', 'Mobile', '', 'type="tel" autocomplete="tel"')
    + textIn(uid, 'phoneWork', 'Work phone', '', 'type="tel"')
    + textIn(uid, 'email', 'Email', '', 'type="email" autocomplete="email"')
    + textIn(uid, 'url', 'Website', 'https://vorhand.co.uk')
    + textIn(uid, 'address', 'Address', '')
    + selectIn(uid, 'ecc', 'QR error correction', [['M', 'M — medium (~15%)'], ['Q', 'Q — quartile (~25%)'], ['L', 'L — low (~7%)'], ['H', 'H — high (~30%)']], 'M')
    + btnRow(btn('downloadVcf', 'Download .vcf', true) + btn('downloadPng', 'QR PNG') + btn('downloadSvg', 'QR SVG'))
    + statsBox()
    + '</section><section>'
    + '<div class="field"><label>QR preview</label><div data-qr style="border:1px solid var(--border,#2a3a32);border-radius:14px;padding:1rem;text-align:center;background:#fff"></div></div>'
    + outputBox(uid, 'vCard output', 10, 'contact.vcf')
    + '</section></div>';
  let currentQr = null;
  const build = () => buildVCard({
    name: fieldVal(root, 'name'), org: fieldVal(root, 'org'), title: fieldVal(root, 'title'),
    phone: fieldVal(root, 'phone'), phoneWork: fieldVal(root, 'phoneWork'),
    email: fieldVal(root, 'email'), url: fieldVal(root, 'url'), address: fieldVal(root, 'address'),
  });
  const update = () => {
    try {
      const vcf = build();
      setOutput(root, vcf);
      currentQr = encodeQr(vcf, { ecc: fieldVal(root, 'ecc') });
      q(root, '[data-qr]').innerHTML = qrToSvg(currentQr.modules, { scale: 6 })
        .replace('<svg ', '<svg style="max-width:100%;height:auto" role="img" aria-label="Contact QR code" ');
      setStats(root, [['QR version', currentQr.version], ['modules', `${currentQr.size}×${currentQr.size}`],
        ['payload', `${new TextEncoder().encode(vcf).length} bytes`]]);
      helpers.setStatus('Ready — scan the QR or download the .vcf.', 'ok');
    } catch (e) {
      currentQr = null;
      q(root, '[data-qr]').innerHTML = '';
      setOutput(root, '');
      helpers.setStatus(e.message, 'error');
    }
  };
  qa(root, 'input, select').forEach((el) => {
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });
  q(root, '[data-action="downloadVcf"]').addEventListener('click', () => {
    try { downloadBytes(new TextEncoder().encode(build()), 'contact.vcf', 'text/vcard', helpers); }
    catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="downloadSvg"]').addEventListener('click', () => {
    if (!currentQr) { helpers.setStatus('Fix the contact details first.', 'error'); return; }
    downloadBytes(new TextEncoder().encode(qrToSvg(currentQr.modules, { scale: 10 })),
      'contact-qr.svg', 'image/svg+xml', helpers);
  });
  q(root, '[data-action="downloadPng"]').addEventListener('click', () => {
    if (!currentQr) { helpers.setStatus('Fix the contact details first.', 'error'); return; }
    const scale = 12; const margin = 4;
    const dim = (currentQr.size + margin * 2) * scale;
    const canvas = document.createElement('canvas');
    canvas.width = dim; canvas.height = dim;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = '#000000';
    currentQr.modules.forEach((row, y) => row.forEach((cell, x) => {
      if (cell) ctx.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
    }));
    canvas.toBlob((blob) => downloadBlob(blob, 'contact-qr.png', helpers), 'image/png');
  });
  update();
  return () => {};
}

const MOUNTERS = {
  'pdf-merger-splitter-and-page-extractor': mountPdf,
  'images-to-pdf-converter': mountImagesPdf,
  'csv-to-json-to-markdown-table-converter': mountTable,
  'yaml-to-json-to-toml-converter': mountConfig,
  'xml-formatter-and-xml-to-json-converter': mountXml,
  'html-table-rich-text-to-markdown-converter': mountHtmlMd,
  'client-side-zip-creator-and-extractor': mountZip,
  'file-size-and-bandwidth-transfer-calculator': mountFileSize,
  'sql-formatter-and-minifier': mountSql,
  'env-env-to-json-config-converter': mountEnv,
  'text-csv-to-ics-calendar-event-generator': mountIcs,
  'vcard-vcf-contact-qr-and-file-generator': mountVCard,
};

export function mountCatC(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-c-${mountSeq}`;
  root.dataset.toolId = id;
  const cleanup = mounter(root, h, uid);
  h.setStatus('Ready — runs entirely on this device. Nothing is uploaded.', 'ok');
  return typeof cleanup === 'function' ? cleanup : () => {};
}
