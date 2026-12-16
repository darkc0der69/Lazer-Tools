// Category D tools (43-64) Developer, Web & Networking for vorhand.co.uk Tools Phase 4.
// Vanilla ES module: no external dependencies, no network requests, no eval.
// Pure functions are DOM-free and node-testable; mountCatD builds the UI.
// QR encoding is shared from tools-qr.js; barcodes are implemented here.

import { encodeQr, qrToSvg } from './tools-qr.js?v=1.73.0';

export const CAT_D_IDS = [
  'json-formatter-validator-and-minifier',
  'json-path-and-query-tester',
  'regex-tester-and-explainer',
  'jwt-decoder-and-inspector',
  'base64-and-url-encoder-decoder',
  'ipv4-ipv6-subnet-and-cidr-calculator',
  'unix-timestamp-and-timezone-converter',
  'cron-expression-parser-and-generator',
  'url-parser-and-query-string-builder',
  'html-entity-encoder-decoder',
  'css-unit-converter-px-to-rem-to-em-to-vw-vh',
  'chmod-linux-permissions-calculator',
  'http-status-code-and-mime-type-lookup',
  'user-agent-and-browser-capability-inspector',
  'html-css-js-minifier',
  'meta-tag-and-open-graph-previewer',
  'gitignore-and-robots-txt-generator',
  'qr-barcode-generator',
  'git-command-builder-and-cheatsheet',
  'ascii-hex-binary-decimal-converter',
  'big-o-and-data-structure-quick-reference',
  'webhook-and-json-payload-mock-generator',
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const escapeHtmlD = esc;

/* ================= 43. JSON formatter / validator / minifier ================= */

export function jsonErrorLocation(text, err) {
  const msg = String(err?.message || err || '');
  let pos = null;
  const m = msg.match(/position\s+(\d+)/i);
  if (m) pos = Number(m[1]);
  if (pos == null) {
    // Fallback: scan for common issues to give a useful location.
    pos = scanJsonError(text);
  }
  if (pos == null) return { position: null, line: null, column: null, message: msg };
  pos = clamp(pos, 0, text.length);
  const before = text.slice(0, pos);
  const line = before.split('\n').length;
  const column = pos - before.lastIndexOf('\n');
  const lineText = text.split('\n')[line - 1] || '';
  return { position: pos, line, column, lineText, caret: `${' '.repeat(Math.max(0, column - 1))}^`, message: msg };
}
function scanJsonError(text) {
  // Token-level scan: find first structural problem (unclosed string/bracket,
  // trailing comma, single quotes, unquoted keys, control chars).
  const stack = [];
  let inStr = false; let escNext = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inStr) {
      if (escNext) escNext = false;
      else if (ch === '\\') escNext = true;
      else if (ch === '"') inStr = false;
      else if (ch < ' ') return i;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "'") return i;
    else if ('{[ '.includes(ch) && ch !== ' ') stack.push(ch);
    else if ('}]'.includes(ch)) {
      const open = stack.pop();
      if ((ch === '}' && open !== '{') || (ch === ']' && open !== '[')) return i;
    } else if (ch === ',') {
      const rest = text.slice(i + 1).match(/^\s*([}\]])/);
      if (rest) return i;
    }
  }
  if (inStr || stack.length) return text.length;
  const missing = text.match(/:\s*([}\],])/);
  if (missing) return text.indexOf(missing[0]) + missing[0].length - 1;
  const bare = text.match(/[{,]\s*([A-Za-z_$][\w$]*)\s*:/);
  if (bare) return text.indexOf(bare[1], text.indexOf(bare[0]));
  return null;
}
const sortKeysDeep = (v) => {
  if (Array.isArray(v)) return v.map(sortKeysDeep);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeysDeep(v[k])]));
  }
  return v;
};
export function formatJson(text, { indent = 2, sortKeys = false, minify = false } = {}) {
  const src = String(text ?? '');
  if (!src.trim()) throw new Error('Paste some JSON first.');
  if (src.length > 2_000_000) throw new Error('JSON is over the 2 MB local limit.');
  let data;
  try { data = JSON.parse(src); } catch (e) {
    const loc = jsonErrorLocation(src, e);
    const where = loc.line ? ` at line ${loc.line}, column ${loc.column}` : '';
    const err = new Error(`Invalid JSON${where}: ${loc.message}${loc.lineText ? `\n${loc.lineText}\n${loc.caret}` : ''}`);
    err.location = loc;
    throw err;
  }
  const value = sortKeys ? sortKeysDeep(data) : data;
  const out = minify ? JSON.stringify(value) : JSON.stringify(value, null, indent === 'tab' ? '\t' : Number(indent) || 2);
  const count = (v) => {
    if (Array.isArray(v)) return { keys: 0, items: v.length + v.reduce((a, x) => a + count(x).items, 0), depth: 1 + Math.max(0, ...v.map((x) => count(x).depth)) };
    if (v && typeof v === 'object') {
      const ks = Object.keys(v);
      return { keys: ks.length + ks.reduce((a, k) => a + count(v[k]).keys, 0), items: ks.reduce((a, k) => a + count(v[k]).items, 0), depth: 1 + Math.max(0, ...ks.map((k) => count(v[k]).depth)) };
    }
    return { keys: 0, items: 0, depth: 0 };
  };
  const stats = count(data);
  return { output: out, data, ...stats, bytes: new TextEncoder().encode(out).length };
}
export function highlightJson(json) {
  return esc(json).replace(
    /(&quot;(?:\\.|[^&])*?&quot;)(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
    (m, str, colon, kw) => {
      if (str) return `<span style="color:${colon ? '#7dd3fc' : '#a7f3d0'}">${str}</span>${colon || ''}`;
      if (kw) return `<span style="color:#f0abfc">${m}</span>`;
      return `<span style="color:#fcd34d">${m}</span>`;
    });
}

/* ================= 44. JSONPath tester ================= */

export function parseJsonPath(path) {
  const src = String(path || '').trim();
  if (!src.startsWith('$')) throw new Error('JSONPath must start with $ (e.g. $.store.book[0].title).');
  if (src.length > 500) throw new Error('JSONPath is too long (500 character limit).');
  const tokens = [];
  let i = 1;
  while (i < src.length) {
    if (src.startsWith('..', i)) {
      i += 2;
      if (src[i] === '*') { tokens.push({ type: 'recursiveWildcard' }); i += 1; continue; }
      const name = readName(src, i);
      if (name) { tokens.push({ type: 'recursive', name: name.value }); i = name.next; continue; }
      if (src[i] === '[') { tokens.push({ type: 'recursiveSelf' }); continue; }
      throw new Error(`Expected a name or * after .. at position ${i}.`);
    }
    if (src[i] === '.') {
      i += 1;
      if (src[i] === '*') { tokens.push({ type: 'wildcard' }); i += 1; continue; }
      const name = readName(src, i);
      if (!name) throw new Error(`Expected a property name after . at position ${i}.`);
      tokens.push({ type: 'child', name: name.value }); i = name.next; continue;
    }
    if (src[i] === '[') {
      const close = findBracketClose(src, i);
      if (close < 0) throw new Error(`Unclosed [ at position ${i}.`);
      const inner = src.slice(i + 1, close).trim();
      tokens.push(parseBracket(inner, i));
      i = close + 1; continue;
    }
    throw new Error(`Unexpected character "${src[i]}" at position ${i}.`);
  }
  return tokens;
}
function readName(src, i) {
  const m = src.slice(i).match(/^[A-Za-z_$][A-Za-z0-9_$]*/);
  return m ? { value: m[0], next: i + m[0].length } : null;
}
function findBracketClose(src, start) {
  let depth = 0; let quote = null;
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i];
    if (quote) { if (ch === quote && src[i - 1] !== '\\') quote = null; continue; }
    if (ch === "'" || ch === '"') quote = ch;
    else if (ch === '[') depth += 1;
    else if (ch === ']') { depth -= 1; if (depth === 0) return i; }
  }
  return -1;
}
function parseBracket(inner, at) {
  if (inner === '*') return { type: 'wildcard' };
  if (/^-?\d+$/.test(inner)) return { type: 'index', index: Number(inner) };
  if (/^-?\d*\s*:\s*-?\d*(?:\s*:\s*-?\d*)?$/.test(inner) && inner.includes(':')) {
    const [a, b, c] = inner.split(':').map((s) => (s.trim() === '' ? null : Number(s)));
    return { type: 'slice', start: a, end: b, step: c ?? 1 };
  }
  const quoted = inner.match(/^'((?:\\.|[^'])*)'$/) || inner.match(/^"((?:\\.|[^"])*)"$/);
  if (quoted) return { type: 'child', name: quoted[1].replace(/\\(.)/g, '$1') };
  if (inner.includes(',')) {
    const parts = inner.split(',').map((s) => s.trim());
    if (parts.every((p) => /^-?\d+$/.test(p))) return { type: 'indexUnion', indexes: parts.map(Number) };
    const names = parts.map((p) => (p.match(/^'([^']*)'$/) || p.match(/^"([^"]*)"$/))?.[1]);
    if (names.every((n) => n != null)) return { type: 'childUnion', names };
  }
  if (inner.startsWith('?(') && inner.endsWith(')')) {
    return { type: 'filter', expr: inner.slice(2, -1).trim() };
  }
  throw new Error(`Unsupported bracket expression [${inner}] at position ${at}. Supported: [0], [-1], [*], [1:3], ['key'], [?(@.price < 10)].`);
}
function evalFilter(expr, item) {
  // Safe mini-evaluator: @, @.a.b, literals, == != < <= > >=, && ||, existence.
  const orParts = splitTop(expr, '||');
  return orParts.some((part) => splitTop(part, '&&').every((cond) => evalCondition(cond.trim(), item)));
}
function splitTop(expr, sep) {
  const parts = []; let cur = ''; let quote = null;
  for (let i = 0; i < expr.length; i += 1) {
    const ch = expr[i];
    if (quote) { cur += ch; if (ch === quote) quote = null; continue; }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
    if (expr.startsWith(sep, i)) { parts.push(cur); cur = ''; i += sep.length - 1; continue; }
    cur += ch;
  }
  parts.push(cur);
  return parts;
}
function resolveAt(ref, item) {
  if (ref === '@') return item;
  const parts = ref.slice(2).split('.').filter(Boolean);
  let cur = item;
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[p];
  }
  return cur;
}
function literalValue(raw) {
  const s = raw.trim();
  if (/^'.*'$/.test(s) || /^".*"$/.test(s)) return s.slice(1, -1);
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return undefined;
}
function evalCondition(cond, item) {
  const m = cond.match(/^(@(?:\.[A-Za-z_$][\w$]*)*)\s*(==|!=|<=|>=|<|>)?\s*(.*)$/);
  if (!m) throw new Error(`Unsupported filter condition: ${cond}`);
  const left = resolveAt(m[1], item);
  if (!m[2]) return left !== undefined;
  const right = literalValue(m[3]);
  if (right === undefined && m[3].trim() !== 'undefined') throw new Error(`Unsupported filter value: ${m[3]}`);
  switch (m[2]) {
    case '==': return left === right;
    case '!=': return left !== right;
    case '<': return left < right;
    case '<=': return left <= right;
    case '>': return left > right;
    case '>=': return left >= right;
    default: return false;
  }
}
const childPath = (base, key) => (/^[A-Za-z_$][\w$]*$/.test(key) ? `${base}.${key}` : `${base}['${String(key).replace(/'/g, "\\'")}']`);
export function queryJsonPath(data, path) {
  const tokens = parseJsonPath(path);
  let nodes = [{ value: data, path: '$' }];
  for (const tok of tokens) {
    const next = [];
    const push = (value, p) => { if (next.length < 5000) next.push({ value, path: p }); };
    for (const node of nodes) {
      const v = node.value;
      if (tok.type === 'child') {
        if (v && typeof v === 'object' && tok.name in v) push(v[tok.name], childPath(node.path, tok.name));
      } else if (tok.type === 'childUnion') {
        for (const name of tok.names) if (v && typeof v === 'object' && name in v) push(v[name], childPath(node.path, name));
      } else if (tok.type === 'index' || tok.type === 'indexUnion') {
        const idxs = tok.type === 'index' ? [tok.index] : tok.indexes;
        if (Array.isArray(v)) for (const ix of idxs) {
          const real = ix < 0 ? v.length + ix : ix;
          if (real >= 0 && real < v.length) push(v[real], `${node.path}[${real}]`);
        }
      } else if (tok.type === 'wildcard') {
        if (Array.isArray(v)) v.forEach((x, ix) => push(x, `${node.path}[${ix}]`));
        else if (v && typeof v === 'object') Object.keys(v).forEach((k) => push(v[k], childPath(node.path, k)));
      } else if (tok.type === 'slice') {
        if (Array.isArray(v)) {
          const step = tok.step || 1;
          if (step === 0) throw new Error('Slice step cannot be 0.');
          let start = tok.start ?? (step > 0 ? 0 : v.length - 1);
          let end = tok.end ?? (step > 0 ? v.length : -v.length - 1);
          if (start < 0) start += v.length;
          if (end < 0) end += v.length;
          for (let ix = start; step > 0 ? ix < end : ix > end; ix += step) {
            if (ix >= 0 && ix < v.length) push(v[ix], `${node.path}[${ix}]`);
          }
        }
      } else if (tok.type === 'filter') {
        const items = Array.isArray(v) ? v.map((x, ix) => [x, `${node.path}[${ix}]`])
          : v && typeof v === 'object' ? Object.keys(v).map((k) => [v[k], childPath(node.path, k)]) : [];
        for (const [x, p] of items) if (evalFilter(tok.expr, x)) push(x, p);
      } else if (tok.type === 'recursive' || tok.type === 'recursiveWildcard' || tok.type === 'recursiveSelf') {
        const walk = (val, p, depth) => {
          if (depth > 100) return;
          if (tok.type === 'recursiveSelf') push(val, p);
          if (Array.isArray(val)) val.forEach((x, ix) => {
            if (tok.type === 'recursiveWildcard') push(x, `${p}[${ix}]`);
            walk(x, `${p}[${ix}]`, depth + 1);
          });
          else if (val && typeof val === 'object') Object.keys(val).forEach((k) => {
            if (tok.type === 'recursive' && k === tok.name) push(val[k], childPath(p, k));
            if (tok.type === 'recursiveWildcard') push(val[k], childPath(p, k));
            walk(val[k], childPath(p, k), depth + 1);
          });
        };
        walk(v, node.path, 0);
      }
    }
    nodes = next;
    if (!nodes.length) break;
  }
  return nodes;
}

/* ================= 45. Regex tester ================= */

export const REGEX_PRESETS = [
  ['Email', '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}', 'gi'],
  ['URL', 'https?://[^\\s/$.?#].[^\\s]*', 'gi'],
  ['UK postcode', '\\b[A-Z]{1,2}\\d[A-Z\\d]?\\s*\\d[A-Z]{2}\\b', 'gi'],
  ['IPv4', '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b', 'g'],
  ['Hex colour', '#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b', 'g'],
  ['Date YYYY-MM-DD', '\\b\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])\\b', 'g'],
  ['Phone (loose)', '\\+?\\d[\\d\\s()-]{7,}\\d', 'g'],
  ['Words', '\\b\\w+\\b', 'g'],
];
export function testRegex(pattern, flags, text, replacement = '') {
  const src = String(pattern ?? '');
  const subject = String(text ?? '');
  if (!src) throw new Error('Enter a regex pattern.');
  if (src.length > 1000) throw new Error('Pattern over the 1,000 character safety limit.');
  if (subject.length > 200000) throw new Error('Test text over the 200,000 character safety limit.');
  const cleanFlags = [...new Set(String(flags || '').split('').filter((f) => 'gimsuyd'.includes(f)))].join('');
  let re;
  try { re = new RegExp(src, cleanFlags.includes('g') ? cleanFlags : `${cleanFlags}g`); }
  catch (e) { throw new Error(`Invalid regex: ${e.message}`); }
  const matches = [];
  const started = Date.now();
  let m;
  re.lastIndex = 0;
  while ((m = re.exec(subject)) !== null) {
    matches.push({
      match: m[0], index: m.index,
      groups: m.slice(1).map((g) => g ?? null),
      named: m.groups ? { ...m.groups } : {},
    });
    if (matches.length >= 1000) break;
    if (m[0] === '') re.lastIndex += 1;
    if (Date.now() - started > 2000) throw new Error('Regex took too long — possible catastrophic backtracking. Simplify the pattern or shorten the text.');
    if (!cleanFlags.includes('g')) break;
  }
  let replaced = null;
  if (replacement !== '') {
    re.lastIndex = 0;
    replaced = subject.replace(re, replacement);
  }
  return { matches, count: matches.length, flags: cleanFlags, replaced, explanation: explainRegex(src) };
}
export function explainRegex(pattern) {
  const src = String(pattern || '');
  const notes = [];
  const checks = [
    [/^\^/, 'starts with ^ — anchors to start of string/line'],
    [/\$$/, 'ends with $ — anchors to end of string/line'],
    [/\\d/, '\\d — digit'], [/\\w/, '\\w — word character'], [/\\s/, '\\s — whitespace'],
    [/\\b/, '\\b — word boundary'], [/\.\*/, '.* — any characters, greedy'],
    [/\.\+/, '.+ — one or more of any character'], [/\[\^/, '[^…] — negated character class'],
    [/\[[^\]]+\]/, '[…] — character class'], [/\(\?:/, '(?:…) — non-capturing group'],
    [/\(\?<[A-Za-z]/, '(?<name>…) — named capture group'], [/\((?!\?)/, '(…) — capture group'],
    [/\|/, '| — alternation (or)'], [/\{\d/, '{n,m} — repeat count'],
    [/[+*]\?/, '+? / *? — lazy quantifier'], [/\?/, '? — optional / lazy marker'],
    [/\(\?=/, '(?=…) — lookahead'], [/\(\?!/, '(?!…) — negative lookahead'],
  ];
  for (const [re, note] of checks) if (re.test(src)) notes.push(note);
  return notes.length ? notes : ['Literal match — no special constructs detected.'];
}

/* ================= 46. JWT decoder ================= */

const b64urlToBytes = (s) => {
  const clean = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  const bin = typeof atob === 'function' ? atob(padded) : Buffer.from(padded, 'base64').toString('binary');
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
export function decodeJwt(token, nowMs = Date.now()) {
  const parts = String(token || '').trim().split('.');
  if (parts.length !== 3) throw new Error(`A JWT has 3 dot-separated parts; this has ${parts.length}.`);
  const decodePart = (part, label) => {
    try { return JSON.parse(new TextDecoder().decode(b64urlToBytes(part))); }
    catch { throw new Error(`JWT ${label} is not valid base64url-encoded JSON.`); }
  };
  const header = decodePart(parts[0], 'header');
  const payload = decodePart(parts[1], 'payload');
  const times = {};
  for (const key of ['iat', 'exp', 'nbf']) {
    if (typeof payload[key] === 'number') {
      times[key] = { seconds: payload[key], iso: new Date(payload[key] * 1000).toISOString() };
    }
  }
  const nowSec = Math.floor(nowMs / 1000);
  const status = typeof payload.exp === 'number'
    ? (payload.exp <= nowSec ? `Expired ${nowSec - payload.exp}s ago` : `Valid for another ${payload.exp - nowSec}s`)
    : 'No exp claim';
  return {
    header, payload, times, status,
    algorithm: header.alg || '(none stated)',
    signatureBytes: parts[2] ? b64urlToBytes(parts[2]).length : 0,
    signature: parts[2],
  };
}

/* ================= 47. Base64 & URL ================= */

export function base64Encode(text, { wrap = 0, urlSafe = false } = {}) {
  const bytes = new TextEncoder().encode(String(text ?? ''));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  let out = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  if (urlSafe) out = out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (wrap > 0) out = out.replace(new RegExp(`(.{${wrap}})`, 'g'), '$1\n').trim();
  return out;
}
export function base64Decode(text) {
  const clean = String(text || '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!clean) return '';
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) throw new Error('Not valid Base64 (bad characters).');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  let bytes;
  try { bytes = b64urlToBytes(padded); } catch { throw new Error('Not valid Base64 (could not decode).'); }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new Error('Decoded bytes are not valid UTF-8 text — it may be binary data.'); }
}
export const bytesToBase64 = (bytes) => {
  let bin = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 0x8000) bin += String.fromCharCode(...arr.subarray(i, i + 0x8000));
  return typeof btoa === 'function' ? btoa(bin) : Buffer.from(arr).toString('base64');
};
export function urlEncodeDecode(text, mode) {
  const src = String(text ?? '');
  try {
    switch (mode) {
      case 'encodeComponent': return encodeURIComponent(src);
      case 'decodeComponent': return decodeURIComponent(src.replace(/\+/g, '%20'));
      case 'encodeFull': return encodeURI(src);
      case 'decodeFull': return decodeURI(src);
      default: throw new Error(`Unknown mode ${mode}`);
    }
  } catch (e) {
    if (e instanceof URIError) throw new Error('Malformed percent-encoding in input.');
    throw e;
  }
}

/* ================= 48. Subnet / CIDR ================= */

export function parseIpv4(ip) {
  const parts = String(ip || '').trim().split('.');
  if (parts.length !== 4) throw new Error('IPv4 address needs 4 octets, e.g. 192.168.1.10');
  const nums = parts.map((p) => {
    if (!/^\d{1,3}$/.test(p) || Number(p) > 255) throw new Error(`Bad IPv4 octet "${p}".`);
    return Number(p);
  });
  return nums.reduce((a, n) => a * 256 + n, 0);
}
export const ipv4ToString = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');
export function ipv4Type(n) {
  const [a, b] = [Math.floor(n / 2 ** 24), Math.floor(n / 2 ** 16) % 256];
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'Private (RFC 1918)';
  if (a === 127) return 'Loopback';
  if (a === 169 && b === 254) return 'Link-local';
  if (a === 100 && b >= 64 && b <= 127) return 'CGNAT shared address space';
  if (a >= 224 && a <= 239) return 'Multicast';
  if (a === 0) return 'Unspecified / software scope';
  if (a >= 240) return 'Reserved';
  return 'Public';
}
export function subnetV4(input) {
  const m = String(input || '').trim().match(/^(\d+\.\d+\.\d+\.\d+)(?:\s*\/\s*(\d{1,2})|\s+(\d+\.\d+\.\d+\.\d+))?$/);
  if (!m) throw new Error('Enter CIDR like 192.168.1.10/24 (or address + dotted mask).');
  const ip = parseIpv4(m[1]);
  let prefix;
  if (m[3]) {
    const mask = parseIpv4(m[3]);
    prefix = mask.toString(2).split('1').length - 1;
    if (mask !== (prefix === 0 ? 0 : (2 ** 32 - 2 ** (32 - prefix)))) throw new Error('Netmask is not contiguous.');
  } else prefix = m[2] == null ? 32 : Number(m[2]);
  if (prefix > 32) throw new Error('IPv4 prefix must be 0–32.');
  const size = 2 ** (32 - prefix);
  const network = Math.floor(ip / size) * size;
  const broadcast = network + size - 1;
  const mask = prefix === 0 ? 0 : 2 ** 32 - size;
  return {
    version: 4, address: ipv4ToString(ip), prefix, cidr: `${ipv4ToString(network)}/${prefix}`,
    netmask: ipv4ToString(mask), wildcard: ipv4ToString(size - 1),
    network: ipv4ToString(network), broadcast: ipv4ToString(broadcast),
    firstHost: prefix >= 31 ? ipv4ToString(network) : ipv4ToString(network + 1),
    lastHost: prefix >= 31 ? ipv4ToString(broadcast) : ipv4ToString(broadcast - 1),
    totalAddresses: size, usableHosts: prefix >= 31 ? size : size - 2,
    type: ipv4Type(ip),
    binary: [24, 16, 8, 0].map((s) => (Math.floor(ip / 2 ** s) % 256).toString(2).padStart(8, '0')).join('.'),
  };
}
export function parseIpv6(ip) {
  let src = String(ip || '').trim().toLowerCase();
  if (!src) throw new Error('Enter an IPv6 address.');
  if (src.includes('.')) { // embedded IPv4 tail
    const lastColon = src.lastIndexOf(':');
    const v4 = parseIpv4(src.slice(lastColon + 1));
    src = `${src.slice(0, lastColon + 1)}${Math.floor(v4 / 65536).toString(16)}:${(v4 % 65536).toString(16)}`;
  }
  const halves = src.split('::');
  if (halves.length > 2) throw new Error('IPv6 address can contain :: only once.');
  const parseGroups = (s) => (s === '' ? [] : s.split(':').map((g) => {
    if (!/^[0-9a-f]{1,4}$/.test(g)) throw new Error(`Bad IPv6 group "${g}".`);
    return parseInt(g, 16);
  }));
  let groups;
  if (halves.length === 2) {
    const left = parseGroups(halves[0]); const right = parseGroups(halves[1]);
    if (left.length + right.length > 7) throw new Error('Too many IPv6 groups around ::.');
    groups = [...left, ...Array(8 - left.length - right.length).fill(0), ...right];
  } else {
    groups = parseGroups(src);
    if (groups.length !== 8) throw new Error('IPv6 without :: needs exactly 8 groups.');
  }
  return groups;
}
export function formatIpv6(groups) {
  // RFC 5952 compression: longest zero run >= 2
  let bestStart = -1; let bestLen = 0; let curStart = -1; let curLen = 0;
  groups.forEach((g, i) => {
    if (g === 0) { if (curStart < 0) { curStart = i; curLen = 1; } else curLen += 1; }
    else { if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; } curStart = -1; curLen = 0; }
  });
  if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; }
  const hex = groups.map((g) => g.toString(16));
  if (bestLen < 2) return hex.join(':');
  const left = hex.slice(0, bestStart).join(':');
  const right = hex.slice(bestStart + bestLen).join(':');
  return `${left}::${right}`;
}
export function subnetV6(input) {
  const m = String(input || '').trim().match(/^(.+?)(?:\s*\/\s*(\d{1,3}))?$/);
  const groups = parseIpv6(m[1]);
  const prefix = m[2] == null ? 128 : Number(m[2]);
  if (prefix > 128) throw new Error('IPv6 prefix must be 0–128.');
  const value = groups.reduce((a, g) => a * 65536n + BigInt(g), 0n);
  const hostBits = BigInt(128 - prefix);
  const network = hostBits === 0n ? value : (value >> hostBits) << hostBits;
  const last = network + (hostBits === 0n ? 0n : (1n << hostBits) - 1n);
  const toGroups = (v) => Array.from({ length: 8 }, (_, i) => Number((v >> BigInt(112 - i * 16)) & 0xffffn));
  const type = groups.every((g) => g === 0) ? 'Unspecified ::'
    : groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1 ? 'Loopback ::1'
      : (groups[0] & 0xffc0) === 0xfe80 ? 'Link-local'
        : (groups[0] & 0xfe00) === 0xfc00 ? 'Unique local (private)'
          : (groups[0] & 0xff00) === 0xff00 ? 'Multicast' : 'Global unicast';
  return {
    version: 6, address: formatIpv6(groups),
    expanded: groups.map((g) => g.toString(16).padStart(4, '0')).join(':'),
    prefix, cidr: `${formatIpv6(toGroups(network))}/${prefix}`,
    network: formatIpv6(toGroups(network)), lastAddress: formatIpv6(toGroups(last)),
    totalAddresses: (1n << hostBits).toString(), type,
  };
}
export function subnetCalc(input) {
  const src = String(input || '').trim();
  return src.includes(':') ? subnetV6(src) : subnetV4(src);
}

/* ================= 49. Timestamp & timezones ================= */

export function convertTimestamp(input, unit = 'auto') {
  const raw = String(input ?? '').trim();
  if (!raw) throw new Error('Enter a timestamp or date.');
  let ms;
  if (/^-?\d+(\.\d+)?$/.test(raw)) {
    const n = Number(raw);
    const digits = raw.replace('-', '').split('.')[0].length;
    const u = unit !== 'auto' ? unit : digits <= 10 ? 's' : digits <= 13 ? 'ms' : digits <= 16 ? 'us' : 'ns';
    ms = u === 's' ? n * 1000 : u === 'ms' ? n : u === 'us' ? n / 1000 : n / 1e6;
    var detectedUnit = u;
  } else {
    ms = Date.parse(raw);
    if (Number.isNaN(ms)) throw new Error('Could not parse that as a timestamp or date. Try 1700000000 or 2026-12-15T12:00:00Z.');
    var detectedUnit = 'date';
  }
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) throw new Error('Timestamp out of representable range.');
  return {
    ms: Math.round(ms), seconds: Math.floor(ms / 1000),
    iso: d.toISOString(), utc: d.toUTCString(),
    unit: detectedUnit,
  };
}
export function relativeTime(ms, nowMs = Date.now()) {
  const diff = Math.round((ms - nowMs) / 1000);
  const abs = Math.abs(diff);
  const units = [[31557600, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']];
  for (const [secs, name] of units) {
    if (abs >= secs) {
      const v = Math.floor(abs / secs);
      return diff >= 0 ? `in ${v} ${name}${v === 1 ? '' : 's'}` : `${v} ${name}${v === 1 ? '' : 's'} ago`;
    }
  }
  return 'now';
}
export const TIMEZONES = ['UTC', 'Europe/London', 'Europe/Paris', 'America/New_York', 'America/Chicago',
  'America/Denver', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Singapore',
  'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Auckland'];
export function timezoneTable(ms, zones = TIMEZONES) {
  return zones.map((zone) => {
    try {
      const fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone, weekday: 'short', year: 'numeric', month: 'short', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZoneName: 'shortOffset',
      });
      return { zone, time: fmt.format(new Date(ms)) };
    } catch { return { zone, time: '(unsupported in this browser)' }; }
  });
}

/* ================= 50. Cron parser ================= */

const CRON_MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const CRON_DAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
function parseCronField(field, min, max, names = {}, label = 'field') {
  const values = new Set();
  for (const part of String(field).split(',')) {
    const [range, stepRaw] = part.split('/');
    const step = stepRaw == null ? 1 : Number(stepRaw);
    if (!Number.isInteger(step) || step < 1) throw new Error(`Bad step in cron ${label}: "${part}"`);
    const val = (s) => {
      const key = s.toLowerCase();
      if (key in names) return names[key];
      if (!/^\d+$/.test(s)) throw new Error(`Bad value "${s}" in cron ${label}.`);
      return Number(s);
    };
    let lo; let hi;
    if (range === '*') { lo = min; hi = max; }
    else if (range.includes('-')) { [lo, hi] = range.split('-').map(val); }
    else { lo = val(range); hi = stepRaw == null ? lo : max; }
    if (lo < min || hi > max || lo > hi) throw new Error(`Cron ${label} value out of range ${min}–${max}: "${part}"`);
    for (let v = lo; v <= hi; v += step) values.add(v);
  }
  return [...values].sort((a, b) => a - b);
}
export function parseCron(expr) {
  const fields = String(expr || '').trim().split(/\s+/).filter(Boolean);
  let sec = [0]; let year = null; let rest = fields;
  if (fields.length === 6) {
    // Ambiguous: treat as seconds-first if first field looks like seconds and
    // last is not a plausible year, else year-last. Documented in UI.
    if (/^\d{4}$/.test(fields[5]) || fields[5] === '*') { year = fields[5] === '*' ? null : parseCronField(fields[5], 1970, 2199, {}, 'year'); rest = fields.slice(0, 5); }
    else { sec = parseCronField(fields[0], 0, 59, {}, 'seconds'); rest = fields.slice(1); }
  } else if (fields.length === 7) {
    sec = parseCronField(fields[0], 0, 59, {}, 'seconds');
    year = fields[6] === '*' ? null : parseCronField(fields[6], 1970, 2199, {}, 'year');
    rest = fields.slice(1, 6);
  } else if (fields.length !== 5) {
    throw new Error('Cron needs 5 fields: minute hour day-of-month month day-of-week (optional seconds first / year last).');
  }
  const [minF, hourF, domF, monF, dowF] = rest;
  const dowRaw = parseCronField(dowF, 0, 7, CRON_DAYS, 'day-of-week');
  return {
    seconds: sec,
    minutes: parseCronField(minF, 0, 59, {}, 'minute'),
    hours: parseCronField(hourF, 0, 23, {}, 'hour'),
    dom: parseCronField(domF, 1, 31, {}, 'day-of-month'),
    domRestricted: domF !== '*',
    months: parseCronField(monF, 1, 12, CRON_MONTHS, 'month'),
    dow: [...new Set(dowRaw.map((d) => d % 7))].sort((a, b) => a - b),
    dowRestricted: dowF !== '*',
    year,
    fields: rest,
  };
}
export function describeCron(expr) {
  const c = parseCron(expr);
  const list = (arr, names) => arr.map((v) => names?.[v] ?? v).join(', ');
  const monthNames = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const every = (arr, total) => arr.length === total;
  let when;
  if (every(c.minutes, 60) && every(c.hours, 24)) when = 'Every minute';
  else if (c.minutes.length === 1 && every(c.hours, 24)) when = `At minute ${c.minutes[0]} past every hour`;
  else if (c.hours.length === 1 && c.minutes.length === 1) when = `At ${String(c.hours[0]).padStart(2, '0')}:${String(c.minutes[0]).padStart(2, '0')}`;
  else when = `At minute(s) ${list(c.minutes)} of hour(s) ${list(c.hours)}`;
  const parts = [when];
  if (c.domRestricted) parts.push(`on day-of-month ${list(c.dom)}`);
  if (!every(c.months, 12)) parts.push(`in ${list(c.months, monthNames)}`);
  if (c.dowRestricted) parts.push(`on ${list(c.dow, dayNames)}`);
  if (c.domRestricted && c.dowRestricted) parts.push('(day matches if either day-of-month or day-of-week matches — standard cron OR rule)');
  if (c.seconds.length !== 1 || c.seconds[0] !== 0) parts.push(`at second(s) ${list(c.seconds)}`);
  if (c.year) parts.push(`in year(s) ${list(c.year)}`);
  return parts.join(' ');
}
export function nextCronRuns(expr, count = 10, from = new Date()) {
  const c = parseCron(expr);
  const runs = [];
  const start = new Date(from.getTime());
  start.setMilliseconds(0);
  start.setSeconds(start.getSeconds() + 1);
  // Search minute-by-minute up to ~5 years; expand seconds within matching minutes.
  const limit = 5 * 366 * 24 * 60;
  const cursor = new Date(start);
  cursor.setSeconds(0);
  if (cursor < start) cursor.setMinutes(cursor.getMinutes() + 1);
  for (let step = 0; step < limit && runs.length < count; step += 1) {
    const domMatch = c.dom.includes(cursor.getDate());
    const dowMatch = c.dow.includes(cursor.getDay());
    const dayOk = c.domRestricted && c.dowRestricted ? (domMatch || dowMatch) : (domMatch && dowMatch);
    if (c.months.includes(cursor.getMonth() + 1) && dayOk
      && c.hours.includes(cursor.getHours()) && c.minutes.includes(cursor.getMinutes())
      && (!c.year || c.year.includes(cursor.getFullYear()))) {
      for (const s of c.seconds) {
        const run = new Date(cursor); run.setSeconds(s);
        if (run >= start && runs.length < count) runs.push(run);
      }
    }
    // Fast-forward: if month/hour can't match, jump coarsely.
    if (!c.months.includes(cursor.getMonth() + 1)) {
      cursor.setDate(1); cursor.setHours(0, 0, 0, 0);
      cursor.setMonth(cursor.getMonth() + 1);
    } else if (!c.hours.includes(cursor.getHours())) {
      cursor.setMinutes(0); cursor.setHours(cursor.getHours() + 1);
    } else cursor.setMinutes(cursor.getMinutes() + 1);
  }
  if (!runs.length) throw new Error('No run found in the next 5 years — check the expression (e.g. Feb 30 never happens).');
  return runs;
}
export const CRON_PRESETS = [
  ['Every minute', '* * * * *'], ['Every 15 minutes', '*/15 * * * *'],
  ['Hourly', '0 * * * *'], ['Daily midnight', '0 0 * * *'],
  ['Weekdays 09:00', '0 9 * * 1-5'], ['Weekly Mon 09:00', '0 9 * * 1'],
  ['Monthly 1st 00:00', '0 0 1 * *'], ['Yearly Jan 1', '0 0 1 1 *'],
];

/* ================= 51. URL parser / builder ================= */

export function parseUrl(input) {
  let src = String(input || '').trim();
  if (!src) throw new Error('Enter a URL.');
  if (!/^[a-z][a-z0-9+.-]*:/i.test(src)) src = `https://${src}`;
  let u;
  try { u = new URL(src); } catch { throw new Error('That is not a valid URL.'); }
  const params = [...u.searchParams.entries()].map(([key, value]) => ({ key, value }));
  return {
    href: u.href, protocol: u.protocol.replace(':', ''), host: u.host, hostname: u.hostname,
    port: u.port || '(default)', pathname: u.pathname, search: u.search, hash: u.hash,
    origin: u.origin, username: u.username || '', params,
  };
}
export function buildUrl(base, paramsText) {
  const parsed = parseUrl(base);
  const u = new URL(parsed.href);
  u.search = '';
  for (const line of String(paramsText || '').split('\n')) {
    const t = line.trim();
    if (!t) continue;
    const eq = t.indexOf('=');
    const key = eq < 0 ? t : t.slice(0, eq).trim();
    const value = eq < 0 ? '' : t.slice(eq + 1).trim();
    if (key) u.searchParams.append(key, value);
  }
  return u.href;
}

/* ================= 52. HTML entities ================= */

export const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', copy: '©', reg: '®', trade: '™',
  hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
  pound: '£', euro: '€', yen: '¥', cent: '¢', deg: '°', plusmn: '±', times: '×', divide: '÷',
  frac12: '½', frac14: '¼', frac34: '¾', sup2: '²', sup3: '³', micro: 'µ', para: '¶', sect: '§',
  middot: '·', bull: '•', dagger: '†', permil: '‰', prime: '′', Prime: '″', larr: '←', uarr: '↑',
  rarr: '→', darr: '↓', harr: '↔', hearts: '♥', spades: '♠', clubs: '♣', diams: '♦',
  alpha: 'α', beta: 'β', gamma: 'γ', pi: 'π', omega: 'Ω', infin: '∞', ne: '≠', le: '≤', ge: '≥',
  check: '✓', cross: '✗', star: '★', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ntilde: 'ñ', ouml: 'ö', uuml: 'ü',
};
const ENTITY_BY_CHAR = Object.fromEntries(Object.entries(NAMED_ENTITIES).map(([k, v]) => [v, k]));
export function encodeEntities(text, { nonAscii = false, format = 'named' } = {}) {
  return [...String(text ?? '')].map((ch) => {
    const code = ch.codePointAt(0);
    const must = '&<>"\''.includes(ch) || (nonAscii && code > 127) || (format === 'named' && ENTITY_BY_CHAR[ch]);
    if (!must) return ch;
    if (format === 'named' && ENTITY_BY_CHAR[ch]) return `&${ENTITY_BY_CHAR[ch]};`;
    if (format === 'hex') return `&#x${code.toString(16).toUpperCase()};`;
    return `&#${code};`;
  }).join('');
}
export function decodeEntities(text) {
  return String(text ?? '').replace(/&(#x[0-9a-fA-F]+|#\d+|[A-Za-z][A-Za-z0-9]+);/g, (m, body) => {
    if (body.startsWith('#x')) {
      const cp = parseInt(body.slice(2), 16);
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    if (body.startsWith('#')) {
      const cp = Number(body.slice(1));
      return cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    return NAMED_ENTITIES[body] ?? m;
  });
}

/* ================= 53. CSS units ================= */

export function convertCssUnit(value, from, { root = 16, context = 16, vw = 1440, vh = 900 } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error('Enter a numeric value.');
  const toPx = {
    px: (v) => v, rem: (v) => v * root, em: (v) => v * context,
    vw: (v) => (v / 100) * vw, vh: (v) => (v / 100) * vh,
    '%': (v) => (v / 100) * context, pt: (v) => v * (96 / 72), pc: (v) => v * 16,
    in: (v) => v * 96, cm: (v) => v * (96 / 2.54), mm: (v) => v * (96 / 25.4),
  };
  if (!toPx[from]) throw new Error(`Unknown unit ${from}`);
  const px = toPx[from](n);
  const fromPx = {
    px: px, rem: px / root, em: px / context, vw: (px / vw) * 100, vh: (px / vh) * 100,
    '%': (px / context) * 100, pt: px * (72 / 96), pc: px / 16, in: px / 96,
    cm: px * (2.54 / 96), mm: px * (25.4 / 96),
  };
  return Object.fromEntries(Object.entries(fromPx).map(([k, v]) => [k, Math.round(v * 10000) / 10000]));
}

/* ================= 54. Chmod ================= */

export function chmodCalc({ owner = 7, group = 5, other = 5, special = 0 } = {}) {
  const check = (v, label) => {
    if (!Number.isInteger(v) || v < 0 || v > 7) throw new Error(`${label} must be 0–7.`);
    return v;
  };
  check(owner, 'Owner'); check(group, 'Group'); check(other, 'Other'); check(special, 'Special bits');
  const symbolicFor = (v, specialBit, specialChar) => {
    const r = v & 4 ? 'r' : '-';
    const w = v & 2 ? 'w' : '-';
    let x = v & 1 ? 'x' : '-';
    if (specialBit) x = v & 1 ? specialChar : specialChar.toUpperCase();
    return r + w + x;
  };
  const symbolic = symbolicFor(owner, special & 4, 's') + symbolicFor(group, special & 2, 's')
    + symbolicFor(other, special & 1, 't');
  const numeric = `${special || ''}${owner}${group}${other}`;
  return {
    numeric, symbolic, lsStyle: `-${symbolic}`,
    command: `chmod ${numeric} file`,
    meaning: [
      `Owner: ${symbolic.slice(0, 3)}`, `Group: ${symbolic.slice(3, 6)}`, `Others: ${symbolic.slice(6, 9)}`,
      ...(special & 4 ? ['setuid — runs as file owner'] : []),
      ...(special & 2 ? ['setgid — runs as file group / inherits directory group'] : []),
      ...(special & 1 ? ['sticky bit — only owner can delete (e.g. /tmp)'] : []),
    ],
  };
}
export function parseChmod(input) {
  const s = String(input || '').trim();
  if (/^[0-7]{3,4}$/.test(s)) {
    const digits = s.padStart(4, '0').split('').map(Number);
    return chmodCalc({ special: digits[0], owner: digits[1], group: digits[2], other: digits[3] });
  }
  const sym = s.replace(/^[-dl]/, '');
  if (/^[rwxstST-]{9}$/.test(sym)) {
    const trio = (t) => (t[0] === 'r' ? 4 : 0) + (t[1] === 'w' ? 2 : 0) + ('xst'.includes(t[2]) ? 1 : 0);
    const special = ('sS'.includes(sym[2]) ? 4 : 0) + ('sS'.includes(sym[5]) ? 2 : 0) + ('tT'.includes(sym[8]) ? 1 : 0);
    return chmodCalc({ owner: trio(sym.slice(0, 3)), group: trio(sym.slice(3, 6)), other: trio(sym.slice(6, 9)), special });
  }
  throw new Error('Enter numeric (755, 4755) or symbolic (-rwxr-xr-x).');
}

/* ================= 55. HTTP status & MIME ================= */

export const HTTP_STATUS = [
  [100, 'Continue'], [101, 'Switching Protocols'], [102, 'Processing'], [103, 'Early Hints'],
  [200, 'OK'], [201, 'Created'], [202, 'Accepted'], [203, 'Non-Authoritative Information'],
  [204, 'No Content'], [205, 'Reset Content'], [206, 'Partial Content'], [207, 'Multi-Status'],
  [208, 'Already Reported'], [226, 'IM Used'],
  [300, 'Multiple Choices'], [301, 'Moved Permanently'], [302, 'Found'], [315, 'See Other'],
  [304, 'Not Modified'], [305, 'Use Proxy'], [307, 'Temporary Redirect'], [308, 'Permanent Redirect'],
  [400, 'Bad Request'], [401, 'Unauthorized'], [402, 'Payment Required'], [403, 'Forbidden'],
  [404, 'Not Found'], [405, 'Method Not Allowed'], [406, 'Not Acceptable'],
  [407, 'Proxy Authentication Required'], [408, 'Request Timeout'], [409, 'Conflict'],
  [410, 'Gone'], [411, 'Length Required'], [412, 'Precondition Failed'], [413, 'Content Too Large'],
  [414, 'URI Too Long'], [415, 'Unsupported Media Type'], [416, 'Range Not Satisfiable'],
  [417, 'Expectation Failed'], [418, "I'm a teapot"], [421, 'Misdirected Request'],
  [422, 'Unprocessable Content'], [423, 'Locked'], [424, 'Failed Dependency'], [425, 'Too Early'],
  [426, 'Upgrade Required'], [428, 'Precondition Required'], [429, 'Too Many Requests'],
  [431, 'Request Header Fields Too Large'], [451, 'Unavailable For Legal Reasons'],
  [500, 'Internal Server Error'], [501, 'Not Implemented'], [502, 'Bad Gateway'],
  [515, 'Service Unavailable'], [504, 'Gateway Timeout'], [505, 'HTTP Version Not Supported'],
  [506, 'Variant Also Negotiates'], [507, 'Insufficient Storage'], [508, 'Loop Detected'],
  [510, 'Not Extended'], [511, 'Network Authentication Required'],
].map(([code, name]) => ({
  code, name,
  category: code < 200 ? 'Informational' : code < 300 ? 'Success' : code < 400 ? 'Redirection'
    : code < 500 ? 'Client error' : 'Server error',
}));
export const MIME_TYPES = {
  html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  json: 'application/json', xml: 'application/xml', txt: 'text/plain', md: 'text/markdown',
  csv: 'text/csv', pdf: 'application/pdf', zip: 'application/zip', gz: 'application/gzip',
  tar: 'application/x-tar', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  svg: 'image/svg+xml', ico: 'image/x-icon', avif: 'image/avif', bmp: 'image/bmp', tiff: 'image/tiff',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', flac: 'audio/flac', aac: 'audio/aac',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska', avi: 'video/x-msvideo',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  wasm: 'application/wasm', bin: 'application/octet-stream', exe: 'application/octet-stream',
  ics: 'text/calendar', vcf: 'text/vcard', yaml: 'application/yaml', yml: 'application/yaml', toml: 'application/toml',
  sh: 'application/x-sh', php: 'application/x-httpd-php', py: 'text/x-python', rs: 'text/rust', go: 'text/x-go',
};
export function lookupHttp(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return HTTP_STATUS;
  return HTTP_STATUS.filter((s) => String(s.code).includes(q) || s.name.toLowerCase().includes(q)
    || s.category.toLowerCase().includes(q));
}
export function lookupMime(query) {
  const q = String(query || '').trim().toLowerCase().replace(/^\./, '');
  const entries = Object.entries(MIME_TYPES).map(([ext, mime]) => ({ ext, mime }));
  if (!q) return entries;
  return entries.filter((e) => e.ext.includes(q) || e.mime.includes(q));
}

/* ================= 56. User-Agent inspector ================= */

export function parseUserAgent(ua) {
  const s = String(ua || '');
  const pick = (re) => s.match(re)?.[1] || null;
  let browser = 'Unknown'; let version = '';
  const browsers = [
    [/Edg(?:A|iOS)?\/([\d.]+)/, 'Microsoft Edge'], [/OPR\/([\d.]+)/, 'Opera'],
    [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'], [/Firefox\/([\d.]+)/, 'Firefox'],
    [/CriOS\/([\d.]+)/, 'Chrome (iOS)'], [/FxiOS\/([\d.]+)/, 'Firefox (iOS)'],
    [/Chrome\/([\d.]+)/, 'Chrome'], [/Chromium\/([\d.]+)/, 'Chromium'],
    [/Version\/([\d.]+).*Safari/, 'Safari'], [/Safari\/([\d.]+)/, 'Safari'],
  ];
  for (const [re, name] of browsers) { const v = pick(re); if (v) { browser = name; version = v; break; } }
  let os = 'Unknown';
  if (/Windows NT 10/.test(s)) os = 'Windows 10/11';
  else if (/Windows NT/.test(s)) os = 'Windows';
  else if (/Android ([\d.]+)/.test(s)) os = `Android ${pick(/Android ([\d.]+)/)}`;
  else if (/iPhone|iPad|iPod/.test(s)) os = `iOS ${pick(/OS ([\d_]+)/)?.replace(/_/g, '.') || ''}`.trim();
  else if (/Mac OS X ([\d_]+)/.test(s)) os = `macOS ${pick(/Mac OS X ([\d_]+)/).replace(/_/g, '.')}`;
  else if (/CrOS/.test(s)) os = 'ChromeOS';
  else if (/Linux/.test(s)) os = 'Linux';
  const device = /iPad|Tablet/.test(s) ? 'Tablet'
    : /Mobi|iPhone|Android.*Mobile/.test(s) ? 'Mobile'
      : /Android/.test(s) ? 'Tablet / Android device' : 'Desktop';
  const engine = /AppleWebKit/.test(s) ? 'WebKit/Blink' : /Gecko\//.test(s) ? 'Gecko' : 'Unknown';
  return { browser, version, os, device, engine, mobile: device === 'Mobile' };
}
export function browserCapabilities(win = globalThis) {
  const nav = win.navigator || {};
  const out = {};
  try { out.viewport = `${win.innerWidth}×${win.innerHeight}`; } catch { out.viewport = 'n/a'; }
  out.devicePixelRatio = win.devicePixelRatio ?? 'n/a';
  out.hardwareConcurrency = nav.hardwareConcurrency ?? 'n/a';
  out.deviceMemoryGB = nav.deviceMemory ?? 'n/a';
  out.touchPoints = nav.maxTouchPoints ?? 0;
  out.language = nav.language || 'n/a';
  out.languages = (nav.languages || []).join(', ') || 'n/a';
  out.timezone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'n/a'; } })();
  out.online = nav.onLine ?? 'n/a';
  out.cookiesEnabled = nav.cookieEnabled ?? 'n/a';
  out.colorGamut = (() => {
    try {
      if (win.matchMedia?.('(color-gamut: rec2020)').matches) return 'rec2020';
      if (win.matchMedia?.('(color-gamut: p3)').matches) return 'Display P3';
      return 'sRGB';
    } catch { return 'n/a'; }
  })();
  out.darkMode = (() => { try { return win.matchMedia?.('(prefers-color-scheme: dark)').matches; } catch { return 'n/a'; } })();
  out.reducedMotion = (() => { try { return win.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return 'n/a'; } })();
  out.webgl = (() => {
    try {
      const canvas = win.document?.createElement('canvas');
      const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
      if (!gl) return 'not available';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      return String(renderer || 'available');
    } catch { return 'not available'; }
  })();
  out.apis = {
    WebCrypto: Boolean(win.crypto?.subtle), WebAssembly: typeof win.WebAssembly === 'object',
    ServiceWorker: 'serviceWorker' in nav, WebRTC: Boolean(win.RTCPeerConnection),
    Geolocation: 'geolocation' in nav, MediaDevices: Boolean(nav.mediaDevices?.getUserMedia),
    Clipboard: Boolean(nav.clipboard), LocalStorage: (() => { try { return Boolean(win.localStorage); } catch { return false; } })(),
    IndexedDB: Boolean(win.indexedDB), WebCodecs: Boolean(win.VideoEncoder || win.VideoDecoder),
  };
  return out;
}

/* ================= 57. Minifier ================= */

function minifyJsCss(src, kind) {
  // String/comment-aware scanner. Preserves strings, template literals and
  // (for JS) regex literals as far as feasible; never evaluates code.
  let out = ''; let i = 0; let lastSignificant = '';
  const isRegexStart = () => !lastSignificant || '(,=:[!&|?{};+-*%<>^~'.includes(lastSignificant)
    || /\b(return|typeof|case|delete|void|in|of|new|yield|await)$/.test(out.trimEnd().split(/\s+/).pop() || '');
  while (i < src.length) {
    const ch = src[i]; const next = src[i + 1] || '';
    if (ch === '/' && next === '*') {
      const end = src.indexOf('*/', i + 2);
      i = end < 0 ? src.length : end + 2;
      if (out && !/\s$/.test(out)) out += ' ';
      continue;
    }
    if (kind === 'js' && ch === '/' && next === '/') {
      const end = src.indexOf('\n', i);
      i = end < 0 ? src.length : end;
      continue;
    }
    if (ch === '"' || ch === "'" || (kind === 'js' && ch === '`')) {
      let j = i + 1;
      while (j < src.length) {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === ch) { j += 1; break; }
        if (ch !== '`' && src[j] === '\n') break;
        j += 1;
      }
      out += src.slice(i, j);
      lastSignificant = ch;
      i = j; continue;
    }
    if (kind === 'js' && ch === '/' && isRegexStart()) {
      let j = i + 1; let inClass = false;
      while (j < src.length) {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === '[') inClass = true;
        else if (src[j] === ']') inClass = false;
        else if (src[j] === '/' && !inClass) { j += 1; break; }
        else if (src[j] === '\n') break;
        j += 1;
      }
      while (j < src.length && /[a-z]/i.test(src[j])) j += 1;
      out += src.slice(i, j);
      lastSignificant = '/';
      i = j; continue;
    }
    if (/\s/.test(ch)) {
      let j = i;
      while (j < src.length && /\s/.test(src[j])) j += 1;
      const prev = out[out.length - 1] || '';
      const nxt = src[j] || '';
      const needSpace = prev && nxt && /[\w$]/.test(prev) && /[\w$]/.test(nxt)
        || (kind === 'css' && prev && nxt && !'{}:;,>~+()'.includes(prev) && !'{}:;,>~+)'.includes(nxt))
        || (prev === '+' && nxt === '+') || (prev === '-' && nxt === '-')
        || (prev === '/' && (nxt === '/' || nxt === '*'));
      if (needSpace) out += ' ';
      i = j; continue;
    }
    out += ch;
    lastSignificant = ch;
    i += 1;
  }
  let result = out.trim();
  if (kind === 'css') result = result.replace(/;}/g, '}').replace(/\s*([{}:;,>~+])\s*/g, '$1');
  return result;
}
export function minifyCode(src, kind) {
  const input = String(src ?? '');
  if (!input.trim()) throw new Error('Paste code to minify.');
  let output;
  if (kind === 'html') {
    output = input
      .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
      .replace(/>\s+</g, '><')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+>/g, '>')
      .trim();
  } else if (kind === 'css' || kind === 'js') output = minifyJsCss(input, kind);
  else throw new Error(`Unknown kind ${kind}`);
  const before = new TextEncoder().encode(input).length;
  const after = new TextEncoder().encode(output).length;
  return { output, before, after, savedPercent: before ? Math.round((1 - after / before) * 1000) / 10 : 0 };
}

/* ================= 58. Meta / OG tags ================= */

export function buildMetaTags({ title = '', description = '', url = '', image = '', type = 'website',
  siteName = '', twitterCard = 'summary_large_image', twitterHandle = '', themeColor = '', keywords = '', author = '' } = {}) {
  const a = (v) => esc(v);
  const lines = [];
  if (title) lines.push(`<title>${a(title)}</title>`);
  if (description) lines.push(`<meta name="description" content="${a(description)}">`);
  if (keywords) lines.push(`<meta name="keywords" content="${a(keywords)}">`);
  if (author) lines.push(`<meta name="author" content="${a(author)}">`);
  if (themeColor) lines.push(`<meta name="theme-color" content="${a(themeColor)}">`);
  if (url) lines.push(`<link rel="canonical" href="${a(url)}">`);
  lines.push(`<meta property="og:type" content="${a(type)}">`);
  if (title) lines.push(`<meta property="og:title" content="${a(title)}">`);
  if (description) lines.push(`<meta property="og:description" content="${a(description)}">`);
  if (url) lines.push(`<meta property="og:url" content="${a(url)}">`);
  if (siteName) lines.push(`<meta property="og:site_name" content="${a(siteName)}">`);
  if (image) lines.push(`<meta property="og:image" content="${a(image)}">`);
  lines.push(`<meta name="twitter:card" content="${a(twitterCard)}">`);
  if (twitterHandle) lines.push(`<meta name="twitter:site" content="${a(twitterHandle.startsWith('@') ? twitterHandle : `@${twitterHandle}`)}">`);
  if (title) lines.push(`<meta name="twitter:title" content="${a(title)}">`);
  if (description) lines.push(`<meta name="twitter:description" content="${a(description)}">`);
  if (image) lines.push(`<meta name="twitter:image" content="${a(image)}">`);
  return lines.join('\n');
}

/* ================= 59. .gitignore & robots.txt ================= */

export const GITIGNORE_TEMPLATES = {
  Node: ['node_modules/', 'npm-debug.log*', 'yarn-error.log*', '.env', '.env.*', '!.env.example', 'dist/', 'coverage/'],
  Python: ['__pycache__/', '*.py[cod]', '.venv/', 'venv/', '.env', 'dist/', 'build/', '*.egg-info/', '.pytest_cache/'],
  Windows: ['Thumbs.db', 'ehthumbs.db', 'Desktop.ini', '$RECYCLE.BIN/', '*.lnk'],
  macOS: ['.DS_Store', '.AppleDouble', '.LSOverride', '._*', '.Spotlight-V100', '.Trashes'],
  React: ['node_modules/', 'build/', 'dist/', '.env.local', '.env.*.local', 'coverage/'],
  Cloudflare: ['.wrangler/', '.dev.vars', '.dev.vars.*', '!.dev.vars.example'],
  'VS Code': ['.vscode/*', '!.vscode/extensions.json', '*.code-workspace'],
  JetBrains: ['.idea/', '*.iml', 'out/'],
  Rust: ['target/', 'Cargo.lock'],
  Go: ['bin/', '*.exe', '*.test', '*.out', 'vendor/'],
  Java: ['*.class', 'target/', '.gradle/', 'build/', '*.jar', '*.war'],
  Logs: ['*.log', 'logs/', 'npm-debug.log*'],
};
export function buildGitignore(stacks, extra = '') {
  const lines = [];
  const seen = new Set();
  for (const stack of stacks) {
    const entries = GITIGNORE_TEMPLATES[stack];
    if (!entries) continue;
    lines.push(`# ${stack}`);
    for (const e of entries) if (!seen.has(e)) { seen.add(e); lines.push(e); }
    lines.push('');
  }
  const extraLines = String(extra || '').split('\n').map((s) => s.trim()).filter(Boolean);
  if (extraLines.length) {
    lines.push('# Custom');
    for (const e of extraLines) if (!seen.has(e)) lines.push(e);
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}
export function buildRobots({ agent = '*', disallow = '', allow = '', sitemap = '', crawlDelay = '' } = {}) {
  const lines = [`User-agent: ${agent || '*'}`];
  for (const p of String(disallow || '').split('\n').map((s) => s.trim()).filter(Boolean)) lines.push(`Disallow: ${p}`);
  for (const p of String(allow || '').split('\n').map((s) => s.trim()).filter(Boolean)) lines.push(`Allow: ${p}`);
  if (crawlDelay !== '' && Number.isFinite(Number(crawlDelay))) lines.push(`Crawl-delay: ${Number(crawlDelay)}`);
  if (sitemap) lines.push('', `Sitemap: ${sitemap}`);
  return lines.join('\n') + '\n';
}

/* ================= 60. QR & barcodes ================= */

export function qrPayload(type, fields = {}) {
  const f = (k) => String(fields[k] ?? '').trim();
  switch (type) {
    case 'url': case 'text': return f('text');
    case 'wifi': {
      const escWifi = (s) => s.replace(/([\\;,:"])/g, '\\$1');
      if (!f('ssid')) throw new Error('Wi-Fi SSID is required.');
      const auth = f('auth') || 'WPA';
      return `WIFI:T:${auth};S:${escWifi(f('ssid'))};${auth === 'nopass' ? '' : `P:${escWifi(f('password'))};`}${fields.hidden ? 'H:true;' : ''};`;
    }
    case 'email': return `mailto:${f('email')}${f('subject') || f('body') ? `?subject=${encodeURIComponent(f('subject'))}&body=${encodeURIComponent(f('body'))}` : ''}`;
    case 'sms': return `SMSTO:${f('phone')}:${f('message')}`;
    case 'tel': return `tel:${f('phone')}`;
    case 'geo': {
      const lat = Number(fields.lat); const lon = Number(fields.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
        throw new Error('Latitude must be −90…90 and longitude −180…180.');
      }
      return `geo:${lat},${lon}${f('label') ? `?q=${encodeURIComponent(f('label'))}` : ''}`;
    }
    default: throw new Error(`Unknown QR type ${type}`);
  }
}
const CODE128_PATTERNS = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232'.split(' ');
export function encodeCode128(text) {
  const src = String(text ?? '');
  if (!src) throw new Error('Enter text for the barcode.');
  if (src.length > 80) throw new Error('Code 128 input over the 80 character limit.');
  // Code set B for printable ASCII, switching to C for long digit runs.
  const values = [];
  let i = 0; let set = null;
  const digitRun = (at) => { let n = 0; while (at + n < src.length && /\d/.test(src[at + n])) n += 1; return n; };
  if (digitRun(0) >= 4 && digitRun(0) % 2 === 0) { values.push(105); set = 'C'; }
  else { values.push(104); set = 'B'; }
  while (i < src.length) {
    if (set === 'B') {
      const run = digitRun(i);
      if (run >= 4 && run % 2 === 0) { values.push(99); set = 'C'; continue; }
      const code = src.charCodeAt(i);
      if (code < 32 || code > 127) throw new Error(`Character "${src[i]}" is not in Code 128 set B (printable ASCII).`);
      values.push(code - 32); i += 1;
    } else {
      if (digitRun(i) >= 2) { values.push(Number(src.slice(i, i + 2))); i += 2; }
      else { values.push(100); set = 'B'; }
    }
  }
  let checksum = values[0];
  values.slice(1).forEach((v, idx) => { checksum += v * (idx + 1); });
  checksum %= 103;
  const all = [...values, checksum, 106];
  let bits = '';
  for (const v of all) {
    const pattern = v === 106 ? '2331112' : CODE128_PATTERNS[v];
    [...pattern].forEach((w, idx) => { bits += (idx % 2 === 0 ? '1' : '0').repeat(Number(w)); });
  }
  return { values: all, checksum, bits, text: src };
}
const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const EAN_R = EAN_L.map((c) => [...c].map((b) => (b === '1' ? '0' : '1')).join(''));
const EAN_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
export function eanCheckDigit(digits) {
  const s = String(digits);
  let sum = 0;
  [...s].reverse().forEach((d, i) => { sum += Number(d) * (i % 2 === 0 ? 3 : 1); });
  return (10 - (sum % 10)) % 10;
}
export function encodeEan(text, kind = 'ean13') {
  let digits = String(text ?? '').replace(/[\s-]/g, '');
  const lengths = { ean13: 13, ean8: 8, upca: 12 };
  const len = lengths[kind];
  if (!len) throw new Error(`Unknown barcode kind ${kind}`);
  if (!/^\d+$/.test(digits)) throw new Error(`${kind.toUpperCase()} needs digits only.`);
  if (digits.length === len - 1) digits += eanCheckDigit(digits);
  if (digits.length !== len) throw new Error(`${kind.toUpperCase()} needs ${len - 1} digits (check digit added) or ${len} with check digit.`);
  const expected = eanCheckDigit(digits.slice(0, -1));
  if (expected !== Number(digits[digits.length - 1])) {
    throw new Error(`Check digit is wrong: expected ${expected}, got ${digits[digits.length - 1]}.`);
  }
  let bits = '101';
  if (kind === 'ean13') {
    const parity = EAN_PARITY[Number(digits[0])];
    for (let i = 1; i <= 6; i += 1) bits += parity[i - 1] === 'L' ? EAN_L[Number(digits[i])] : EAN_G[Number(digits[i])];
    bits += '01010';
    for (let i = 7; i <= 12; i += 1) bits += EAN_R[Number(digits[i])];
  } else if (kind === 'upca') {
    for (let i = 0; i < 6; i += 1) bits += EAN_L[Number(digits[i])];
    bits += '01010';
    for (let i = 6; i < 12; i += 1) bits += EAN_R[Number(digits[i])];
  } else {
    for (let i = 0; i < 4; i += 1) bits += EAN_L[Number(digits[i])];
    bits += '01010';
    for (let i = 4; i < 8; i += 1) bits += EAN_R[Number(digits[i])];
  }
  bits += '101';
  return { digits, checkDigit: expected, bits };
}
export function barcodeSvg(bits, { scale = 2, height = 80, dark = '#000000', light = '#ffffff', label = '' } = {}) {
  const quiet = 10;
  const width = (bits.length + quiet * 2) * scale;
  const totalHeight = height + (label ? 22 : 0);
  let rects = '';
  let run = 0;
  for (let i = 0; i <= bits.length; i += 1) {
    if (bits[i] === '1') run += 1;
    else if (run) {
      rects += `<rect x="${(quiet + i - run) * scale}" y="0" width="${run * scale}" height="${height}" fill="${esc(dark)}"/>`;
      run = 0;
    }
  }
  const text = label ? `<text x="${width / 2}" y="${height + 16}" font-family="monospace" font-size="14" text-anchor="middle" fill="${esc(dark)}">${esc(label)}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}"><rect width="${width}" height="${totalHeight}" fill="${esc(light)}"/>${rects}${text}</svg>`;
}
export { encodeQr, qrToSvg };

/* ================= 61. Git command builder ================= */

const shellQuote = (s) => (/^[A-Za-z0-9._\-/]+$/.test(s) ? s : `'${String(s).replace(/'/g, `'\\''`)}'`);
export function gitCommand(workflow, opts = {}) {
  const branch = shellQuote(opts.branch || 'feature/my-branch');
  const commit = shellQuote(opts.commit || 'HEAD');
  const remote = shellQuote(opts.remote || 'origin');
  const file = shellQuote(opts.file || 'path/to/file');
  const message = String(opts.message || 'Describe the change').replace(/"/g, '\\"');
  const workflows = {
    'undo-last-commit-keep': ['git reset --soft HEAD~1', 'Undo last commit, keep changes staged.'],
    'undo-last-commit-unstage': ['git reset HEAD~1', 'Undo last commit, keep changes unstaged.'],
    'undo-last-commit-discard': ['git reset --hard HEAD~1', 'Undo last commit AND discard its changes. Destructive.'],
    'amend-commit': ['git add -A && git commit --amend', 'Add staged changes to the last commit (rewrites it).'],
    'squash-last-n': [`git reset --soft HEAD~${clamp(Number(opts.count) || 3, 2, 50)} && git commit -m "${message}"`, 'Squash the last N commits into one new commit.'],
    'interactive-rebase': [`git rebase -i ${commit}`, 'Interactive rebase onto a commit/branch: squash, reword, reorder.'],
    'rebase-onto': [`git fetch ${remote} && git rebase ${remote}/${branch.replace(/^'|'$/g, '')}`, 'Replay your branch on top of the latest remote branch.'],
    'cherry-pick': [`git cherry-pick ${commit}`, 'Copy one commit onto the current branch.'],
    'stash': ['git stash push -m "work in progress"', 'Shelve uncommitted changes.'],
    'stash-pop': ['git stash pop', 'Restore the most recent stash and drop it.'],
    'stash-list': ['git stash list', 'List stashes.'],
    'new-branch': [`git switch -c ${branch}`, 'Create and switch to a new branch.'],
    'delete-branch': [`git branch -d ${branch}`, 'Delete a merged local branch (-D forces).'],
    'delete-remote-branch': [`git push ${remote} --delete ${branch}`, 'Delete a remote branch.'],
    'cleanup-merged': [`git branch --merged | grep -vE '^\\*|main|master' | xargs -r git branch -d`, 'Delete local branches already merged into HEAD.'],
    'restore-file': [`git restore ${file}`, 'Discard uncommitted changes to one file.'],
    'unstage-file': [`git restore --staged ${file}`, 'Unstage one file, keep its changes.'],
    'revert-commit': [`git revert ${commit}`, 'Create a new commit that undoes a commit (safe for shared history).'],
    'force-push-safe': [`git push --force-with-lease ${remote} ${branch}`, 'Force-push safely: fails if someone else pushed meanwhile.'],
    'see-changes': ['git diff', 'Show unstaged changes. git diff --staged shows staged.'],
    'log-graph': ['git log --oneline --graph --decorate -20', 'Compact branch graph of the last 20 commits.'],
    'who-changed': [`git blame ${file}`, 'Show who last changed each line of a file.'],
    'find-commit': [`git log -S ${shellQuote(opts.search || 'searchText')} --oneline`, 'Find commits that added/removed a string (pickaxe).'],
  };
  const found = workflows[workflow];
  if (!found) throw new Error(`Unknown workflow ${workflow}`);
  return { command: found[0], explanation: found[1] };
}
export const GIT_CHEATSHEET = [
  ['git status', 'Working tree status'], ['git add <file>', 'Stage a file'], ['git add -A', 'Stage everything'],
  ['git commit -m "msg"', 'Commit staged changes'], ['git push', 'Push current branch'],
  ['git pull --rebase', 'Fetch + replay local commits'], ['git fetch --prune', 'Fetch and prune dead remote branches'],
  ['git switch <branch>', 'Switch branch'], ['git switch -c <branch>', 'Create + switch branch'],
  ['git merge <branch>', 'Merge branch into current'], ['git rebase <branch>', 'Replay commits onto branch'],
  ['git stash / git stash pop', 'Shelve / restore changes'], ['git cherry-pick <sha>', 'Copy a commit here'],
  ['git revert <sha>', 'Undo a commit safely'], ['git reset --soft HEAD~1', 'Undo commit, keep staged'],
  ['git restore <file>', 'Discard file changes'], ['git restore --staged <file>', 'Unstage file'],
  ['git diff / git diff --staged', 'Unstaged / staged diff'], ['git log --oneline -20', 'Recent commits'],
  ['git blame <file>', 'Line-by-line authorship'], ['git bisect start', 'Binary-search a bug'],
  ['git tag v1.0.0', 'Tag current commit'], ['git remote -v', 'List remotes'],
  ['git clean -fd', 'Delete untracked files/dirs (destructive)'],
];
export function searchGitCheatsheet(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return GIT_CHEATSHEET;
  return GIT_CHEATSHEET.filter(([cmd, desc]) => cmd.toLowerCase().includes(q) || desc.toLowerCase().includes(q));
}

/* ================= 62. ASCII / bases ================= */

export function textToCodes(text) {
  const bytes = new TextEncoder().encode(String(text ?? ''));
  return {
    bytes: [...bytes],
    decimal: [...bytes].join(' '),
    hex: [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(' '),
    binary: [...bytes].map((b) => b.toString(2).padStart(8, '0')).join(' '),
    octal: [...bytes].map((b) => b.toString(8).padStart(3, '0')).join(' '),
    codePoints: [...String(text ?? '')].map((ch) => `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`).join(' '),
  };
}
export function codesToText(input, base) {
  const tokens = String(input || '').trim().split(/[\s,]+/).filter(Boolean);
  if (!tokens.length) return '';
  const radix = { decimal: 10, hex: 16, binary: 2, octal: 8 }[base];
  if (!radix) throw new Error(`Unknown base ${base}`);
  const bytes = tokens.map((t) => {
    const clean = t.replace(/^0x/i, '');
    if (!/^[0-9a-fA-F]+$/.test(clean)) throw new Error(`Bad ${base} value "${t}".`);
    const v = parseInt(clean, radix);
    if (v > 255) throw new Error(`Value "${t}" is over 255 — bytes only in this mode.`);
    return v;
  });
  return new TextDecoder().decode(new Uint8Array(bytes));
}
export function convertNumberBases(input, fromBase = 10) {
  let src = String(input || '').trim();
  if (!src) throw new Error('Enter a number.');
  const neg = src.startsWith('-');
  if (neg || src.startsWith('+')) src = src.slice(1);
  src = src.replace(/^0[xbo]/i, '');
  const valid = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9a-fA-F]+$/ }[fromBase];
  if (!valid || !valid.test(src)) throw new Error(`"${input}" is not a valid base-${fromBase} integer.`);
  const prefix = { 2: '0b', 8: '0o', 10: '', 16: '0x' }[fromBase];
  const abs = BigInt(prefix + src);
  const value = neg ? -abs : abs;
  const fmt = (str) => (neg && abs !== 0n ? `-${str}` : str);
  return {
    decimal: value.toString(10), hex: fmt(abs.toString(16).toUpperCase()),
    binary: fmt(abs.toString(2)), octal: fmt(abs.toString(8)),
  };
}

/* ================= 63. Big-O reference ================= */

export const BIG_O = [
  // [name, best, average, worst, space, note]
  ['Array access', 'O(1)', 'O(1)', 'O(1)', 'O(n)', 'Indexing'],
  ['Array search (linear)', 'O(1)', 'O(n)', 'O(n)', 'O(1)', 'Unsorted'],
  ['Array insert/delete (middle)', 'O(n)', 'O(n)', 'O(n)', 'O(1)', 'Shifting elements'],
  ['Array push/pop (end)', 'O(1)', 'O(1) amortised', 'O(n)', 'O(1)', 'Resize occasionally'],
  ['Linked list access/search', 'O(1)', 'O(n)', 'O(n)', 'O(n)', 'No random access'],
  ['Linked list insert/delete (known node)', 'O(1)', 'O(1)', 'O(1)', 'O(1)', 'Pointer rewiring'],
  ['Stack push/pop', 'O(1)', 'O(1)', 'O(1)', 'O(n)', 'LIFO'],
  ['Queue enqueue/dequeue', 'O(1)', 'O(1)', 'O(1)', 'O(n)', 'FIFO'],
  ['Hash table lookup/insert', 'O(1)', 'O(1)', 'O(n)', 'O(n)', 'Worst = collisions'],
  ['Binary search (sorted)', 'O(1)', 'O(log n)', 'O(log n)', 'O(1)', 'Halves range'],
  ['Binary search tree search', 'O(log n)', 'O(log n)', 'O(n)', 'O(n)', 'Worst = unbalanced'],
  ['Balanced BST (AVL/Red-Black)', 'O(log n)', 'O(log n)', 'O(log n)', 'O(n)', 'Self-balancing'],
  ['Heap insert / extract-min', 'O(log n)', 'O(log n)', 'O(log n)', 'O(n)', 'Priority queue'],
  ['Heap peek', 'O(1)', 'O(1)', 'O(1)', 'O(n)', 'Top element'],
  ['Trie lookup/insert', 'O(k)', 'O(k)', 'O(k)', 'O(n·k)', 'k = key length'],
  ['Bubble sort', 'O(n)', 'O(n²)', 'O(n²)', 'O(1)', 'Simple, slow'],
  ['Insertion sort', 'O(n)', 'O(n²)', 'O(n²)', 'O(1)', 'Good for nearly sorted'],
  ['Selection sort', 'O(n²)', 'O(n²)', 'O(n²)', 'O(1)', 'Few swaps'],
  ['Merge sort', 'O(n log n)', 'O(n log n)', 'O(n log n)', 'O(n)', 'Stable'],
  ['Quick sort', 'O(n log n)', 'O(n log n)', 'O(n²)', 'O(log n)', 'Worst = bad pivot'],
  ['Heap sort', 'O(n log n)', 'O(n log n)', 'O(n log n)', 'O(1)', 'In-place'],
  ['Counting / radix sort', 'O(n+k)', 'O(n+k)', 'O(n+k)', 'O(n+k)', 'Integer keys'],
  ['Graph BFS/DFS', 'O(V+E)', 'O(V+E)', 'O(V+E)', 'O(V)', 'Adjacency list'],
  ['Dijkstra (binary heap)', 'O((V+E) log V)', 'O((V+E) log V)', 'O((V+E) log V)', 'O(V)', 'Non-negative weights'],
  ['Bellman-Ford', 'O(V·E)', 'O(V·E)', 'O(V·E)', 'O(V)', 'Handles negative edges'],
  ['Floyd-Warshall', 'O(V³)', 'O(V³)', 'O(V³)', 'O(V²)', 'All pairs'],
  ['Union-Find (path compression)', 'O(α(n))', 'O(α(n))', 'O(α(n))', 'O(n)', 'Near-constant'],
].map(([name, best, average, worst, space, note]) => ({ name, best, average, worst, space, note }));
export function searchBigO(query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return BIG_O;
  return BIG_O.filter((r) => Object.values(r).join(' ').toLowerCase().includes(q));
}

/* ================= 64. Mock webhook payloads ================= */

const FIRST = ['Ada', 'Grace', 'Linus', 'Margaret', 'Alan', 'Katherine', 'Dennis', 'Radia', 'Tim', 'Anita', 'Ken', 'Barbara'];
const LAST = ['Lovelace', 'Hopper', 'Torvalds', 'Hamilton', 'Turing', 'Johnson', 'Ritchie', 'Perlman', 'Berners-Lee', 'Borg', 'Thompson', 'Liskov'];
const CITIES = ['London', 'Manchester', 'Leeds', 'Bristol', 'Glasgow', 'Cardiff', 'Belfast', 'Sheffield'];
const PRODUCTS = ['Mechanical keyboard', 'USB-C dock', 'Noise-cancelling headphones', 'Laptop stand', 'Webcam 4K', 'SSD 1TB', 'Monitor arm', 'Desk lamp'];
function randInt(max) {
  const arr = new Uint32Array(1);
  (globalThis.crypto || { getRandomValues: (a) => { a[0] = Math.floor(Math.random() * 2 ** 32); } }).getRandomValues(arr);
  return arr[0] % max;
}
const pick = (arr) => arr[randInt(arr.length)];
const randId = (prefix, len = 16) => prefix + Array.from({ length: len }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[randInt(36)]).join('');
export function mockPayload(template, count = 1) {
  const n = clamp(Math.floor(Number(count) || 1), 1, 50);
  const make = () => {
    const first = pick(FIRST); const last = pick(LAST);
    const email = `${first.toLowerCase()}.${last.toLowerCase().replace(/[^a-z]/g, '')}@example.com`;
    const now = new Date().toISOString();
    switch (template) {
      case 'user': return {
        id: randId('usr_'), object: 'user', first_name: first, last_name: last, email,
        city: pick(CITIES), country: 'GB', created_at: now, mock: true,
      };
      case 'order': {
        const items = Array.from({ length: 1 + randInt(3) }, () => ({
          sku: randId('SKU-', 6).toUpperCase(), name: pick(PRODUCTS),
          quantity: 1 + randInt(3), unit_price_pence: 499 + randInt(50000),
        }));
        return {
          id: randId('ord_'), object: 'order', customer_email: email, currency: 'gbp',
          items, total_pence: items.reduce((a, i) => a + i.quantity * i.unit_price_pence, 0),
          status: pick(['pending', 'paid', 'shipped', 'delivered']), created_at: now, mock: true,
        };
      }
      case 'payment': return {
        id: randId('pay_'), object: 'payment', amount_pence: 100 + randInt(100000), currency: 'gbp',
        status: pick(['succeeded', 'processing', 'requires_action', 'failed']),
        payment_method: pick(['card', 'apple_pay', 'google_pay', 'bank_transfer']),
        customer_email: email, created_at: now, mock: true,
      };
      case 'github': return {
        action: pick(['opened', 'closed', 'synchronize']),
        pull_request: {
          number: 1 + randInt(500), title: pick(['Fix smoothness', 'Add tools section', 'Update README', 'Refactor canvas']),
          state: pick(['open', 'closed']), html_url: 'https://github.com/example/repo/pull/1',
          user: { login: `${first.toLowerCase()}${randInt(99)}` },
        },
        repository: { full_name: 'example/repo', private: false }, mock: true,
      };
      case 'stripe-like': return {
        id: randId('evt_'), object: 'event', type: pick(['payment_intent.succeeded', 'checkout.session.completed', 'invoice.paid']),
        created: Math.floor(Date.now() / 1000), livemode: false,
        data: { object: { id: randId('pi_'), amount: 100 + randInt(100000), currency: 'gbp', status: 'succeeded', receipt_email: email } },
        mock: true,
      };
      case 'generic': return {
        id: randId('evt_'), event: pick(['user.created', 'order.updated', 'ping']),
        timestamp: now, data: { name: `${first} ${last}`, email, value: randInt(1000) }, mock: true,
      };
      default: throw new Error(`Unknown template ${template}`);
    }
  };
  const items = Array.from({ length: n }, make);
  return n === 1 ? items[0] : items;
}

/* ---------------- UI helpers (same patterns as Categories B/C) ---------------- */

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
const areaIn = (uid, key, label, value = '', rows = 8) => field(uid, key, label,
  `<textarea id="${uid}-${key}" class="textarea" data-field="${key}" rows="${rows}" spellcheck="false">${esc(value)}</textarea>`);
const outputBox = (uid, label = 'Output', rows = 10, filename = '') => field(uid, 'output', label,
  `<textarea id="${uid}-output" class="textarea output" data-output${filename ? ` data-filename="${esc(filename)}"` : ''} rows="${rows}" readonly aria-live="polite" spellcheck="false"></textarea>`);
const statsBox = () => '<div class="stats" data-stats style="margin:.75rem 0"></div>';
const previewBox = (label = 'Preview') => `<div class="field"><label>${esc(label)}</label>`
  + '<div data-preview style="border:1px solid var(--border,#2a3a32);border-radius:14px;padding:1rem;overflow:auto"></div></div>';
function setStats(root, items) {
  const box = q(root, '[data-stats]'); if (!box) return;
  box.innerHTML = items.map(([l, v]) => `<div class="stat"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join('');
}
function setOutput(root, text) {
  const out = q(root, '[data-output]'); if (out) out.value = String(text ?? '');
}
function setPreview(root, html) {
  const box = q(root, '[data-preview]'); if (box) box.innerHTML = html;
}
const btnRow = (buttons) => `<div class="row" style="display:flex;flex-wrap:wrap;gap:.5rem;margin:.6rem 0">${buttons}</div>`;
const btn = (action, label, primary = false) =>
  `<button type="button" class="btn ${primary ? 'btn-primary' : 'btn-ghost'}" data-action="${action}">${esc(label)}</button>`;
const tableHtml = (heads, rows) => '<div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:.9rem">'
  + `<thead><tr>${heads.map((h) => `<th style="text-align:left;padding:.4rem;border-bottom:1px solid var(--border,#2a3a32)">${esc(h)}</th>`).join('')}</tr></thead>`
  + `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td style="padding:.4rem;border-bottom:1px solid var(--border,#2a3a32)">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function downloadBlob(blob, filename, helpers) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  helpers.setStatus(`Downloaded ${filename}.`, 'ok');
}
// Generic live tool: build HTML, compute(root) -> {output, stats, preview, status} or string.
function liveTool(root, helpers, html, compute, { emptyStatus = 'Type or paste input to see the result.' } = {}) {
  root.innerHTML = html;
  const update = () => {
    try {
      const result = compute(root);
      if (typeof result === 'string') { setOutput(root, result); if (result) helpers.setStatus('Done — result updates as you type.', 'ok'); }
      else if (result) {
        setOutput(root, result.output ?? '');
        if (result.stats) setStats(root, result.stats);
        if (result.preview != null) setPreview(root, result.preview);
        helpers.setStatus(result.status || 'Done — result updates as you type.', 'ok');
      }
    } catch (e) {
      setOutput(root, '');
      setPreview(root, '');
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
const grid2 = (left, right) => `<div class="tool-grid" style="align-items:start"><section>${left}</section><section>${right}</section></div>`;

/* --- mounters --- */

function mountJson(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Pretty-print, validate and minify JSON locally. Errors pinpoint line and column. Nothing is uploaded.')
    + grid2(
      areaIn(uid, 'input', 'JSON input', '{\n  "site": "vorhand.co.uk",\n  "tools": 165,\n  "live": true\n}', 12)
      + selectIn(uid, 'indent', 'Indent', [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab']], '2')
      + checkIn('sortKeys', 'Sort keys A–Z') + ' ' + checkIn('minify', 'Minify'),
      outputBox(uid, 'Formatted JSON', 12, 'formatted.json') + statsBox() + previewBox('Highlighted')),
    () => {
      const r = formatJson(fieldVal(root, 'input'), {
        indent: fieldVal(root, 'indent'), sortKeys: fieldChecked(root, 'sortKeys'), minify: fieldChecked(root, 'minify'),
      });
      return {
        output: r.output,
        stats: [['keys', r.keys], ['array items', r.items], ['max depth', r.depth], ['bytes', r.bytes]],
        preview: `<pre style="margin:0;white-space:pre-wrap;word-break:break-word">${highlightJson(r.output.slice(0, 20000))}</pre>`,
      };
    });
}
function mountJsonPath(root, helpers, uid) {
  const sample = JSON.stringify({ store: { book: [
    { title: 'A', price: 8 }, { title: 'B', price: 12 }, { title: 'C', price: 5 },
  ], bicycle: { colour: 'red', price: 399 } } }, null, 2);
  return liveTool(root, helpers,
    intro('Query JSON with JSONPath: $.a.b, [0], [-1], [*], [1:3], ..recursive, [?(@.price < 10)]. Results show values and exact paths.')
    + textIn(uid, 'path', 'JSONPath', '$.store.book[?(@.price < 10)].title')
    + grid2(areaIn(uid, 'input', 'JSON', sample, 12), outputBox(uid, 'Matches (path = value)', 12) + statsBox()),
    () => {
      let data;
      try { data = JSON.parse(fieldVal(root, 'input')); } catch (e) { throw new Error(`Invalid JSON: ${e.message}`); }
      const results = queryJsonPath(data, fieldVal(root, 'path'));
      return {
        output: results.map((r) => `${r.path} = ${JSON.stringify(r.value)}`).join('\n') || '(no matches)',
        stats: [['matches', results.length]],
        status: results.length ? `${results.length} match${results.length === 1 ? '' : 'es'} found.` : 'No matches for that path.',
      };
    });
}
function mountRegex(root, helpers, uid) {
  const presetOpts = [['', 'Choose a preset…'], ...REGEX_PRESETS.map(([name], i) => [String(i), name])];
  const update = liveTool(root, helpers,
    intro('Live regex testing with capture groups, flags and a plain-English explainer. Pattern and text limits guard against catastrophic backtracking.')
    + selectIn(uid, 'preset', 'Preset', presetOpts, '')
    + grid2(
      textIn(uid, 'pattern', 'Pattern', '\\b\\w+@\\w+\\.\\w+\\b')
      + textIn(uid, 'flags', 'Flags (g i m s u y)', 'gi')
      + textIn(uid, 'replacement', 'Replace with (optional, $1 = group 1)', ''),
      areaIn(uid, 'input', 'Test text', 'Mail lazer@vorhand.co.uk or admin@example.com today.', 5))
    + outputBox(uid, 'Matches', 8) + statsBox() + previewBox('Explanation / replaced text'),
    () => {
      const r = testRegex(fieldVal(root, 'pattern'), fieldVal(root, 'flags'),
        fieldVal(root, 'input'), fieldVal(root, 'replacement'));
      const lines = r.matches.map((m, i) => `#${i + 1} @${m.index} ${JSON.stringify(m.match)}`
        + (m.groups.length ? ` groups: ${m.groups.map((g) => JSON.stringify(g)).join(', ')}` : '')
        + (Object.keys(m.named).length ? ` named: ${JSON.stringify(m.named)}` : ''));
      return {
        output: lines.join('\n') || '(no matches)',
        stats: [['matches', r.count], ['flags', r.flags || '(none)']],
        preview: `<ul style="margin:0;padding-left:1.2rem">${r.explanation.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`
          + (r.replaced != null ? `<p class="muted small">Replaced:</p><pre style="white-space:pre-wrap">${esc(r.replaced)}</pre>` : ''),
      };
    });
  q(root, '[data-field="preset"]').addEventListener('change', (e) => {
    const preset = REGEX_PRESETS[Number(e.target.value)];
    if (!preset) return;
    q(root, '[data-field="pattern"]').value = preset[1];
    q(root, '[data-field="flags"]').value = preset[2];
    update();
  });
  return update;
}
function mountJwt(root, helpers, uid) {
  const sample = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkxhemVyIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjQxMDI0NDQ4MDB9.signature-not-verified';
  return liveTool(root, helpers,
    intro('Decode a JWT header and payload locally — zero network requests. This inspects claims only; it does not verify the signature.')
    + areaIn(uid, 'input', 'JWT', sample, 4)
    + outputBox(uid, 'Decoded', 12) + statsBox(),
    () => {
      const r = decodeJwt(fieldVal(root, 'input'));
      const lines = [
        `Algorithm: ${r.algorithm}`, `Status: ${r.status}`, `Signature: ${r.signatureBytes} bytes (not verified)`, '',
        'Header:', JSON.stringify(r.header, null, 2), '', 'Payload:', JSON.stringify(r.payload, null, 2),
      ];
      for (const [k, v] of Object.entries(r.times)) lines.push('', `${k}: ${v.seconds} = ${v.iso} (${relativeTime(v.seconds * 1000)})`);
      return { output: lines.join('\n'), stats: [['algorithm', r.algorithm], ['status', r.status]] };
    });
}
function mountBase64(root, helpers, uid) {
  root.innerHTML = intro('Encode/decode Base64 (UTF-8 safe) and URL components, or Base64-encode a dropped file. All local.')
    + selectIn(uid, 'mode', 'Mode', [
      ['b64encode', 'Text → Base64'], ['b64decode', 'Base64 → Text'],
      ['encodeComponent', 'URL component encode'], ['decodeComponent', 'URL component decode'],
      ['encodeFull', 'Full URL encode'], ['decodeFull', 'Full URL decode'],
    ], 'b64encode')
    + checkIn('urlSafe', 'URL-safe Base64 (no padding)') + ' '
    + selectIn(uid, 'wrap', 'Wrap Base64 lines', [['0', 'No wrap'], ['64', '64 chars'], ['76', '76 chars']], '0')
    + grid2(areaIn(uid, 'input', 'Input', 'héllo wörld ✓', 8),
      outputBox(uid, 'Output', 8) + statsBox())
    + btnRow(btn('file', 'Base64-encode a file…'))
    + '<input type="file" data-file accept="*/*" hidden>';
  const update = () => {
    try {
      const mode = fieldVal(root, 'mode'); const input = fieldVal(root, 'input');
      const out = mode === 'b64encode'
        ? base64Encode(input, { wrap: Number(fieldVal(root, 'wrap')), urlSafe: fieldChecked(root, 'urlSafe') })
        : mode === 'b64decode' ? base64Decode(input) : urlEncodeDecode(input, mode);
      setOutput(root, out);
      setStats(root, [['input chars', input.length], ['output chars', out.length]]);
      helpers.setStatus('Done — result updates as you type.', 'ok');
    } catch (e) { setOutput(root, ''); helpers.setStatus(e.message, 'error'); }
  };
  qa(root, 'input, select, textarea').forEach((el) => {
    if (el.hasAttribute('data-output') || el.type === 'file') return;
    el.addEventListener('input', update); el.addEventListener('change', update);
  });
  const fileInput = q(root, '[data-file]');
  q(root, '[data-action="file"]').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { helpers.setStatus('File over the 10 MB local limit.', 'error'); return; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    setOutput(root, bytesToBase64(bytes));
    setStats(root, [['file', file.name], ['bytes', file.size]]);
    helpers.setStatus(`Encoded ${file.name} locally.`, 'ok');
    fileInput.value = '';
  });
  update();
  return () => {};
}
function mountSubnet(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('IPv4 and IPv6 subnet maths: network, broadcast/last address, usable hosts, wildcard, type classification. Try 192.168.1.10/24 or 2001:db8::1/64.')
    + textIn(uid, 'input', 'Address / CIDR', '192.168.1.10/24')
    + outputBox(uid, 'Subnet details', 12) + statsBox(),
    () => {
      const r = subnetCalc(fieldVal(root, 'input'));
      const lines = Object.entries(r).map(([k, v]) => `${k}: ${v}`);
      return {
        output: lines.join('\n'),
        stats: [['version', `IPv${r.version}`], ['prefix', `/${r.prefix}`],
          ['addresses', String(r.totalAddresses)], ['type', r.type]],
      };
    });
}
function mountTimestamp(root, helpers, uid) {
  const html = intro('Live epoch clock plus seconds/milliseconds/microseconds conversion and a multi-city timezone table (Intl).')
    + statsBox()
    + grid2(
      textIn(uid, 'input', 'Timestamp or date', String(Math.floor(Date.now() / 1000)))
      + selectIn(uid, 'unit', 'Unit', [['auto', 'Auto-detect'], ['s', 'Seconds'], ['ms', 'Milliseconds'], ['us', 'Microseconds'], ['ns', 'Nanoseconds']], 'auto')
      + btnRow(btn('now', 'Use now', true)),
      outputBox(uid, 'Converted', 8))
    + previewBox('Around the world');
  const update = liveTool(root, helpers, html, () => {
    const r = convertTimestamp(fieldVal(root, 'input'), fieldVal(root, 'unit'));
    return {
      output: [`Seconds: ${r.seconds}`, `Milliseconds: ${r.ms}`, `ISO: ${r.iso}`, `UTC: ${r.utc}`,
        `Local: ${new Date(r.ms).toString()}`, `Relative: ${relativeTime(r.ms)}`, `Unit detected: ${r.unit}`].join('\n'),
      preview: tableHtml(['Timezone', 'Time'], timezoneTable(r.ms).map((t) => [t.zone, t.time])),
    };
  });
  const tick = () => setStats(root, [['epoch seconds', Math.floor(Date.now() / 1000)],
    ['epoch ms', Date.now()], ['UTC now', new Date().toISOString()]]);
  tick();
  const timer = setInterval(tick, 1000);
  q(root, '[data-action="now"]').addEventListener('click', () => {
    q(root, '[data-field="input"]').value = String(Math.floor(Date.now() / 1000));
    update();
  });
  return () => clearInterval(timer);
}
function mountCron(root, helpers, uid) {
  const presetOpts = [['', 'Choose a preset…'], ...CRON_PRESETS.map(([name, expr]) => [expr, `${name} — ${expr}`])];
  const update = liveTool(root, helpers,
    intro('Parse cron into plain English and preview the next 10 runs (local time). 5 fields, optional seconds first or year last. Builder: set fields below or type the expression.')
    + selectIn(uid, 'preset', 'Preset', presetOpts, '')
    + textIn(uid, 'expr', 'Cron expression', '*/15 9-17 * * 1-5')
    + grid2(
      textIn(uid, 'minute', 'Minute', '*/15') + textIn(uid, 'hour', 'Hour', '9-17')
      + textIn(uid, 'dom', 'Day of month', '*') + textIn(uid, 'month', 'Month', '*')
      + textIn(uid, 'dow', 'Day of week', '1-5')
      + btnRow(btn('build', 'Build from fields', true)),
      outputBox(uid, 'Meaning + next runs', 14)),
    () => {
      const expr = fieldVal(root, 'expr');
      const runs = nextCronRuns(expr, 10);
      return {
        output: `${describeCron(expr)}\n\nNext 10 runs (local time):\n`
          + runs.map((d, i) => `${i + 1}. ${d.toLocaleString('en-GB')} (${relativeTime(d.getTime())})`).join('\n'),
      };
    });
  q(root, '[data-field="preset"]').addEventListener('change', (e) => {
    if (!e.target.value) return;
    q(root, '[data-field="expr"]').value = e.target.value;
    update();
  });
  q(root, '[data-action="build"]').addEventListener('click', () => {
    q(root, '[data-field="expr"]').value = ['minute', 'hour', 'dom', 'month', 'dow']
      .map((k) => fieldVal(root, k).trim() || '*').join(' ');
    update();
  });
  return update;
}
function mountUrl(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Break a URL into parts and rebuild it from editable query parameters (one key=value per line — add or delete lines).')
    + textIn(uid, 'input', 'URL', 'https://vorhand.co.uk./?tool=qr&utm_source=test#top')
    + grid2(areaIn(uid, 'params', 'Query parameters (key=value per line)', '', 6),
      outputBox(uid, 'Parsed + rebuilt URL', 12)),
    () => {
      const parsed = parseUrl(fieldVal(root, 'input'));
      const paramsField = q(root, '[data-field="params"]');
      if (document.activeElement !== paramsField) {
        paramsField.value = parsed.params.map((p) => `${p.key}=${p.value}`).join('\n');
      }
      const rebuilt = buildUrl(fieldVal(root, 'input'), paramsField.value);
      return {
        output: [`Rebuilt: ${rebuilt}`, '', `Protocol: ${parsed.protocol}`, `Host: ${parsed.host}`,
          `Hostname: ${parsed.hostname}`, `Port: ${parsed.port}`, `Path: ${parsed.pathname}`,
          `Query: ${parsed.search || '(none)'}`, `Hash: ${parsed.hash || '(none)'}`, `Origin: ${parsed.origin}`].join('\n'),
      };
    });
}
function mountEntities(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Encode/decode HTML entities: named (&copy;), decimal (&#169;) or hex (&#xA9;).')
    + selectIn(uid, 'mode', 'Mode', [['encode', 'Encode'], ['decode', 'Decode']], 'encode')
    + selectIn(uid, 'format', 'Encode format', [['named', 'Named where possible'], ['decimal', 'Decimal'], ['hex', 'Hex']], 'named')
    + checkIn('nonAscii', 'Encode all non-ASCII')
    + grid2(areaIn(uid, 'input', 'Input', '<p>© 2026 — "quotes" & £5</p>', 6), outputBox(uid, 'Output', 6)),
    () => (fieldVal(root, 'mode') === 'encode'
      ? encodeEntities(fieldVal(root, 'input'), { nonAscii: fieldChecked(root, 'nonAscii'), format: fieldVal(root, 'format') })
      : decodeEntities(fieldVal(root, 'input'))));
}
function mountCssUnits(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Convert px, rem, em, vw, vh, %, pt and physical units with your root size and viewport.')
    + grid2(
      numIn(uid, 'value', 'Value', 24)
      + selectIn(uid, 'from', 'From unit', [['px', 'px'], ['rem', 'rem'], ['em', 'em'], ['vw', 'vw'], ['vh', 'vh'], ['%', '%'], ['pt', 'pt']], 'px')
      + numIn(uid, 'root', 'Root font size (px)', 16)
      + numIn(uid, 'context', 'Context font size (px, for em/%)', 16)
      + numIn(uid, 'vw', 'Viewport width (px)', 1440)
      + numIn(uid, 'vh', 'Viewport height (px)', 900),
      outputBox(uid, 'All units', 12)),
    () => {
      const r = convertCssUnit(fieldNum(root, 'value'), fieldVal(root, 'from'), {
        root: fieldNum(root, 'root', 16) || 16, context: fieldNum(root, 'context', 16) || 16,
        vw: fieldNum(root, 'vw', 1440) || 1440, vh: fieldNum(root, 'vh', 900) || 900,
      });
      return Object.entries(r).map(([unit, v]) => `${v}${unit}`).join('\n');
    });
}
function mountChmod(root, helpers, uid) {
  const trio = (who, defaults) => `<fieldset style="border:1px solid var(--border,#2a3a32);border-radius:12px;padding:.6rem">`
    + `<legend>${esc(who)}</legend>`
    + ['r', 'w', 'x'].map((p, i) => checkIn(`${who}-${p}`, { r: 'Read (4)', w: 'Write (2)', x: 'Execute (1)' }[p], defaults[i])).join(' ')
    + '</fieldset>';
  const html = intro('Tick permissions or type numeric/symbolic to convert both ways, including setuid/setgid/sticky.')
    + '<div style="display:grid;gap:.6rem;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">'
    + trio('owner', [true, true, true]) + trio('group', [true, false, true]) + trio('other', [true, false, true])
    + '<fieldset style="border:1px solid var(--border,#2a3a32);border-radius:12px;padding:.6rem"><legend>Special</legend>'
    + checkIn('special-suid', 'setuid (4)') + ' ' + checkIn('special-sgid', 'setgid (2)') + ' ' + checkIn('special-sticky', 'sticky (1)')
    + '</fieldset></div>'
    + textIn(uid, 'typed', 'Or type numeric/symbolic (overrides ticks when filled)', '')
    + outputBox(uid, 'Result', 8) + statsBox();
  return liveTool(root, helpers, html, () => {
    const typed = fieldVal(root, 'typed').trim();
    let r;
    if (typed) r = parseChmod(typed);
    else {
      const val = (who) => (fieldChecked(root, `${who}-r`) ? 4 : 0)
        + (fieldChecked(root, `${who}-w`) ? 2 : 0) + (fieldChecked(root, `${who}-x`) ? 1 : 0);
      const special = (fieldChecked(root, 'special-suid') ? 4 : 0)
        + (fieldChecked(root, 'special-sgid') ? 2 : 0) + (fieldChecked(root, 'special-sticky') ? 1 : 0);
      r = chmodCalc({ owner: val('owner'), group: val('group'), other: val('other'), special });
    }
    return {
      output: [`Numeric: ${r.numeric}`, `Symbolic: ${r.symbolic}`, `ls style: ${r.lsStyle}`,
        `Command: ${r.command}`, '', ...r.meaning].join('\n'),
      stats: [['numeric', r.numeric], ['symbolic', r.symbolic]],
    };
  });
}

function mountHttpMime(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Search HTTP status codes and MIME types instantly — full reference built in, no network.')
    + grid2(textIn(uid, 'statusQ', 'Search status (code or name)', '404'),
      textIn(uid, 'mimeQ', 'Search MIME (extension or type)', 'png'))
    + outputBox(uid, 'Matches', 10) + previewBox('Reference tables'),
    () => {
      const statuses = lookupHttp(fieldVal(root, 'statusQ'));
      const mimes = lookupMime(fieldVal(root, 'mimeQ'));
      return {
        output: [...statuses.map((s) => `${s.code} ${s.name} (${s.category})`),
          '', ...mimes.map((m) => `.${m.ext} → ${m.mime}`)].join('\n'),
        preview: tableHtml(['Code', 'Name', 'Category'], statuses.slice(0, 30).map((s) => [s.code, s.name, s.category]))
          + tableHtml(['Extension', 'MIME type'], mimes.slice(0, 30).map((m) => [`.${m.ext}`, m.mime])),
      };
    });
}
function mountUa(root, helpers, uid) {
  const html = intro('Parse any User-Agent string, and inspect what this browser exposes: viewport, DPR, colour gamut, WebGL renderer, cores, APIs.')
    + areaIn(uid, 'input', 'User-Agent', typeof navigator !== 'undefined' ? navigator.userAgent : '', 3)
    + btnRow(btn('mine', 'Use my browser', true))
    + outputBox(uid, 'Report (copyable)', 14) + previewBox('Capabilities');
  const update = liveTool(root, helpers, html, () => {
    const parsed = parseUserAgent(fieldVal(root, 'input'));
    const caps = browserCapabilities();
    const lines = [
      `Browser: ${parsed.browser} ${parsed.version}`.trim(), `OS: ${parsed.os}`,
      `Device: ${parsed.device}`, `Engine: ${parsed.engine}`, '',
      ...Object.entries(caps).filter(([k]) => k !== 'apis').map(([k, v]) => `${k}: ${v}`),
      '', 'APIs:', ...Object.entries(caps.apis).map(([k, v]) => `  ${k}: ${v ? 'yes' : 'no'}`),
    ];
    return {
      output: lines.join('\n'),
      preview: tableHtml(['Capability', 'Value'],
        Object.entries(caps).filter(([k]) => k !== 'apis').map(([k, v]) => [k, String(v)])),
    };
  });
  q(root, '[data-action="mine"]').addEventListener('click', () => {
    q(root, '[data-field="input"]').value = navigator.userAgent;
    update();
  });
  return update;
}
function mountMinifier(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Minify HTML, CSS or JS locally. Strings, template literals and regex literals are preserved by a scanner; code is never evaluated. Exotic syntax (ASI edge cases) — test the output.')
    + selectIn(uid, 'kind', 'Language', [['js', 'JavaScript'], ['css', 'CSS'], ['html', 'HTML']], 'js')
    + grid2(areaIn(uid, 'input', 'Code', '// greeting\nfunction hello(name) {\n  const msg = `Hello, ${name}!`; // keep me\n  return msg;\n}\n', 10),
      outputBox(uid, 'Minified', 10, 'minified.txt') + statsBox()),
    () => {
      const r = minifyCode(fieldVal(root, 'input'), fieldVal(root, 'kind'));
      return {
        output: r.output,
        stats: [['before', `${r.before} B`], ['after', `${r.after} B`], ['saved', `${r.savedPercent}%`]],
      };
    });
}
function mountMeta(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Generate SEO, Open Graph and Twitter Card tags with a live social preview. Title ~60 chars and description ~155 chars work best.')
    + grid2(
      textIn(uid, 'title', 'Title', 'LAZER TOOLS — 165 local utilities')
      + areaIn(uid, 'description', 'Description', 'Fast, private tools that run entirely in your browser.', 3)
      + textIn(uid, 'url', 'Canonical URL', 'https://vorhand.co.uk./')
      + textIn(uid, 'image', 'Social image URL', '')
      + textIn(uid, 'siteName', 'Site name', 'vorhand.co.uk')
      + selectIn(uid, 'type', 'OG type', [['website', 'website'], ['article', 'article'], ['profile', 'profile']], 'website')
      + selectIn(uid, 'twitterCard', 'Twitter card', [['summary_large_image', 'Large image'], ['summary', 'Summary']], 'summary_large_image')
      + textIn(uid, 'twitterHandle', 'Twitter/X handle', '')
      + textIn(uid, 'themeColor', 'Theme colour', '#030504')
      + textIn(uid, 'keywords', 'Keywords', '')
      + textIn(uid, 'author', 'Author', 'Lazer'),
      outputBox(uid, 'Meta tags', 14, 'meta-tags.html') + statsBox() + previewBox('Social preview')),
    () => {
      const vals = Object.fromEntries(['title', 'description', 'url', 'image', 'siteName', 'type',
        'twitterCard', 'twitterHandle', 'themeColor', 'keywords', 'author'].map((k) => [k, fieldVal(root, k)]));
      const host = (() => { try { return new URL(vals.url).hostname; } catch { return vals.siteName || 'example.com'; } })();
      return {
        output: buildMetaTags(vals),
        stats: [['title chars', vals.title.length], ['description chars', vals.description.length]],
        preview: '<div style="border:1px solid var(--border,#2a3a32);border-radius:14px;overflow:hidden;max-width:480px">'
          + (vals.image ? `<img src="${esc(vals.image)}" alt="" style="width:100%;display:block" loading="lazy">`
            : '<div style="height:120px;background:linear-gradient(135deg,#052e1b,#0b3b4d)"></div>')
          + `<div style="padding:.8rem"><div class="muted small">${esc(host)}</div>`
          + `<strong>${esc(vals.title || '(no title)')}</strong>`
          + `<p class="muted small" style="margin:.3rem 0 0">${esc(vals.description || '(no description)')}</p></div></div>`,
      };
    });
}
function mountGitignore(root, helpers, uid) {
  const stackChecks = Object.keys(GITIGNORE_TEMPLATES)
    .map((name) => checkIn(`stack-${name}`, name, ['Node', 'macOS', 'Windows'].includes(name))).join(' ');
  return liveTool(root, helpers,
    intro('Build a .gitignore from stack templates and/or a robots.txt. Download either file.')
    + `<div class="field"><label>Stacks</label><div style="display:flex;flex-wrap:wrap;gap:.6rem">${stackChecks}</div></div>`
    + areaIn(uid, 'extra', 'Extra .gitignore lines', '', 3)
    + grid2(
      textIn(uid, 'agent', 'robots User-agent', '*')
      + areaIn(uid, 'disallow', 'Disallow paths (one per line)', '/admin/', 3)
      + areaIn(uid, 'allow', 'Allow paths (one per line)', '', 2)
      + textIn(uid, 'sitemap', 'Sitemap URL', 'https://vorhand.co.uk/sitemap.xml')
      + numIn(uid, 'crawlDelay', 'Crawl-delay seconds (blank = none)', ''),
      outputBox(uid, '.gitignore + robots.txt', 14, 'gitignore.txt')),
    () => {
      const stacks = Object.keys(GITIGNORE_TEMPLATES).filter((name) => fieldChecked(root, `stack-${name}`));
      const gitignore = buildGitignore(stacks, fieldVal(root, 'extra'));
      const robots = buildRobots({
        agent: fieldVal(root, 'agent'), disallow: fieldVal(root, 'disallow'), allow: fieldVal(root, 'allow'),
        sitemap: fieldVal(root, 'sitemap'), crawlDelay: fieldVal(root, 'crawlDelay'),
      });
      return `# ===== .gitignore =====\n${gitignore}\n# ===== robots.txt =====\n${robots}`;
    });
}
function mountQrBarcode(root, helpers, uid) {
  root.innerHTML = intro('QR codes (URL, text, Wi-Fi, email, SMS, phone, geo) and barcodes (Code 128, EAN-13, EAN-8, UPC-A), encoded locally. Download PNG or SVG.')
    + selectIn(uid, 'kind', 'Type', [
      ['qr-url', 'QR — URL / text'], ['qr-wifi', 'QR — Wi-Fi'], ['qr-email', 'QR — Email'],
      ['qr-sms', 'QR — SMS'], ['qr-tel', 'QR — Phone'], ['qr-geo', 'QR — Geo location'],
      ['code128', 'Barcode — Code 128'], ['ean13', 'Barcode — EAN-13'],
      ['ean8', 'Barcode — EAN-8'], ['upca', 'Barcode — UPC-A'],
    ], 'qr-url')
    + grid2(
      textIn(uid, 'text', 'Text / URL / barcode value', 'https://vorhand.co.uk./')
      + textIn(uid, 'ssid', 'Wi-Fi SSID', 'MyWiFi')
      + textIn(uid, 'password', 'Wi-Fi password', '')
      + selectIn(uid, 'auth', 'Wi-Fi security', [['WPA', 'WPA/WPA2'], ['WEP', 'WEP'], ['nopass', 'Open (no password)']], 'WPA')
      + checkIn('hidden', 'Hidden SSID')
      + textIn(uid, 'email', 'Email', 'hello@example.com')
      + textIn(uid, 'subject', 'Email subject', '')
      + textIn(uid, 'phone', 'Phone', '+447000000000')
      + textIn(uid, 'message', 'SMS message / email body', '')
      + numIn(uid, 'lat', 'Latitude', 51.5074, 'step="any"')
      + numIn(uid, 'lon', 'Longitude', -0.1278, 'step="any"')
      + selectIn(uid, 'ecc', 'QR error correction', [['M', 'M — medium'], ['Q', 'Q — quartile'], ['L', 'L — low'], ['H', 'H — high']], 'M')
      + textIn(uid, 'dark', 'Dark colour', '#000000')
      + textIn(uid, 'light', 'Light colour', '#ffffff'),
      previewBox('Preview') + outputBox(uid, 'Payload', 4) + statsBox()
      + btnRow(btn('downloadPng', 'Download PNG', true) + btn('downloadSvg', 'Download SVG')));
  let current = null; // {svg, draw(ctx,scale), filename}
  const update = () => {
    try {
      const kind = fieldVal(root, 'kind');
      const dark = fieldVal(root, 'dark') || '#000000';
      const light = fieldVal(root, 'light') || '#ffffff';
      if (kind.startsWith('qr-')) {
        const payload = qrPayload(kind.slice(3), {
          text: fieldVal(root, 'text'), ssid: fieldVal(root, 'ssid'), password: fieldVal(root, 'password'),
          auth: fieldVal(root, 'auth'), hidden: fieldChecked(root, 'hidden'), email: fieldVal(root, 'email'),
          subject: fieldVal(root, 'subject'), body: fieldVal(root, 'message'), phone: fieldVal(root, 'phone'),
          message: fieldVal(root, 'message'), lat: fieldVal(root, 'lat'), lon: fieldVal(root, 'lon'),
        });
        if (!payload) throw new Error('Enter a payload first.');
        const qr = encodeQr(payload, { ecc: fieldVal(root, 'ecc') });
        const svg = qrToSvg(qr.modules, { scale: 8, dark, light });
        current = {
          svg, filename: 'qr-code',
          draw: (canvas) => {
            const scale = 12; const margin = 4;
            const dim = (qr.size + margin * 2) * scale;
            canvas.width = dim; canvas.height = dim;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = light; ctx.fillRect(0, 0, dim, dim);
            ctx.fillStyle = dark;
            qr.modules.forEach((row, y) => row.forEach((cell, x) => {
              if (cell) ctx.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
            }));
          },
        };
        setPreview(root, `<div style="text-align:center;background:${esc(light)};padding:1rem;border-radius:12px">`
          + svg.replace('<svg ', '<svg style="max-width:280px;width:100%;height:auto" role="img" aria-label="QR code" ') + '</div>');
        setOutput(root, payload);
        setStats(root, [['QR version', qr.version], ['modules', `${qr.size}×${qr.size}`]]);
      } else {
        const value = fieldVal(root, 'text');
        const encoded = kind === 'code128' ? encodeCode128(value) : encodeEan(value, kind);
        const label = encoded.digits || encoded.text;
        const svg = barcodeSvg(encoded.bits, { scale: 2, height: 90, dark, light, label });
        current = {
          svg, filename: `barcode-${kind}`,
          draw: (canvas) => {
            const scale = 3; const quiet = 10; const height = 120;
            canvas.width = (encoded.bits.length + quiet * 2) * scale;
            canvas.height = height + 30;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = light; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = dark;
            [...encoded.bits].forEach((bit, i) => {
              if (bit === '1') ctx.fillRect((quiet + i) * scale, 0, scale, height);
            });
            ctx.font = '20px monospace'; ctx.textAlign = 'center';
            ctx.fillText(label, canvas.width / 2, height + 24);
          },
        };
        setPreview(root, `<div style="text-align:center;background:${esc(light)};padding:1rem;border-radius:12px">`
          + svg.replace('<svg ', '<svg style="max-width:100%;height:auto" role="img" aria-label="Barcode" ') + '</div>');
        setOutput(root, label);
        setStats(root, [['modules', encoded.bits.length],
          ...(encoded.checkDigit != null ? [['check digit', encoded.checkDigit]] : [['checksum', encoded.checksum]])]);
      }
      helpers.setStatus('Ready — scan it or download PNG/SVG.', 'ok');
    } catch (e) {
      current = null;
      setPreview(root, '');
      setOutput(root, '');
      helpers.setStatus(e.message, 'error');
    }
  };
  qa(root, 'input, select').forEach((el) => {
    el.addEventListener('input', update); el.addEventListener('change', update);
  });
  q(root, '[data-action="downloadSvg"]').addEventListener('click', () => {
    if (!current) { helpers.setStatus('Fix the input first.', 'error'); return; }
    downloadBlob(new Blob([current.svg], { type: 'image/svg+xml' }), `${current.filename}.svg`, helpers);
  });
  q(root, '[data-action="downloadPng"]').addEventListener('click', () => {
    if (!current) { helpers.setStatus('Fix the input first.', 'error'); return; }
    const canvas = document.createElement('canvas');
    current.draw(canvas);
    canvas.toBlob((blob) => downloadBlob(blob, `${current.filename}.png`, helpers), 'image/png');
  });
  update();
  return () => {};
}
function mountGit(root, helpers, uid) {
  const workflows = [
    ['undo-last-commit-keep', 'Undo last commit (keep staged)'], ['undo-last-commit-unstage', 'Undo last commit (keep unstaged)'],
    ['undo-last-commit-discard', 'Undo last commit (discard)'], ['amend-commit', 'Amend last commit'],
    ['squash-last-n', 'Squash last N commits'], ['interactive-rebase', 'Interactive rebase'],
    ['rebase-onto', 'Rebase onto remote branch'], ['cherry-pick', 'Cherry-pick a commit'],
    ['stash', 'Stash changes'], ['stash-pop', 'Pop stash'], ['new-branch', 'New branch'],
    ['delete-branch', 'Delete local branch'], ['delete-remote-branch', 'Delete remote branch'],
    ['cleanup-merged', 'Clean up merged branches'], ['restore-file', 'Restore a file'],
    ['unstage-file', 'Unstage a file'], ['revert-commit', 'Revert a commit'],
    ['force-push-safe', 'Force-push with lease'], ['log-graph', 'Log graph'], ['who-changed', 'Blame a file'],
    ['find-commit', 'Find commit by string'],
  ];
  return liveTool(root, helpers,
    intro('Build exact Git commands for common workflows, plus a searchable cheatsheet. Commands are generated locally — review before running, especially destructive ones.')
    + selectIn(uid, 'workflow', 'Workflow', workflows, 'undo-last-commit-keep')
    + grid2(
      textIn(uid, 'branch', 'Branch', 'feature/my-branch')
      + textIn(uid, 'commit', 'Commit / ref', 'HEAD~3')
      + textIn(uid, 'remote', 'Remote', 'origin')
      + textIn(uid, 'file', 'File', 'path/to/file')
      + numIn(uid, 'count', 'N (for squash)', 3)
      + textIn(uid, 'message', 'Commit message', 'Squashed changes')
      + textIn(uid, 'search', 'Search string (pickaxe)', 'searchText'),
      outputBox(uid, 'Command', 5) + previewBox('Explanation'))
    + textIn(uid, 'cheatQ', 'Search cheatsheet', ''),
    () => {
      const r = gitCommand(fieldVal(root, 'workflow'), {
        branch: fieldVal(root, 'branch'), commit: fieldVal(root, 'commit'), remote: fieldVal(root, 'remote'),
        file: fieldVal(root, 'file'), count: fieldNum(root, 'count', 3),
        message: fieldVal(root, 'message'), search: fieldVal(root, 'search'),
      });
      const cheat = searchGitCheatsheet(fieldVal(root, 'cheatQ'));
      return {
        output: r.command,
        preview: `<p style="margin:0 0 .6rem">${esc(r.explanation)}</p>`
          + tableHtml(['Command', 'What it does'], cheat.map(([c, d]) => [c, d])),
      };
    });
}
function mountAscii(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Convert text to byte codes and back, and integers between decimal, hex, binary and octal (big integers supported).')
    + selectIn(uid, 'mode', 'Mode', [
      ['text', 'Text → codes'], ['decimal', 'Decimal bytes → text'], ['hex', 'Hex bytes → text'],
      ['binary', 'Binary bytes → text'], ['octal', 'Octal bytes → text'], ['number', 'Integer base converter'],
    ], 'text')
    + selectIn(uid, 'fromBase', 'Integer from base', [['10', 'Decimal'], ['16', 'Hex'], ['2', 'Binary'], ['8', 'Octal']], '10')
    + grid2(areaIn(uid, 'input', 'Input', 'Hello!', 5), outputBox(uid, 'Output', 10)),
    () => {
      const mode = fieldVal(root, 'mode'); const input = fieldVal(root, 'input');
      if (mode === 'text') {
        const r = textToCodes(input);
        return [`Decimal: ${r.decimal}`, `Hex: ${r.hex}`, `Binary: ${r.binary}`,
          `Octal: ${r.octal}`, `Code points: ${r.codePoints}`].join('\n');
      }
      if (mode === 'number') {
        const r = convertNumberBases(input, Number(fieldVal(root, 'fromBase')));
        return Object.entries(r).map(([k, v]) => `${k}: ${v}`).join('\n');
      }
      return codesToText(input, mode);
    });
}
function mountBigO(root, helpers, uid) {
  return liveTool(root, helpers,
    intro('Searchable Big-O reference for common data structures, sorts and graph algorithms.')
    + textIn(uid, 'query', 'Search (e.g. hash, sort, tree, O(n))', '')
    + outputBox(uid, 'Matches', 8) + previewBox('Complexity table'),
    () => {
      const rows = searchBigO(fieldVal(root, 'query'));
      return {
        output: rows.map((r) => `${r.name}: best ${r.best}, avg ${r.average}, worst ${r.worst}, space ${r.space}`).join('\n'),
        preview: tableHtml(['Name', 'Best', 'Average', 'Worst', 'Space', 'Note'],
          rows.map((r) => [r.name, r.best, r.average, r.worst, r.space, r.note])),
      };
    });
}
function mountMock(root, helpers, uid) {
  root.innerHTML = intro('Generate realistic mock webhook/JSON payloads for frontend testing. Clearly fake data (example.com emails, mock: true), generated locally with crypto randomness.')
    + selectIn(uid, 'template', 'Template', [
      ['user', 'User'], ['order', 'Order'], ['payment', 'Payment'],
      ['github', 'GitHub pull request webhook'], ['stripe-like', 'Stripe-like event'], ['generic', 'Generic event'],
    ], 'order')
    + numIn(uid, 'count', 'How many (1 = single object)', 1, 'min="1" max="50"')
    + btnRow(btn('regen', 'Regenerate', true))
    + outputBox(uid, 'Mock JSON', 16, 'mock-payload.json');
  const update = () => {
    try {
      const payload = mockPayload(fieldVal(root, 'template'), fieldNum(root, 'count', 1));
      setOutput(root, JSON.stringify(payload, null, 2));
      helpers.setStatus('Mock payload generated locally.', 'ok');
    } catch (e) { setOutput(root, ''); helpers.setStatus(e.message, 'error'); }
  };
  qa(root, 'input, select').forEach((el) => {
    el.addEventListener('input', update); el.addEventListener('change', update);
  });
  q(root, '[data-action="regen"]').addEventListener('click', update);
  update();
  return () => {};
}

const MOUNTERS = {
  'json-formatter-validator-and-minifier': mountJson,
  'json-path-and-query-tester': mountJsonPath,
  'regex-tester-and-explainer': mountRegex,
  'jwt-decoder-and-inspector': mountJwt,
  'base64-and-url-encoder-decoder': mountBase64,
  'ipv4-ipv6-subnet-and-cidr-calculator': mountSubnet,
  'unix-timestamp-and-timezone-converter': mountTimestamp,
  'cron-expression-parser-and-generator': mountCron,
  'url-parser-and-query-string-builder': mountUrl,
  'html-entity-encoder-decoder': mountEntities,
  'css-unit-converter-px-to-rem-to-em-to-vw-vh': mountCssUnits,
  'chmod-linux-permissions-calculator': mountChmod,
  'http-status-code-and-mime-type-lookup': mountHttpMime,
  'user-agent-and-browser-capability-inspector': mountUa,
  'html-css-js-minifier': mountMinifier,
  'meta-tag-and-open-graph-previewer': mountMeta,
  'gitignore-and-robots-txt-generator': mountGitignore,
  'qr-barcode-generator': mountQrBarcode,
  'git-command-builder-and-cheatsheet': mountGit,
  'ascii-hex-binary-decimal-converter': mountAscii,
  'big-o-and-data-structure-quick-reference': mountBigO,
  'webhook-and-json-payload-mock-generator': mountMock,
};

export function mountCatD(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-d-${mountSeq}`;
  root.dataset.toolId = id;
  const cleanup = mounter(root, h, uid);
  h.setStatus('Ready — runs entirely on this device. Nothing is uploaded.', 'ok');
  return typeof cleanup === 'function' ? cleanup : () => {};
}
