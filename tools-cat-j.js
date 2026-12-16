// Category J tools (141-150) Networking, Code & Everyday Calculators
// for vorhand.co.uk. Vanilla ES module: no external dependencies, no network
// requests, and no dynamic code execution. Pure functions are DOM-free and
// node-testable; mountCatJ builds the UI. Secrets typed into the JWT tool
// are never stored. QR encoding is shared from tools-qr.js.

import { encodeQr, qrToSvg } from './tools-qr.js?v=1.73.0';

export { encodeQr, qrToSvg };

export const CAT_J_IDS = [
  'subnet-vlan-and-ipv4-wildcard-binary-visualizer',
  'mac-address-vendor-oui-and-format-normalizer',
  'wi-fi-qr-code-and-captive-portal-string-generator',
  'json-schema-and-typescript-zod-interface-generator',
  'jwt-signer-hs256-verifier-client-side',
  'regex-cheatsheet-and-common-pattern-library',
  'battery-charge-time-and-runtime-estimator',
  'brake-stopping-distance-and-speed-converter-mph-to-km-h',
  'cooking-and-recipe-scaler-ingredient-unit-converter',
  'random-team-bracket-and-secret-santa-group-splitter',
];

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const escapeHtmlJ = esc;
const num = (v, label = 'Value') => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a number.`);
  return n;
};
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const round4 = (n) => Math.round((n + Number.EPSILON) * 10000) / 10000;
const fmtSmart = (n) => {
  if (!Number.isFinite(Number(n))) return '—';
  const v = Number(n);
  if (v !== 0 && (Math.abs(v) >= 1e12 || Math.abs(v) < 1e-6)) return v.toExponential(6).replace(/\.?0+e/, 'e');
  return v.toLocaleString('en-GB', { maximumFractionDigits: 10 });
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ================= 141 Subnet / VLAN / IPv4 wildcard visualizer ================= */

export function parseIpv4(str) {
  const s = String(str ?? '').trim();
  const parts = s.split('.');
  if (parts.length !== 4) throw new Error(`Invalid IPv4 address "${s}" — expected four octets, e.g. 192.168.1.10.`);
  return parts.map((p) => {
    if (!/^\d{1,3}$/.test(p)) throw new Error(`Invalid IPv4 octet "${p}" in "${s}".`);
    const n = Number(p);
    if (n > 255) throw new Error(`IPv4 octet ${n} is out of range (0-255).`);
    return n;
  });
}
export function ipv4ToInt(ip) {
  const o = Array.isArray(ip) ? ip : parseIpv4(ip);
  if (o.length !== 4 || o.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    throw new Error('IPv4 octets must be four integers between 0 and 255.');
  }
  return ((o[0] * 256 + o[1]) * 256 + o[2]) * 256 + o[3];
}
export function intToIpv4(value) {
  const n = num(value, 'IPv4 integer');
  if (!Number.isInteger(n) || n < 0 || n > 4294967295) throw new Error('IPv4 integer must be between 0 and 4294967295.');
  return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256,
    Math.floor(n / 256) % 256, n % 256].join('.');
}
const maskIntForCidr = (cidr) => (cidr === 0 ? 0 : (4294967296 - 2 ** (32 - cidr)));
function parseCidr(value, label = 'CIDR prefix') {
  const n = Number(String(value ?? '').trim().replace(/^\//, ''));
  if (!Number.isInteger(n) || n < 0 || n > 32) throw new Error(`${label} must be an integer between 0 and 32.`);
  return n;
}
function ipAndCidrArgs(ip, cidr) {
  let addr = ip; let prefix = cidr;
  if (ip && typeof ip === 'object' && !Array.isArray(ip)) {
    addr = ip.ip ?? ip.address ?? ip.ipv4;
    prefix = ip.cidr ?? ip.prefix ?? ip.prefixLength ?? cidr;
  }
  if (typeof addr === 'string' && addr.includes('/')) {
    const [a, c] = addr.split('/');
    addr = a;
    if (prefix == null) prefix = c;
  }
  if (prefix == null) throw new Error('A CIDR prefix length (0-32) is required, e.g. 192.168.1.10/24.');
  return { octets: parseIpv4(addr), cidr: parseCidr(prefix) };
}
export function isPrivateIpv4(ip) {
  const o = Array.isArray(ip) ? ip : parseIpv4(ip);
  return o[0] === 10 || (o[0] === 172 && o[1] >= 16 && o[1] <= 31) || (o[0] === 192 && o[1] === 168);
}
export function subnetVisualizer(ip, cidr) {
  const { octets, cidr: prefix } = ipAndCidrArgs(ip, cidr);
  const ipInt = ipv4ToInt(octets);
  const maskInt = maskIntForCidr(prefix);
  const wildcardInt = 4294967295 - maskInt;
  const networkInt = ipInt - (ipInt % 2 ** (32 - prefix || 0)) * (prefix === 32 ? 0 : 1);
  const broadcastInt = networkInt + wildcardInt;
  const hostCount = 2 ** (32 - prefix);
  const usableHosts = prefix === 32 ? 1 : prefix === 31 ? 2 : Math.max(0, hostCount - 2);
  const firstInt = prefix >= 31 ? networkInt : networkInt + 1;
  const lastInt = prefix >= 31 ? broadcastInt : broadcastInt - 1;
  const maskOctets = parseIpv4(intToIpv4(maskInt));
  const octetInfo = octets.map((decimal, i) => {
    const networkBits = clamp(prefix - i * 8, 0, 8);
    return {
      decimal,
      binary: decimal.toString(2).padStart(8, '0'),
      maskDecimal: maskOctets[i],
      maskBinary: maskOctets[i].toString(2).padStart(8, '0'),
      networkBits,
      hostBits: 8 - networkBits,
    };
  });
  const notes = [];
  if (prefix === 31) notes.push('/31 point-to-point link (RFC 3021): both addresses are usable, no broadcast address.');
  if (prefix === 32) notes.push('/32 host route: a single address.');
  if (prefix === 0) notes.push('/0 matches every IPv4 address (default route).');
  return {
    ip: octets.join('.'),
    cidr: prefix,
    prefix,
    notation: `${octets.join('.')}/${prefix}`,
    netmask: intToIpv4(maskInt),
    wildcard: intToIpv4(wildcardInt),
    wildcardMask: intToIpv4(wildcardInt),
    network: intToIpv4(networkInt),
    networkAddress: intToIpv4(networkInt),
    broadcast: intToIpv4(broadcastInt),
    broadcastAddress: intToIpv4(broadcastInt),
    firstHost: intToIpv4(firstInt),
    lastHost: intToIpv4(lastInt),
    hostCount,
    totalAddresses: hostCount,
    usableHosts,
    octets: octetInfo,
    binaryIp: octetInfo.map((o) => o.binary).join('.'),
    binaryMask: octetInfo.map((o) => o.maskBinary).join('.'),
    binaryNetwork: parseIpv4(intToIpv4(networkInt)).map((n) => n.toString(2).padStart(8, '0')).join('.'),
    isPrivate: isPrivateIpv4(octets),
    isLoopback: octets[0] === 127,
    isLinkLocal: octets[0] === 169 && octets[1] === 254,
    isMulticast: octets[0] >= 224 && octets[0] <= 239,
    ipClass: octets[0] < 128 ? 'A' : octets[0] < 192 ? 'B' : octets[0] < 224 ? 'C' : octets[0] < 240 ? 'D (multicast)' : 'E (reserved)',
    notes,
  };
}
export function splitSubnets(ip, cidr, newCidr) {
  let addr = ip; let from = cidr; let to = newCidr;
  if (ip && typeof ip === 'object' && !Array.isArray(ip)) {
    addr = ip.ip ?? ip.address; from = ip.cidr ?? ip.prefix; to = ip.newCidr ?? ip.toCidr ?? cidr;
  }
  const base = subnetVisualizer(addr, from);
  const target = parseCidr(to, 'New CIDR prefix');
  if (target < base.cidr) throw new Error(`New prefix /${target} is larger than the original /${base.cidr} — subnets must be the same size or smaller.`);
  const count = 2 ** (target - base.cidr);
  if (count > 256) throw new Error(`Splitting /${base.cidr} into /${target} would create ${count.toLocaleString('en-GB')} subnets — capped at 256 here. Choose a new prefix no more than 8 bits longer.`);
  const size = 2 ** (32 - target);
  const start = ipv4ToInt(base.network);
  return Array.from({ length: count }, (_, i) => {
    const sub = subnetVisualizer(intToIpv4(start + i * size), target);
    return {
      index: i + 1,
      network: sub.network,
      cidr: target,
      prefix: `${sub.network}/${target}`,
      notation: `${sub.network}/${target}`,
      netmask: sub.netmask,
      broadcast: sub.broadcast,
      firstHost: sub.firstHost,
      lastHost: sub.lastHost,
      hostCount: sub.hostCount,
      usableHosts: sub.usableHosts,
    };
  });
}
const PCP_NAMES = ['Best effort (0)', 'Background (1)', 'Excellent effort (2)', 'Critical applications (3)',
  'Video (4)', 'Voice (5)', 'Internetwork control (6)', 'Network control (7)'];
export function vlanCalc(opts = {}, priorityArg, deiArg) {
  const o = (opts && typeof opts === 'object') ? opts : { vlanId: opts, priority: priorityArg, dei: deiArg };
  const vid = Number(o.vlanId ?? o.vid ?? o.id ?? o.vlan);
  const pcp = o.priority ?? o.pcp ?? 0;
  const deiRaw = o.dei ?? o.cfi ?? 0;
  const priority = Number(pcp);
  const dei = deiRaw === true ? 1 : deiRaw === false ? 0 : Number(deiRaw);
  const notes = [];
  let valid = true;
  if (!Number.isInteger(vid) || vid < 0 || vid > 4095) { valid = false; notes.push('VLAN ID must be an integer between 1 and 4094.'); }
  else if (vid === 0) { valid = false; notes.push('VLAN 0 is reserved — it means "priority-tagged, no VLAN" and is not a usable VLAN ID.'); }
  else if (vid === 4095) { valid = false; notes.push('VLAN 4095 is reserved and cannot be assigned.'); }
  if (!Number.isInteger(priority) || priority < 0 || priority > 7) { valid = false; notes.push('Priority (PCP) must be an integer between 0 and 7.'); }
  if (dei !== 0 && dei !== 1) { valid = false; notes.push('DEI must be 0 or 1.'); }
  if (vid === 1) notes.push('VLAN 1 is the default/native VLAN on many switches — avoid using it for user traffic.');
  if (!valid) return { valid, vlanId: vid, vid, priority, pcp: priority, dei, tag: null, tagHex: null, notes };
  const tag = (priority << 13) | (dei << 12) | vid;
  const tagHex = `0x${tag.toString(16).toUpperCase().padStart(4, '0')}`;
  notes.push(`802.1Q tag control information: PCP ${priority} (${PCP_NAMES[priority]}), DEI ${dei}, VID ${vid}.`);
  notes.push('EtherType 0x8100 precedes this 16-bit TCI field in the frame.');
  return {
    valid, vlanId: vid, vid, priority, pcp: priority, pcpName: PCP_NAMES[priority], dei,
    tag, tagHex, tci: tag, tciHex: tagHex,
    binary: tag.toString(2).padStart(16, '0'), notes,
  };
}
export function parseVlanTag(input) {
  let tag;
  if (typeof input === 'number') tag = input;
  else {
    const s = String(input ?? '').trim().toLowerCase().replace(/^0x/, '');
    if (!/^[0-9a-f]{1,4}$/.test(s)) throw new Error('VLAN tag must be a 16-bit value, e.g. 0xA064.');
    tag = parseInt(s, 16);
  }
  if (!Number.isInteger(tag) || tag < 0 || tag > 65535) throw new Error('VLAN tag must be between 0x0000 and 0xFFFF.');
  const pcp = (tag >> 13) & 7;
  const dei = (tag >> 12) & 1;
  const vid = tag & 4095;
  const calc = vlanCalc({ vlanId: vid, priority: pcp, dei });
  return { ...calc, tag, tagHex: `0x${tag.toString(16).toUpperCase().padStart(4, '0')}` };
}

/* ================= 142 MAC address vendor / OUI normalizer ================= */

// Small built-in table of well-known OUIs (first 3 octets). It is NOT the
// full IEEE registry — unknown prefixes are reported as unknown, and a
// locally administered / randomised address will not match a vendor.
export const OUI_TABLE = {
  '00:03:93': 'Apple', '00:0A:27': 'Apple', '00:0A:95': 'Apple', '00:10:FA': 'Apple',
  '00:16:CB': 'Apple', '00:17:F2': 'Apple', '00:19:E3': 'Apple', '00:1B:63': 'Apple',
  '00:1C:B3': 'Apple', '00:1D:4F': 'Apple', '00:1E:52': 'Apple', '00:1E:C2': 'Apple',
  '00:1F:5B': 'Apple', '00:1F:F3': 'Apple', '00:21:E9': 'Apple', '00:22:41': 'Apple',
  '00:23:12': 'Apple', '00:23:32': 'Apple', '00:23:6C': 'Apple', '00:23:DF': 'Apple',
  '00:24:36': 'Apple', '00:25:00': 'Apple', '00:25:4B': 'Apple', '00:25:BC': 'Apple',
  '00:26:08': 'Apple', '00:26:4A': 'Apple', '00:26:B0': 'Apple', '00:26:BB': 'Apple',
  '00:00:F0': 'Samsung', '00:07:AB': 'Samsung', '00:09:18': 'Samsung', '00:0D:AE': 'Samsung',
  '00:12:47': 'Samsung', '00:12:FB': 'Samsung', '00:13:77': 'Samsung', '00:15:99': 'Samsung',
  '00:16:32': 'Samsung', '00:16:6B': 'Samsung', '00:16:DB': 'Samsung', '00:17:C9': 'Samsung',
  '00:17:D5': 'Samsung', '00:18:AF': 'Samsung', '00:1A:8A': 'Samsung', '00:1B:98': 'Samsung',
  '00:1C:43': 'Samsung', '00:1D:25': 'Samsung', '00:1D:F6': 'Samsung', '00:1E:7D': 'Samsung',
  '00:1E:E1': 'Samsung', '00:1F:CC': 'Samsung', '00:1F:CD': 'Samsung', '00:21:19': 'Samsung',
  '00:21:4C': 'Samsung', '00:21:D1': 'Samsung', '00:23:39': 'Samsung', '00:23:99': 'Samsung',
  '00:23:D6': 'Samsung', '00:24:54': 'Samsung', '00:24:90': 'Samsung', '00:24:91': 'Samsung',
  '00:24:E9': 'Samsung', '00:25:38': 'Samsung', '00:25:66': 'Samsung', '00:25:67': 'Samsung',
  '00:02:B3': 'Intel', '00:03:47': 'Intel', '00:04:23': 'Intel', '00:0C:F1': 'Intel',
  '00:0E:0C': 'Intel', '00:11:11': 'Intel', '00:12:F0': 'Intel', '00:13:02': 'Intel',
  '00:13:20': 'Intel', '00:13:E8': 'Intel', '00:14:A4': 'Intel', '00:15:00': 'Intel',
  '00:15:17': 'Intel', '00:16:6F': 'Intel', '00:16:76': 'Intel', '00:16:EA': 'Intel',
  '00:16:EB': 'Intel', '00:18:DE': 'Intel', '00:19:D1': 'Intel', '00:19:D2': 'Intel',
  '00:1B:21': 'Intel', '00:1B:77': 'Intel', '00:1C:C0': 'Intel', '00:1D:E0': 'Intel',
  '00:1D:E1': 'Intel', '00:1E:64': 'Intel', '00:1E:65': 'Intel', '00:1E:67': 'Intel',
  '00:1F:3B': 'Intel', '00:1F:3C': 'Intel', '00:21:5C': 'Intel', '00:21:5D': 'Intel',
  '00:21:6A': 'Intel', '00:21:6B': 'Intel', '00:22:FA': 'Intel', '00:22:FB': 'Intel',
  '00:24:D6': 'Intel', '00:24:D7': 'Intel',
  '00:06:5B': 'Dell', '00:08:74': 'Dell', '00:0B:DB': 'Dell', '00:0D:56': 'Dell',
  '00:0F:1F': 'Dell', '00:11:43': 'Dell', '00:12:3F': 'Dell', '00:13:72': 'Dell',
  '00:14:22': 'Dell', '00:15:C5': 'Dell', '00:18:8B': 'Dell', '00:19:B9': 'Dell',
  '00:1A:A0': 'Dell', '00:1C:23': 'Dell', '00:1D:09': 'Dell', '00:1E:4F': 'Dell',
  '00:1E:C9': 'Dell', '00:21:70': 'Dell', '00:21:9B': 'Dell', '00:22:19': 'Dell',
  '00:23:AE': 'Dell', '00:24:E8': 'Dell', '00:25:64': 'Dell', '00:26:B9': 'Dell',
  '00:01:E6': 'HP', '00:02:A5': 'HP', '00:04:EA': 'HP', '00:08:02': 'HP',
  '00:08:83': 'HP', '00:08:C7': 'HP', '00:0A:57': 'HP', '00:0B:CD': 'HP',
  '00:0D:9D': 'HP', '00:0E:7F': 'HP', '00:0F:20': 'HP', '00:0F:61': 'HP',
  '00:10:83': 'HP', '00:11:0A': 'HP', '00:11:85': 'HP', '00:12:79': 'HP',
  '00:13:21': 'HP', '00:14:38': 'HP', '00:14:C2': 'HP', '00:15:60': 'HP',
  '00:17:08': 'HP', '00:18:71': 'HP', '00:18:FE': 'HP', '00:19:BB': 'HP',
  '00:1A:4B': 'HP', '00:1B:78': 'HP', '00:1C:C4': 'HP', '00:1E:0B': 'HP',
  '00:1F:29': 'HP', '00:21:5A': 'HP', '00:22:64': 'HP', '00:23:7D': 'HP',
  '00:24:81': 'HP', '00:25:B3': 'HP', '00:26:55': 'HP',
  '00:00:0C': 'Cisco', '00:01:42': 'Cisco', '00:01:43': 'Cisco', '00:01:63': 'Cisco',
  '00:01:64': 'Cisco', '00:01:96': 'Cisco', '00:01:97': 'Cisco', '00:01:C7': 'Cisco',
  '00:01:C8': 'Cisco', '00:01:C9': 'Cisco', '00:02:16': 'Cisco', '00:02:17': 'Cisco',
  '00:02:4A': 'Cisco', '00:02:4B': 'Cisco', '00:02:7D': 'Cisco', '00:02:7E': 'Cisco',
  '00:02:B9': 'Cisco', '00:02:BA': 'Cisco', '00:02:FC': 'Cisco', '00:02:FD': 'Cisco',
  '00:03:31': 'Cisco', '00:03:32': 'Cisco', '00:03:6B': 'Cisco', '00:03:6C': 'Cisco',
  '00:03:9F': 'Cisco', '00:03:A0': 'Cisco', '00:03:E3': 'Cisco', '00:03:E4': 'Cisco',
  '00:04:27': 'Cisco', '00:04:28': 'Cisco', '00:04:4D': 'Cisco', '00:04:4E': 'Cisco',
  '00:04:DD': 'Cisco', '00:04:DE': 'Cisco', '00:05:31': 'Cisco', '00:05:32': 'Cisco',
  '00:05:73': 'Cisco', '00:05:74': 'Cisco', '00:05:9A': 'Cisco', '00:05:9B': 'Cisco',
  '00:05:DC': 'Cisco', '00:05:DD': 'Cisco', '00:06:28': 'Cisco', '00:06:29': 'Cisco',
  '00:06:52': 'Cisco', '00:06:53': 'Cisco', '00:06:7C': 'Cisco', '00:06:7D': 'Cisco',
  '00:0A:EB': 'TP-Link', '00:14:78': 'TP-Link', '00:19:E0': 'TP-Link', '00:1D:0F': 'TP-Link',
  '00:21:27': 'TP-Link', '00:23:CD': 'TP-Link', '00:25:86': 'TP-Link', '00:27:19': 'TP-Link',
  '14:CC:20': 'TP-Link', '30:B5:C2': 'TP-Link', '50:C7:BF': 'TP-Link', '54:C8:0F': 'TP-Link',
  '60:E3:27': 'TP-Link', '64:66:B3': 'TP-Link', '64:70:02': 'TP-Link', '74:EA:3A': 'TP-Link',
  '90:F6:52': 'TP-Link', 'A0:F3:C1': 'TP-Link', 'B0:48:7A': 'TP-Link', 'C0:25:E9': 'TP-Link',
  'C4:6E:1F': 'TP-Link', 'D8:07:B6': 'TP-Link', 'E8:DE:27': 'TP-Link', 'EC:08:6B': 'TP-Link',
  'F4:EC:38': 'TP-Link', 'F8:1A:67': 'TP-Link', 'FC:D7:33': 'TP-Link',
  '00:09:5B': 'Netgear', '00:0F:B5': 'Netgear', '00:14:6C': 'Netgear', '00:18:4D': 'Netgear',
  '00:1B:2F': 'Netgear', '00:1E:2A': 'Netgear', '00:1F:33': 'Netgear', '00:22:3F': 'Netgear',
  '00:24:B2': 'Netgear', '00:26:F2': 'Netgear', '20:4E:7F': 'Netgear', '28:C6:8E': 'Netgear',
  '2C:B0:5D': 'Netgear', '30:46:9A': 'Netgear', '44:94:FC': 'Netgear', '4C:60:DE': 'Netgear',
  '6C:B0:CE': 'Netgear', '84:1B:5E': 'Netgear', '9C:3D:CF': 'Netgear', 'A0:40:A0': 'Netgear',
  'A0:63:91': 'Netgear', 'B0:39:56': 'Netgear', 'C0:3F:0E': 'Netgear', 'C4:04:15': 'Netgear',
  'E0:46:9A': 'Netgear', 'E0:91:F5': 'Netgear',
  '00:1A:11': 'Google', '3C:5A:B4': 'Google', '54:60:09': 'Google', '94:EB:2C': 'Google',
  'A4:77:33': 'Google', 'F4:F5:D8': 'Google', 'F4:F5:E8': 'Google', '18:B4:30': 'Nest Labs (Google)',
  '00:FC:8B': 'Amazon', '0C:47:C9': 'Amazon', '10:AE:60': 'Amazon', '34:D2:70': 'Amazon',
  '38:F7:3D': 'Amazon', '40:B4:CD': 'Amazon', '44:65:0D': 'Amazon', '4C:EF:C0': 'Amazon',
  '50:F5:DA': 'Amazon', '68:37:E9': 'Amazon', '6C:56:97': 'Amazon', '74:75:48': 'Amazon',
  '84:D6:D0': 'Amazon', 'A0:02:DC': 'Amazon', 'AC:63:BE': 'Amazon', 'B4:7C:9C': 'Amazon',
  'F0:27:2D': 'Amazon', 'FC:65:DE': 'Amazon', 'FC:A1:83': 'Amazon',
  'B8:27:EB': 'Raspberry Pi Foundation', 'DC:A6:32': 'Raspberry Pi Trading',
  'E4:5F:01': 'Raspberry Pi Trading', '28:CD:C1': 'Raspberry Pi Trading',
  'D8:3A:DD': 'Raspberry Pi Trading', '2C:CF:67': 'Raspberry Pi Trading',
  '00:05:69': 'VMware', '00:0C:29': 'VMware', '00:1C:14': 'VMware', '00:50:56': 'VMware',
  '00:03:FF': 'Microsoft', '00:0D:3A': 'Microsoft', '00:12:5A': 'Microsoft', '00:15:5D': 'Microsoft',
  '00:17:FA': 'Microsoft', '00:1D:D8': 'Microsoft', '00:22:48': 'Microsoft', '00:25:AE': 'Microsoft',
  '28:18:78': 'Microsoft', '3C:83:75': 'Microsoft', '7C:1E:52': 'Microsoft', '98:5F:D3': 'Microsoft',
  '00:01:4A': 'Sony', '00:02:5B': 'Sony', '00:04:1F': 'Sony', '00:0A:D9': 'Sony',
  '00:0E:07': 'Sony', '00:11:A9': 'Sony', '00:12:1A': 'Sony', '00:13:A9': 'Sony',
  '00:15:C1': 'Sony', '00:16:20': 'Sony', '00:16:B8': 'Sony', '00:18:13': 'Sony',
  '00:19:63': 'Sony', '00:19:C5': 'Sony', '00:1A:80': 'Sony', '00:1B:59': 'Sony',
  '00:1C:A4': 'Sony', '00:1D:BA': 'Sony', '00:1D:0D': 'Sony', '00:1E:45': 'Sony',
  '00:1F:A7': 'Sony', '00:21:9E': 'Sony', '00:22:98': 'Sony', '00:23:06': 'Sony',
  '00:23:45': 'Sony', '00:24:BE': 'Sony', '00:25:59': 'Sony', '00:26:43': 'Sony',
  '00:1C:62': 'LG Electronics', '00:1E:75': 'LG Electronics', '00:1F:6B': 'LG Electronics',
  '00:21:FB': 'LG Electronics', '00:22:A9': 'LG Electronics', '00:24:83': 'LG Electronics',
  '00:25:E5': 'LG Electronics', '00:26:E2': 'LG Electronics', '10:68:3F': 'LG Electronics',
  '2C:54:CF': 'LG Electronics', '34:4D:F7': 'LG Electronics', '40:2B:A1': 'LG Electronics',
  '58:A2:B5': 'LG Electronics', '64:99:5D': 'LG Electronics', '6C:D6:8A': 'LG Electronics',
  '74:A7:22': 'LG Electronics', '8C:3A:E3': 'LG Electronics', 'A8:16:B2': 'LG Electronics',
  'B4:E6:2D': 'LG Electronics', 'C0:41:F6': 'LG Electronics', 'CC:2D:8C': 'LG Electronics',
  'E8:5B:5B': 'LG Electronics',
  '00:18:82': 'Huawei', '00:1E:10': 'Huawei', '00:22:A1': 'Huawei', '00:25:68': 'Huawei',
  '00:25:9E': 'Huawei', '00:46:4B': 'Huawei', '04:BD:70': 'Huawei', '08:19:A6': 'Huawei',
  '0C:96:BF': 'Huawei', '10:1B:54': 'Huawei', '14:6E:4A': 'Huawei', '18:C5:8A': 'Huawei',
  '1C:8E:5C': 'Huawei', '20:08:ED': 'Huawei', '20:2B:C1': 'Huawei', '24:09:95': 'Huawei',
  '28:31:52': 'Huawei', '28:6E:D4': 'Huawei', '2C:AB:00': 'Huawei', '30:74:96': 'Huawei',
  '34:6B:D3': 'Huawei', '38:BC:1A': 'Huawei', '3C:DF:BD': 'Huawei', '40:4D:8E': 'Huawei',
  '48:46:FB': 'Huawei', '4C:1F:CC': 'Huawei', '54:89:98': 'Huawei', '5C:7D:5E': 'Huawei',
  '60:DE:44': 'Huawei', '64:3E:8C': 'Huawei', '68:A0:F6': 'Huawei', '6C:8D:C1': 'Huawei',
  '70:72:3C': 'Huawei', '74:A5:28': 'Huawei', '78:1D:BA': 'Huawei', '7C:60:97': 'Huawei',
  '80:71:1F': 'Huawei', '84:A8:E4': 'Huawei', '88:53:D4': 'Huawei', '8C:34:FD': 'Huawei',
  '90:17:AC': 'Huawei', '94:04:9C': 'Huawei', '98:E7:F4': 'Huawei', '9C:28:EF': 'Huawei',
  'A0:8C:FD': 'Huawei', 'A4:99:47': 'Huawei', 'AC:E2:15': 'Huawei', 'B0:E5:ED': 'Huawei',
  'B4:30:52': 'Huawei', 'B8:BC:1B': 'Huawei', 'BC:25:E0': 'Huawei', 'C0:70:09': 'Huawei',
  'C4:47:3F': 'Huawei', 'C8:14:51': 'Huawei', 'CC:A2:23': 'Huawei', 'D0:7A:B5': 'Huawei',
  'D4:6E:5C': 'Huawei', 'D8:49:0B': 'Huawei', 'DC:D2:FC': 'Huawei', 'E0:24:7F': 'Huawei',
  'E4:68:A3': 'Huawei', 'E8:CD:2D': 'Huawei', 'EC:23:3D': 'Huawei', 'F0:98:38': 'Huawei',
  'F4:55:9C': 'Huawei', 'F4:C7:14': 'Huawei', 'F8:01:13': 'Huawei', 'FC:48:EF': 'Huawei',
  '34:CE:00': 'Xiaomi', '38:A4:ED': 'Xiaomi', '50:8F:4C': 'Xiaomi', '58:44:98': 'Xiaomi',
  '64:09:80': 'Xiaomi', '64:B4:73': 'Xiaomi', '68:DF:DD': 'Xiaomi', '74:23:44': 'Xiaomi',
  '78:11:DC': 'Xiaomi', '7C:1D:D9': 'Xiaomi', '8C:BE:BE': 'Xiaomi', '98:FA:E3': 'Xiaomi',
  'A0:86:C6': 'Xiaomi', 'AC:F7:F3': 'Xiaomi', 'B0:E2:35': 'Xiaomi', 'C4:0B:CB': 'Xiaomi',
  'D4:97:0B': 'Xiaomi', 'F0:B4:29': 'Xiaomi', 'FC:64:BA': 'Xiaomi',
  '00:0C:6E': 'ASUS', '00:11:2F': 'ASUS', '00:13:D4': 'ASUS', '00:15:F2': 'ASUS',
  '00:17:31': 'ASUS', '00:18:F3': 'ASUS', '00:1A:92': 'ASUS', '00:1B:FC': 'ASUS',
  '00:1D:60': 'ASUS', '00:1E:8C': 'ASUS', '00:1F:C6': 'ASUS', '00:22:15': 'ASUS',
  '00:23:54': 'ASUS', '00:24:8C': 'ASUS', '00:26:18': 'ASUS', '08:60:6E': 'ASUS',
  '10:BF:48': 'ASUS', '14:DA:E9': 'ASUS', '1C:87:2C': 'ASUS', '2C:56:DC': 'ASUS',
  '30:85:A9': 'ASUS', '38:D5:47': 'ASUS', '40:16:7E': 'ASUS', '4C:ED:FB': 'ASUS',
  '50:46:5D': 'ASUS', '54:04:A6': 'ASUS', '60:45:CB': 'ASUS', '70:8B:CD': 'ASUS',
  '74:D0:2B': 'ASUS', '78:24:AF': 'ASUS', '8C:AA:B5': 'ASUS', '90:E6:BA': 'ASUS',
  'AC:22:0B': 'ASUS', 'B8:6B:23': 'ASUS', 'BC:AE:C5': 'ASUS', 'C8:60:00': 'ASUS',
  'D0:50:99': 'ASUS', 'E0:3F:49': 'ASUS', 'F0:79:59': 'ASUS',
  '00:06:1B': 'Lenovo', '00:12:FE': 'Lenovo', '00:16:D3': 'Lenovo', '00:18:8D': 'Lenovo',
  '00:1B:38': 'Lenovo', '00:1C:25': 'Lenovo', '00:1E:37': 'Lenovo', '00:1F:16': 'Lenovo',
  '00:21:86': 'Lenovo', '00:22:68': 'Lenovo', '00:23:18': 'Lenovo', '00:24:7E': 'Lenovo',
  '00:26:2D': 'Lenovo', '28:D2:44': 'Lenovo', '3C:97:0E': 'Lenovo', '54:EE:75': 'Lenovo',
  '68:F7:28': 'Lenovo', '7C:5C:F8': 'Lenovo', '8C:16:45': 'Lenovo', '98:EE:CB': 'Lenovo',
  'A4:4E:31': 'Lenovo', 'B8:88:E3': 'Lenovo', 'C8:5B:76': 'Lenovo', 'E0:DB:55': 'Lenovo',
  'F0:DE:F1': 'Lenovo',
  '00:15:6D': 'Ubiquiti', '00:27:22': 'Ubiquiti', '04:18:D6': 'Ubiquiti', '18:E8:29': 'Ubiquiti',
  '24:A4:3C': 'Ubiquiti', '44:D9:E7': 'Ubiquiti', '68:D7:9A': 'Ubiquiti', '74:83:C2': 'Ubiquiti',
  '78:8A:20': 'Ubiquiti', '80:2A:A8': 'Ubiquiti', 'AC:8B:A9': 'Ubiquiti', 'B4:FB:E4': 'Ubiquiti',
  'DC:9F:DB': 'Ubiquiti', 'E0:63:DA': 'Ubiquiti', 'F0:9F:C2': 'Ubiquiti', 'FC:EC:DA': 'Ubiquiti',
  '00:05:5D': 'D-Link', '00:0D:88': 'D-Link', '00:0F:3D': 'D-Link', '00:11:95': 'D-Link',
  '00:13:46': 'D-Link', '00:15:E9': 'D-Link', '00:17:9A': 'D-Link', '00:19:5B': 'D-Link',
  '00:1B:11': 'D-Link', '00:1C:F0': 'D-Link', '00:1E:58': 'D-Link', '00:21:91': 'D-Link',
  '00:22:B0': 'D-Link', '00:24:01': 'D-Link', '00:26:5A': 'D-Link', '14:D6:4D': 'D-Link',
  '1C:7E:E5': 'D-Link', '28:10:7B': 'D-Link', '34:08:04': 'D-Link', '5C:D9:98': 'D-Link',
  '78:54:2E': 'D-Link', '84:C9:B2': 'D-Link', 'A0:AB:1B': 'D-Link', 'B8:A3:86': 'D-Link',
  'C0:A0:BB': 'D-Link', 'C8:BE:19': 'D-Link', 'CC:B2:55': 'D-Link', 'E8:CC:18': 'D-Link',
  'F0:7D:68': 'D-Link', 'FC:75:16': 'D-Link',
  '00:E0:4C': 'Realtek', '00:10:18': 'Broadcom', '00:90:4C': 'Broadcom (Epigram)',
  '24:0A:C4': 'Espressif', '24:6F:28': 'Espressif', '30:AE:A4': 'Espressif', '3C:71:BF': 'Espressif',
  '54:5A:A6': 'Espressif', '5C:CF:7F': 'Espressif', '60:01:94': 'Espressif', '68:C6:3A': 'Espressif',
  '7C:9E:BD': 'Espressif', '80:7D:3A': 'Espressif', '84:0D:8E': 'Espressif', '84:F3:EB': 'Espressif',
  '90:97:D5': 'Espressif', '94:B9:7E': 'Espressif', 'A4:CF:12': 'Espressif', 'AC:67:B2': 'Espressif',
  'BC:DD:C2': 'Espressif', 'C4:4F:33': 'Espressif', 'CC:50:E3': 'Espressif', 'D8:A0:1D': 'Espressif',
  'DC:4F:22': 'Espressif', 'E8:68:E7': 'Espressif', 'EC:FA:BC': 'Espressif', 'F0:08:D1': 'Espressif',
  'F4:CF:A2': 'Espressif', 'FC:F5:C4': 'Espressif',
  '00:1C:42': 'Parallels', '08:00:27': 'Oracle VirtualBox', '00:16:3E': 'Xen',
  '52:54:00': 'QEMU/KVM (locally administered range)',
  '00:09:BF': 'Nintendo', '00:16:56': 'Nintendo', '00:17:AB': 'Nintendo', '00:19:FD': 'Nintendo',
  '00:1A:E9': 'Nintendo', '00:1B:7A': 'Nintendo', '00:1C:BE': 'Nintendo', '00:1E:35': 'Nintendo',
  '00:1F:32': 'Nintendo', '00:21:47': 'Nintendo', '00:22:4C': 'Nintendo', '00:22:D7': 'Nintendo',
  '00:23:31': 'Nintendo', '00:23:CC': 'Nintendo', '00:24:1E': 'Nintendo', '00:24:44': 'Nintendo',
  '00:24:F3': 'Nintendo', '00:25:A0': 'Nintendo', '00:26:59': 'Nintendo', '34:AF:2C': 'Nintendo',
  '40:D2:8A': 'Nintendo', '58:BD:A3': 'Nintendo', '7C:BB:8A': 'Nintendo', '8C:CD:E8': 'Nintendo',
  '98:B6:E9': 'Nintendo', 'A4:C0:E1': 'Nintendo', 'B8:AE:6E': 'Nintendo', 'CC:FB:65': 'Nintendo',
  'D8:6B:F7': 'Nintendo', 'E0:0C:7F': 'Nintendo', 'E8:4E:CE': 'Nintendo',
};
function macHexOnly(str) {
  const s = String(str ?? '').trim();
  const hex = s.replace(/[:\-.\s]/g, '');
  if (!/^[0-9a-fA-F]+$/.test(hex)) throw new Error(`Invalid MAC address "${s}" — hex digits and : - . separators only.`);
  return hex.toLowerCase();
}
export function lookupOui(macOrOui) {
  try {
    const hex = macHexOnly(macOrOui);
    if (hex.length < 6) return null;
    const oui = [0, 2, 4].map((i) => hex.slice(i, i + 2).toUpperCase()).join(':');
    return OUI_TABLE[oui] ?? null;
  } catch { return null; }
}
export function parseMac(str) {
  const hex = macHexOnly(str);
  if (hex.length !== 12) {
    throw new Error(`MAC address must be 12 hex digits (6 bytes); got ${hex.length} hex digit${hex.length === 1 ? '' : 's'}.`);
  }
  const bytes = Array.from({ length: 6 }, (_, i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16));
  const pairs = bytes.map((b) => b.toString(16).padStart(2, '0'));
  const oui = pairs.slice(0, 3).join(':').toUpperCase();
  const vendor = OUI_TABLE[oui] ?? null;
  const isBroadcast = bytes.every((b) => b === 255);
  const isMulticast = (bytes[0] & 1) === 1;
  const isLocallyAdministered = (bytes[0] & 2) === 2;
  return {
    bytes,
    hex,
    oui,
    ouiPlain: hex.slice(0, 6),
    formats: {
      colon: pairs.join(':'),
      dash: pairs.join('-'),
      cisco: [hex.slice(0, 4), hex.slice(4, 8), hex.slice(8, 12)].join('.'),
      plain: hex,
      upperColon: pairs.join(':').toUpperCase(),
      upperDash: pairs.join('-').toUpperCase(),
      upperPlain: hex.toUpperCase(),
    },
    isMulticast,
    isLocallyAdministered,
    isUniversallyAdministered: !isLocallyAdministered,
    isBroadcast,
    isUnicast: !isMulticast,
    vendor: vendor ?? 'Unknown vendor (not in local table)',
    vendorKnown: vendor != null,
    notes: [
      isBroadcast ? 'Broadcast address — sent to every device on the segment.'
        : isMulticast ? 'Multicast address (least-significant bit of first octet is 1).'
          : 'Unicast address (least-significant bit of first octet is 0).',
      isLocallyAdministered
        ? 'Locally administered (second bit of first octet is 1) — often a randomised/privacy MAC, so the OUI will not identify a vendor.'
        : 'Universally administered — the first 3 octets are the vendor OUI.',
    ],
  };
}
export function randomMac({ locallyAdministered = true, multicast = false, randFn } = {}) {
  const bytes = new Uint8Array(6);
  if (typeof randFn === 'function') {
    for (let i = 0; i < 6; i += 1) bytes[i] = Math.floor(clamp(randFn(), 0, 0.999999) * 256);
  } else if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < 6; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  bytes[0] = (bytes[0] & 0xfc) | (multicast ? 1 : 0) | (locallyAdministered ? 2 : 0);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(':');
}

/* ================= 143 Wi-Fi QR / captive-portal string ================= */

const wifiEscape = (v) => String(v ?? '').replace(/([\\;,:"])/g, '\\$1');
export function wifiQrPayload(opts = {}) {
  const o = opts || {};
  const ssid = String(o.ssid ?? o.network ?? o.name ?? '');
  const password = String(o.password ?? o.pass ?? o.key ?? '');
  let security = String(o.security ?? o.type ?? o.auth ?? 'WPA').trim().toUpperCase();
  const hidden = Boolean(o.hidden ?? o.isHidden ?? false);
  if (!ssid) throw new Error('SSID (network name) is required.');
  if (new TextEncoder().encode(ssid).length > 32) throw new Error('SSID must be at most 32 bytes.');
  if (security === 'WPA2' || security === 'WPA3' || security === 'WPA2/WPA3' || security === 'WPA/WPA2') security = 'WPA';
  if (security === 'NONE' || security === 'OPEN' || security === '') security = 'nopass';
  if (security === 'NOPASS') security = 'nopass';
  if (!['WPA', 'WEP', 'nopass'].includes(security)) {
    throw new Error(`Unsupported Wi-Fi security "${o.security}". Use WPA (covers WPA2/WPA3 in QR codes), WEP, or nopass for an open network.`);
  }
  if (security === 'WPA' && (password.length < 8 || password.length > 63)) {
    throw new Error('WPA/WPA2/WPA3 passphrase must be 8-63 characters.');
  }
  if (security === 'WEP') {
    const okAscii = [5, 13].includes(password.length);
    const okHex = [10, 26].includes(password.length) && /^[0-9a-fA-F]+$/.test(password);
    if (!okAscii && !okHex) throw new Error('WEP key must be 5 or 13 ASCII characters, or 10 or 26 hex digits.');
  }
  let payload = `WIFI:T:${security};S:${wifiEscape(ssid)};`;
  if (security !== 'nopass') payload += `P:${wifiEscape(password)};`;
  if (hidden) payload += 'H:true;';
  return `${payload};`;
}
export const captivePortalString = (opts = {}) => wifiQrPayload(opts);
export function wifiCardText(opts = {}) {
  const o = opts || {};
  const securityRaw = String(o.security ?? 'WPA');
  const lines = [
    'Wi-Fi network',
    `Network (SSID): ${o.ssid ?? ''}`,
    `Security: ${securityRaw}${/^wpa3$/i.test(securityRaw) ? ' (encoded as WPA in the QR code, per the Wi-Fi QR spec)' : ''}`,
  ];
  if (!/^(nopass|none|open)$/i.test(securityRaw)) lines.push(`Password: ${o.password ?? ''}`);
  if (o.hidden) lines.push('Hidden network: yes — enter the SSID manually if it does not appear.');
  lines.push('', 'Scan the QR code with your phone camera to join automatically.', '', wifiQrPayload(o));
  return lines.join('\n');
}

/* ================= 144 JSON -> TypeScript / Zod / Python / JSON Schema ================= */

const pascalCase = (s) => {
  const parts = String(s ?? '').split(/[^a-zA-Z0-9]+/).filter(Boolean);
  let out = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
  if (!out) out = 'Value';
  if (/^\d/.test(out)) out = `N${out}`;
  return out;
};
const singular = (s) => {
  const w = String(s);
  if (/ies$/i.test(w) && w.length > 3) return `${w.slice(0, -3)}y`;
  if (/(ses|xes|zes|ches|shes)$/i.test(w)) return w.slice(0, -2);
  if (/s$/i.test(w) && !/ss$/i.test(w) && w.length > 1) return w.slice(0, -1);
  return w;
};
const isIdent = (s) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(s);
const isPyIdent = (s) => /^[A-Za-z_][A-Za-z0-9_]*$/.test(s);

// Schema node: {type:'string'|'integer'|'number'|'boolean'|'null'|'unknown'}
// | {type:'object', props:Map<key,{node,count}>, total} | {type:'array', items}
// | {type:'union', options:[node]}
function inferNode(value) {
  if (value === null) return { type: 'null' };
  if (Array.isArray(value)) {
    let items = null;
    for (const item of value) items = items ? mergeNodes(items, inferNode(item)) : inferNode(item);
    return { type: 'array', items };
  }
  switch (typeof value) {
    case 'string': return { type: 'string' };
    case 'boolean': return { type: 'boolean' };
    case 'number': return { type: Number.isInteger(value) ? 'integer' : 'number' };
    case 'object': {
      const props = new Map();
      for (const [k, v] of Object.entries(value)) props.set(k, { node: inferNode(v), count: 1 });
      return { type: 'object', props, total: 1 };
    }
    default: return { type: 'unknown' };
  }
}
function mergeNodes(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a.type === 'unknown') return b;
  if (b.type === 'unknown') return a;
  if (a.type === b.type) {
    if (a.type === 'object') {
      const props = new Map();
      for (const [k, p] of a.props) props.set(k, { node: p.node, count: p.count });
      for (const [k, p] of b.props) {
        const existing = props.get(k);
        if (existing) { existing.node = mergeNodes(existing.node, p.node); existing.count += p.count; }
        else props.set(k, { node: p.node, count: p.count });
      }
      return { type: 'object', props, total: a.total + b.total };
    }
    if (a.type === 'array') {
      return { type: 'array', items: a.items && b.items ? mergeNodes(a.items, b.items) : (a.items || b.items) };
    }
    return a;
  }
  if ((a.type === 'integer' && b.type === 'number') || (a.type === 'number' && b.type === 'integer')) {
    return { type: 'number' };
  }
  const options = [];
  const push = (node) => {
    if (node.type === 'union') { node.options.forEach(push); return; }
    const idx = options.findIndex((o) => o.type === node.type
      || (o.type === 'integer' && node.type === 'number') || (o.type === 'number' && node.type === 'integer'));
    if (idx >= 0) options[idx] = mergeNodes(options[idx], node);
    else options.push(node);
  };
  push(a); push(b);
  return options.length === 1 ? options[0] : { type: 'union', options };
}
function nodeToJsonSchema(node) {
  if (!node) return {};
  switch (node.type) {
    case 'string': return { type: 'string' };
    case 'integer': return { type: 'integer' };
    case 'number': return { type: 'number' };
    case 'boolean': return { type: 'boolean' };
    case 'null': return { type: 'null' };
    case 'array': return { type: 'array', items: node.items ? nodeToJsonSchema(node.items) : {} };
    case 'object': {
      const properties = {};
      const required = [];
      for (const [k, p] of node.props) {
        properties[k] = nodeToJsonSchema(p.node);
        if (p.count >= node.total) required.push(k);
      }
      const schema = { type: 'object', properties, additionalProperties: false };
      if (required.length) schema.required = required;
      return schema;
    }
    case 'union': return { anyOf: node.options.map(nodeToJsonSchema) };
    default: return {};
  }
}
export function jsonSchemaFor(value) {
  const v = typeof value === 'string' ? parseJsonSample(value) : value;
  return nodeToJsonSchema(inferNode(v));
}
function parseJsonSample(text) {
  try { return JSON.parse(text); } catch (e) { throw new Error(`Invalid JSON: ${e.message}`); }
}

// Collect named object types (post-order: nested first) for TS/Python.
function collectTypes(rootNode, rootName) {
  const named = new Map(); // node -> name
  const used = new Set();
  // Non-object roots get a type alias with the root name, so nested object
  // interfaces must not claim it too (e.g. interface RowItem + type Row).
  const reserveRoot = rootNode.type !== 'object';
  if (reserveRoot) used.add(rootName);
  const order = [];
  const claim = (base) => {
    let name = base; let i = 2;
    while (used.has(name)) { name = `${base}${i}`; i += 1; }
    used.add(name);
    return name;
  };
  const visit = (node, suggested) => {
    if (!node) return;
    if (node.type === 'object') {
      for (const [k, p] of node.props) visit(p.node, pascalCase(k));
      if (!named.has(node)) {
        named.set(node, claim(pascalCase(suggested)));
        order.push(node);
      }
    } else if (node.type === 'array') {
      visit(node.items, reserveRoot && suggested === rootName ? `${rootName}Item` : singular(suggested));
    }
    else if (node.type === 'union') node.options.forEach((o) => visit(o, suggested));
  };
  visit(rootNode, rootName);
  return { named, order };
}
function tsType(node, named) {
  if (!node) return 'unknown';
  switch (node.type) {
    case 'string': return 'string';
    case 'integer': case 'number': return 'number';
    case 'boolean': return 'boolean';
    case 'null': return 'null';
    case 'array': {
      const inner = tsType(node.items, named);
      return node.items?.type === 'union' ? `(${inner})[]` : `${inner}[]`;
    }
    case 'object': return named.get(node) || 'Record<string, unknown>';
    case 'union': return node.options.map((o) => tsType(o, named)).join(' | ');
    default: return 'unknown';
  }
}
function zodType(node) {
  if (!node) return 'z.unknown()';
  switch (node.type) {
    case 'string': return 'z.string()';
    case 'integer': return 'z.number().int()';
    case 'number': return 'z.number()';
    case 'boolean': return 'z.boolean()';
    case 'null': return 'z.null()';
    case 'array': return `z.array(${zodType(node.items)})`;
    case 'object': {
      const lines = [...node.props.entries()].map(([k, p]) => {
        const key = isIdent(k) ? k : JSON.stringify(k);
        return `  ${key}: ${zodType(p.node).replace(/\n/g, '\n  ')}${p.count < node.total ? '.optional()' : ''},`;
      });
      return lines.length ? `z.object({\n${lines.join('\n')}\n})` : 'z.object({})';
    }
    case 'union': return `z.union([${node.options.map(zodType).join(', ')}])`;
    default: return 'z.unknown()';
  }
}
function pyType(node, named) {
  if (!node) return 'Any';
  switch (node.type) {
    case 'string': return 'str';
    case 'integer': return 'int';
    case 'number': return 'float';
    case 'boolean': return 'bool';
    case 'null': return 'None';
    case 'array': return `list[${pyType(node.items, named)}]`;
    case 'object': return named.get(node) || 'dict[str, Any]';
    case 'union': return node.options.map((o) => pyType(o, named)).join(' | ');
    default: return 'Any';
  }
}
export function generateTypes(sample, { rootName = 'Root' } = {}) {
  const value = typeof sample === 'string' ? parseJsonSample(sample) : sample;
  if (value === undefined) throw new Error('Provide a JSON sample to infer types from.');
  const root = pascalCase(rootName || 'Root');
  const node = inferNode(value);
  const { named, order } = collectTypes(node, root);

  // TypeScript
  const tsBlocks = order.map((obj) => {
    const lines = [...obj.props.entries()].map(([k, p]) => {
      const key = isIdent(k) ? k : JSON.stringify(k);
      return `  ${key}${p.count < obj.total ? '?' : ''}: ${tsType(p.node, named)};`;
    });
    return `export interface ${named.get(obj)} {\n${lines.join('\n')}${lines.length ? '\n' : ''}}`;
  });
  if (node.type !== 'object') tsBlocks.push(`export type ${root} = ${tsType(node, named)};`);
  const typescript = tsBlocks.join('\n\n');

  // Zod
  const schemaVar = `${root.charAt(0).toLowerCase()}${root.slice(1)}Schema`;
  const zod = `import { z } from "zod";\n\nexport const ${schemaVar} = ${zodType(node)};\n\nexport type ${root} = z.infer<typeof ${schemaVar}>;`;

  // Python dataclasses (optional fields get defaults and sort last)
  const pyBlocks = order.map((obj) => {
    const name = named.get(obj);
    const entries = [...obj.props.entries()]
      .sort((a, b) => Number(a[1].count < obj.total) - Number(b[1].count < obj.total));
    const lines = entries.map(([k, p]) => {
      const t = pyType(p.node, named);
      const field = isPyIdent(k) ? k : k.replace(/[^A-Za-z0-9_]/g, '_');
      const note = field !== k ? `  # JSON key: ${JSON.stringify(k)}` : '';
      return p.count < obj.total
        ? `    ${field}: ${t} | None = None${note}`
        : `    ${field}: ${t}${note}`;
    });
    return `@dataclass\nclass ${name}:\n${lines.length ? lines.join('\n') : '    pass'}`;
  });
  if (node.type !== 'object') pyBlocks.push(`${root} = ${pyType(node, named)}`);
  const python = 'from dataclasses import dataclass, field\nfrom typing import Any, Optional\n\n\n' + pyBlocks.join('\n\n\n');

  const jsonSchema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: root,
    ...nodeToJsonSchema(node),
  };
  return {
    typescript, zod, python, jsonSchema,
    jsonSchemaText: JSON.stringify(jsonSchema, null, 2),
    rootName: root,
  };
}

/* ================= 145 JWT signer / verifier (HS256, client-side) ================= */

export function base64UrlEncode(input) {
  let bytes;
  if (typeof input === 'string') bytes = new TextEncoder().encode(input);
  else if (input instanceof Uint8Array) bytes = input;
  else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input);
  else if (Array.isArray(input)) bytes = Uint8Array.from(input);
  else throw new Error('base64UrlEncode expects a string or bytes.');
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function base64UrlDecode(input) {
  const s = String(input ?? '').trim().replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw new Error('Invalid base64url data.');
  const padded = s + '='.repeat((4 - (s.length % 4)) % 4);
  let bin;
  try { bin = atob(padded); } catch { throw new Error('Invalid base64url data.'); }
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
export const base64UrlDecodeToString = (input) => new TextDecoder().decode(base64UrlDecode(input));
function secretBytes(secret) {
  if (typeof secret === 'string') {
    if (!secret) throw new Error('A secret is required to sign/verify HS256 tokens.');
    return new TextEncoder().encode(secret);
  }
  if (secret instanceof Uint8Array && secret.length) return secret;
  throw new Error('A secret is required to sign/verify HS256 tokens.');
}
async function hmacSha256(secret, dataString) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('WebCrypto is not available in this browser/context, so HS256 signing cannot run.');
  const key = await subtle.importKey('raw', secretBytes(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await subtle.sign('HMAC', key, new TextEncoder().encode(dataString));
  return new Uint8Array(sig);
}
export async function signJwtHS256({ header, payload, secret } = {}) {
  const hdr = header ?? { alg: 'HS256', typ: 'JWT' };
  if (typeof hdr !== 'object' || Array.isArray(hdr)) throw new Error('JWT header must be a JSON object.');
  if (hdr.alg && hdr.alg !== 'HS256') throw new Error(`This tool only signs HS256 tokens (header alg was "${hdr.alg}").`);
  if (payload == null || typeof payload !== 'object') throw new Error('JWT payload must be a JSON object.');
  const signingInput = `${base64UrlEncode(JSON.stringify(hdr))}.${base64UrlEncode(JSON.stringify(payload))}`;
  const signature = await hmacSha256(secret, signingInput);
  return `${signingInput}.${base64UrlEncode(signature)}`;
}
export async function verifyJwtHS256(token, secret, { nowSeconds } = {}) {
  const fail = (error, extra = {}) => ({
    valid: false, header: null, payload: null, expired: false, expiresAt: null, error, ...extra,
  });
  const parts = String(token ?? '').trim().split('.');
  if (parts.length !== 3) return fail('A JWT must have three dot-separated parts (header.payload.signature).');
  let header; let payload;
  try { header = JSON.parse(base64UrlDecodeToString(parts[0])); } catch { return fail('Could not decode the JWT header as JSON.'); }
  try { payload = JSON.parse(base64UrlDecodeToString(parts[1])); } catch { return fail('Could not decode the JWT payload as JSON.', { header }); }
  if (header.alg !== 'HS256') {
    return fail(`Unsupported alg "${header.alg ?? '(missing)'}" — this tool verifies HS256 only.`, { header, payload });
  }
  let expected;
  try { expected = await hmacSha256(secret, `${parts[0]}.${parts[1]}`); }
  catch (e) { return fail(e.message, { header, payload }); }
  let actual;
  try { actual = base64UrlDecode(parts[2]); } catch { return fail('Signature is not valid base64url.', { header, payload }); }
  let diff = actual.length ^ expected.length;
  for (let i = 0; i < Math.min(actual.length, expected.length); i += 1) diff |= actual[i] ^ expected[i];
  const signatureValid = diff === 0;
  const now = nowSeconds ?? Math.floor(Date.now() / 1000);
  const exp = typeof payload.exp === 'number' ? payload.exp : null;
  const expired = exp != null && now >= exp;
  const notYetValid = typeof payload.nbf === 'number' && now < payload.nbf;
  const expiresAt = exp != null ? new Date(exp * 1000).toISOString() : null;
  if (!signatureValid) return { valid: false, header, payload, expired, expiresAt, exp, error: 'Signature does not match — wrong secret or the token was tampered with.' };
  if (expired) return { valid: false, header, payload, expired: true, expiresAt, exp, error: `Token expired at ${expiresAt}.` };
  if (notYetValid) return { valid: false, header, payload, expired, expiresAt, exp, error: 'Token is not valid yet (nbf is in the future).' };
  return { valid: true, header, payload, expired: false, expiresAt, exp, error: null };
}
export function decodeJwt(token) {
  const parts = String(token ?? '').trim().split('.');
  if (parts.length !== 3) throw new Error('A JWT must have three dot-separated parts.');
  return {
    header: JSON.parse(base64UrlDecodeToString(parts[0])),
    payload: JSON.parse(base64UrlDecodeToString(parts[1])),
    signature: parts[2],
  };
}

/* ================= 146 Regex cheatsheet / pattern library ================= */

export const REGEX_LIBRARY = [
  { name: 'Email address', category: 'Validation', pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$', flags: '', description: 'Pragmatic email check (not full RFC 5322).', example: 'jane.doe@example.co.uk', shouldMatch: ['a@b.co', 'first+tag@mail.example.com'], shouldNotMatch: ['no-at-sign.com', 'a@b', 'a b@c.com'] },
  { name: 'URL (http/https)', category: 'Validation', pattern: '^https?://[^\\s/$.?#].[^\\s]*$', flags: 'i', description: 'Starts with http:// or https:// and has a host.', example: 'https://www.vorhand.co.uk./', shouldMatch: ['http://example.com', 'https://sub.example.co.uk/a?b=1'], shouldNotMatch: ['ftp://example.com', 'example.com'] },
  { name: 'IPv4 address', category: 'Network', pattern: '^(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)$', flags: '', description: 'Four octets, each 0-255.', example: '192.168.1.10', shouldMatch: ['10.0.0.1', '255.255.255.0'], shouldNotMatch: ['999.1.1.1', '192.168.1'] },
  { name: 'MAC address', category: 'Network', pattern: '^(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$', flags: '', description: 'Six hex pairs separated by : or -.', example: 'B8:27:EB:12:34:56', shouldMatch: ['00-50-56-aa-bb-cc'], shouldNotMatch: ['B8:27:EB:12:34', 'GG:27:EB:12:34:56'] },
  { name: 'Hostname', category: 'Network', pattern: '^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$', flags: '', description: 'DNS hostname labels separated by dots.', example: 'server-1.example.co.uk', shouldMatch: ['localhost', 'a.b.c'], shouldNotMatch: ['-bad.example.com', 'bad..dots.com'] },
  { name: 'Hex colour', category: 'Text', pattern: '^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$', flags: '', description: 'CSS hex colour: #RGB, #RRGGBB or #RRGGBBAA.', example: '#38bdf8', shouldMatch: ['#fff', '#FFAA00', '#11223344'], shouldNotMatch: ['38bdf8', '#ggg'] },
  { name: 'URL slug', category: 'Text', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$', flags: '', description: 'Lowercase words joined by single hyphens.', example: 'my-new-blog-post', shouldMatch: ['hello', 'a1-b2'], shouldNotMatch: ['Hello-World', '-leading', 'double--hyphen'] },
  { name: 'Username', category: 'Validation', pattern: '^[a-zA-Z0-9_]{3,20}$', flags: '', description: '3-20 letters, digits or underscores.', example: 'jane_doe99', shouldMatch: ['abc', 'A_1'], shouldNotMatch: ['ab', 'has space', 'dash-name'] },
  { name: 'Strong password', category: 'Validation', pattern: '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{12,}$', flags: '', description: 'At least 12 chars with lower, upper, digit and symbol.', example: 'Correct-Horse9!', shouldMatch: ['Tr0ub4dor&3xtra'], shouldNotMatch: ['password123', 'ALLCAPS123!'] },
  { name: 'UUID', category: 'Validation', pattern: '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$', flags: '', description: 'Canonical 8-4-4-4-12 UUID.', example: '550e8400-e29b-41d4-a716-446655440000', shouldMatch: ['550E8400-E29B-41D4-A716-446655440000'], shouldNotMatch: ['550e8400e29b41d4a716446655440000'] },
  { name: 'ISO date (YYYY-MM-DD)', category: 'Date & time', pattern: '^\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])$', flags: '', description: 'ISO calendar date shape (does not check days per month).', example: '2026-12-15', shouldMatch: ['2000-01-31'], shouldNotMatch: ['15-12-2026', '2026-13-01'] },
  { name: '24-hour time', category: 'Date & time', pattern: '^(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d)?$', flags: '', description: 'HH:MM with optional :SS, 00:00-23:59.', example: '23:45', shouldMatch: ['00:00', '09:05:30'], shouldNotMatch: ['24:00', '9:05'] },
  { name: 'UK postcode', category: 'UK', pattern: '^[A-Z]{1,2}\\d[A-Z\\d]?\\s*\\d[A-Z]{2}$', flags: 'i', description: 'UK postcode shape, space optional.', example: 'SW1A 1AA', shouldMatch: ['M1 1AE', 'EC1A1BB', 'B33 8TH'], shouldNotMatch: ['12345', 'SW1A'] },
  { name: 'UK phone number', category: 'UK', pattern: '^(?:\\+44\\s?|0)(?:\\d\\s?){9,10}$', flags: '', description: 'UK number starting 0 or +44, spaces allowed.', example: '07123 456789', shouldMatch: ['+44 7123 456789', '020 7946 0958'], shouldNotMatch: ['12345', '+1 555 0100'] },
  { name: 'UK sort code', category: 'UK', pattern: '^\\d{2}-\\d{2}-\\d{2}$', flags: '', description: 'Bank sort code NN-NN-NN (shape only).', example: '04-06-75', shouldMatch: ['20-00-00'], shouldNotMatch: ['040675', '04-06-7'] },
  { name: 'UK National Insurance number', category: 'UK', pattern: '^[A-CEGHJ-PR-TW-Z]{2}\\s?\\d{2}\\s?\\d{2}\\s?\\d{2}\\s?[A-D]$', flags: 'i', description: 'NI number shape: 2 letters, 6 digits, suffix letter.', example: 'AB 12 34 56 C', shouldMatch: ['AB123456A'], shouldNotMatch: ['QQ123456C', '12345678'] },
  { name: 'UK vehicle registration', category: 'UK', pattern: '^[A-Z]{2}\\d{2}\\s?[A-Z]{3}$', flags: 'i', description: 'Current-style plate: 2 letters, 2 digits, 3 letters.', example: 'AB12 CDE', shouldMatch: ['XY99ZZZ'], shouldNotMatch: ['A12 CDE', 'AB12 CD'] },
  { name: 'Credit card number (shape)', category: 'Validation', pattern: '^(?:\\d[ -]?){13,19}$', flags: '', description: '13-19 digits, spaces/dashes allowed. Use Luhn to validate properly.', example: '4242 4242 4242 4242', shouldMatch: ['4242424242424242'], shouldNotMatch: ['4242', 'abcd efgh'] },
  { name: 'Semantic version', category: 'Code', pattern: '^\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?(?:\\+[0-9A-Za-z.-]+)?$', flags: '', description: 'SemVer MAJOR.MINOR.PATCH with optional pre-release/build.', example: '1.16.0', shouldMatch: ['2.0.0-beta.1', '1.0.0+build.5'], shouldNotMatch: ['1.16', 'v1.16.0'] },
  { name: 'Integer', category: 'Numbers', pattern: '^-?\\d+$', flags: '', description: 'Whole number, optional minus.', example: '-42', shouldMatch: ['0', '123456'], shouldNotMatch: ['4.2', '42a'] },
  { name: 'Decimal number', category: 'Numbers', pattern: '^-?\\d+(?:\\.\\d+)?$', flags: '', description: 'Integer or decimal, optional minus.', example: '3.14159', shouldMatch: ['-0.5', '10'], shouldNotMatch: ['.5', '1.2.3'] },
  { name: 'GBP money amount', category: 'Numbers', pattern: '^£\\d{1,3}(?:,\\d{3})*(?:\\.\\d{2})?$', flags: '', description: 'Pounds with thousands separators and optional pence.', example: '£1,234.56', shouldMatch: ['£10', '£999.99'], shouldNotMatch: ['10.00', '£1,23'] },
  { name: 'Percentage', category: 'Numbers', pattern: '^\\d+(?:\\.\\d+)?%$', flags: '', description: 'Number followed by %.', example: '87.5%', shouldMatch: ['100%'], shouldNotMatch: ['87.5', '%50'] },
  { name: 'Hex string', category: 'Code', pattern: '^[0-9a-fA-F]+$', flags: '', description: 'One or more hex digits.', example: 'deadBEEF', shouldMatch: ['00ff'], shouldNotMatch: ['xyz', ''] },
  { name: 'Binary string', category: 'Code', pattern: '^[01]+$', flags: '', description: 'Only 0s and 1s.', example: '101010', shouldMatch: ['0', '1111'], shouldNotMatch: ['102', ''] },
  { name: 'Base64', category: 'Code', pattern: '^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$', flags: '', description: 'Standard base64 with padding.', example: 'aGVsbG8=', shouldMatch: ['aGVsbG8gd29ybGQ='], shouldNotMatch: ['not base64!', 'a==='] },
  { name: 'JWT shape', category: 'Code', pattern: '^[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$', flags: '', description: 'Three base64url parts separated by dots.', example: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signature', shouldMatch: ['a.b.c'], shouldNotMatch: ['a.b', 'a b.c.d'] },
  { name: 'HTML tag', category: 'Code', pattern: '^</?[a-zA-Z][^>]*>$', flags: '', description: 'A single opening or closing HTML tag.', example: '<div class="box">', shouldMatch: ['</p>', '<br/>'], shouldNotMatch: ['div', '< div>'] },
  { name: 'Markdown link', category: 'Text', pattern: '^\\[[^\\]]+\\]\\([^)\\s]+\\)$', flags: '', description: '[text](url) with no spaces in the URL.', example: '[Vorhand](https://www.vorhand.co.uk)', shouldMatch: ['[x](y)'], shouldNotMatch: ['[x] (y)', 'x(y)'] },
  { name: 'Hashtag', category: 'Text', pattern: '^#[A-Za-z0-9_]+$', flags: '', description: 'Hash followed by word characters.', example: '#webdev', shouldMatch: ['#100DaysOfCode'], shouldNotMatch: ['#', '#has space'] },
  { name: 'Mention', category: 'Text', pattern: '^@[A-Za-z0-9_]+$', flags: '', description: '@ followed by word characters.', example: '@jane_doe', shouldMatch: ['@a1'], shouldNotMatch: ['@', 'jane@doe'] },
  { name: 'Only letters', category: 'Text', pattern: '^[A-Za-z]+$', flags: '', description: 'ASCII letters only, at least one.', example: 'Hello', shouldMatch: ['abcXYZ'], shouldNotMatch: ['hello1', 'two words'] },
  { name: 'Only digits', category: 'Text', pattern: '^\\d+$', flags: '', description: 'Digits only, at least one.', example: '0123456789', shouldMatch: ['42'], shouldNotMatch: ['42a', ''] },
  { name: 'Alphanumeric', category: 'Text', pattern: '^[A-Za-z0-9]+$', flags: '', description: 'Letters and digits only.', example: 'abc123', shouldMatch: ['XYZ9'], shouldNotMatch: ['abc-123', ''] },
  { name: 'No whitespace', category: 'Text', pattern: '^\\S+$', flags: '', description: 'A single token with no spaces.', example: 'one-token', shouldMatch: ['abc'], shouldNotMatch: ['two words', ''] },
  { name: 'Leading/trailing whitespace', category: 'Text', pattern: '^\\s+|\\s+$', flags: '', description: 'Matches padding at either end (use to trim).', example: '  padded  ', shouldMatch: [' x', 'x '], shouldNotMatch: ['clean'] },
  { name: 'Duplicate word', category: 'Text', pattern: '\\b(\\w+)\\s+\\1\\b', flags: 'i', description: 'The same word twice in a row (backreference).', example: 'the the cat', shouldMatch: ['very very good'], shouldNotMatch: ['the cat sat'] },
  { name: 'Image filename', category: 'Files', pattern: '^[^\\s]+\\.(?:png|jpe?g|gif|webp|svg|avif)$', flags: 'i', description: 'Filename ending in a common image extension.', example: 'photo-01.JPG', shouldMatch: ['icon.svg', 'a.webp'], shouldNotMatch: ['notes.txt', 'no-extension'] },
  { name: 'File extension', category: 'Files', pattern: '\\.([A-Za-z0-9]+)$', flags: '', description: 'Captures the extension after the final dot.', example: 'archive.tar.gz', shouldMatch: ['file.pdf'], shouldNotMatch: ['noextension', 'trailing.'] },
  { name: 'Latitude', category: 'Numbers', pattern: '^-?(?:[0-8]?\\d(?:\\.\\d+)?|90(?:\\.0+)?)$', flags: '', description: 'Latitude -90 to 90.', example: '51.5074', shouldMatch: ['-33.8688', '90'], shouldNotMatch: ['91', 'abc'] },
  { name: 'Longitude', category: 'Numbers', pattern: '^-?(?:1[0-7]\\d(?:\\.\\d+)?|\\d{1,2}(?:\\.\\d+)?|180(?:\\.0+)?)$', flags: '', description: 'Longitude -180 to 180.', example: '-0.1278', shouldMatch: ['139.6503', '180'], shouldNotMatch: ['181', 'east'] },
  { name: 'Cron expression (5 fields)', category: 'Code', pattern: '^(?:\\S+\\s+){4}\\S+$', flags: '', description: 'Five whitespace-separated cron fields (shape only).', example: '*/15 9-17 * * 1-5', shouldMatch: ['0 0 * * *'], shouldNotMatch: ['0 0 * *', 'daily'] },
  { name: 'Quoted string', category: 'Text', pattern: '^(?:"[^"]*"|\'[^\']*\')$', flags: '', description: 'Single- or double-quoted, no escapes.', example: '"hello world"', shouldMatch: ["'single'"], shouldNotMatch: ['"unclosed', 'plain'] },
  { name: 'Capitalised sentence', category: 'Text', pattern: '^[A-Z][^.!?]*[.!?]$', flags: '', description: 'Starts with a capital, ends with . ! or ?', example: 'The cat sat.', shouldMatch: ['Wow!'], shouldNotMatch: ['lowercase start.', 'No ending'] },
  { name: 'IBAN (shape)', category: 'Validation', pattern: '^[A-Z]{2}\\d{2}[A-Z0-9]{11,30}$', flags: '', description: 'IBAN shape without spaces (checksum not verified).', example: 'GB29NWBK60161331926819', shouldMatch: ['DE89370400440532013000'], shouldNotMatch: ['GB29 NWBK', '12345'] },
];
export function searchRegexLibrary(query, category) {
  const q = String(query ?? '').trim().toLowerCase();
  return REGEX_LIBRARY.filter((entry) => {
    if (category && entry.category.toLowerCase() !== String(category).toLowerCase()) return false;
    if (!q) return true;
    return [entry.name, entry.category, entry.description, entry.pattern]
      .some((f) => f.toLowerCase().includes(q));
  });
}

/* ================= 147 Battery charge time / runtime estimator ================= */

export function formatDuration(hours) {
  if (hours == null || !Number.isFinite(hours)) return '—';
  const totalMinutes = Math.round(hours * 60);
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h < 24) return m ? `${h} h ${m} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return `${d} d ${h % 24} h${m ? ` ${m} min` : ''}`;
}
export function batteryCalc(opts = {}) {
  const o = opts || {};
  const capacityMah = o.capacityMah ?? o.mah ?? o.capacity;
  const voltage = o.voltage ?? o.nominalVoltage ?? (capacityMah != null ? 3.7 : null);
  let capacityWh = o.capacityWh ?? o.wh ?? null;
  if (capacityWh == null && capacityMah != null) {
    capacityWh = num(capacityMah, 'Capacity (mAh)') * num(voltage, 'Voltage') / 1000;
  }
  if (capacityWh == null) throw new Error('Give a battery capacity — either Wh, or mAh (with voltage, default 3.7 V).');
  capacityWh = num(capacityWh, 'Capacity (Wh)');
  if (capacityWh <= 0) throw new Error('Battery capacity must be greater than zero.');
  const degradationPercent = clamp(num(o.degradationPercent ?? o.degradation ?? 0, 'Degradation %'), 0, 95);
  const usableWh = capacityWh * (1 - degradationPercent / 100);
  let chargerWatts = o.chargerWatts ?? o.chargerPower ?? o.watts ?? null;
  if (chargerWatts == null && o.chargerAmps != null) {
    chargerWatts = num(o.chargerAmps, 'Charger amps') * num(o.chargerVolts ?? o.chargerVoltage ?? 5, 'Charger volts');
  }
  if (chargerWatts != null) {
    chargerWatts = num(chargerWatts, 'Charger watts');
    if (chargerWatts <= 0) throw new Error('Charger power must be greater than zero.');
  }
  let efficiency = o.efficiency ?? 0.85;
  efficiency = num(efficiency, 'Efficiency');
  if (efficiency > 1) efficiency /= 100;
  if (efficiency <= 0 || efficiency > 1) throw new Error('Efficiency must be between 0 and 100%.');
  const currentPercent = num(o.currentPercent ?? o.fromPercent ?? o.startPercent ?? 0, 'Current %');
  const targetPercent = num(o.targetPercent ?? o.toPercent ?? o.endPercent ?? 100, 'Target %');
  for (const [label, v] of [['Current %', currentPercent], ['Target %', targetPercent]]) {
    if (v < 0 || v > 100) throw new Error(`${label} must be between 0 and 100.`);
  }
  if (targetPercent < currentPercent) throw new Error('Target percent must be at or above the current percent.');
  const loadWatts = o.loadWatts ?? o.load ?? null;
  if (loadWatts != null && num(loadWatts, 'Load watts') <= 0) throw new Error('Load must be greater than zero watts.');

  // Charge curve: full power to 80%, then taper linearly to 20% at 100%.
  const taperFactor = (pct) => (pct <= 80 ? 1 : Math.max(0.2, 1 - 0.8 * (pct - 80) / 20));
  const hoursBetween = (from, to) => {
    if (chargerWatts == null || to <= from) return chargerWatts == null ? null : 0;
    let hours = 0;
    const step = 0.5;
    for (let pct = from; pct < to; pct += step) {
      const slice = Math.min(step, to - pct);
      const energyWh = usableWh * slice / 100;
      hours += energyWh / (chargerWatts * efficiency * taperFactor(pct + slice / 2));
    }
    return hours;
  };
  const chargeHours = hoursBetween(currentPercent, targetPercent);
  const naiveChargeHours = chargerWatts == null ? null
    : (usableWh * (targetPercent - currentPercent) / 100) / (chargerWatts * efficiency);
  const curve = [];
  for (let pct = Math.ceil(currentPercent / 10) * 10; pct <= targetPercent; pct += 10) {
    curve.push({ percent: pct, cumulativeHours: hoursBetween(currentPercent, pct) });
  }
  if (!curve.length || curve[curve.length - 1].percent !== targetPercent) {
    curve.push({ percent: targetPercent, cumulativeHours: chargeHours });
  }
  const runtimeHours = loadWatts == null ? null : usableWh / num(loadWatts, 'Load watts');
  return {
    capacityWh: round4(capacityWh),
    usableWh: round4(usableWh),
    capacityMah: capacityMah != null ? num(capacityMah) : (voltage ? round2(capacityWh * 1000 / voltage) : null),
    voltage,
    degradationPercent,
    chargerWatts,
    efficiency,
    currentPercent,
    targetPercent,
    energyNeededWh: round4(usableWh * (targetPercent - currentPercent) / 100),
    chargeHours: chargeHours == null ? null : round4(chargeHours),
    chargeTimeText: chargeHours == null ? '—' : formatDuration(chargeHours),
    naiveChargeHours: naiveChargeHours == null ? null : round4(naiveChargeHours),
    hoursTo80: currentPercent < 80 && targetPercent > 80 ? round4(hoursBetween(currentPercent, 80)) : null,
    loadWatts: loadWatts == null ? null : num(loadWatts),
    runtimeHours: runtimeHours == null ? null : round4(runtimeHours),
    runtimeText: runtimeHours == null ? '—' : formatDuration(runtimeHours),
    runtimeFromCurrentHours: loadWatts == null ? null
      : round4(usableWh * currentPercent / 100 / num(loadWatts, 'Load watts')),
    curve,
    notes: [
      'Charging tapers above ~80% (modelled here as a linear fall to 20% power at 100%), so the last 20% takes disproportionately long.',
      'Efficiency covers charger/cable/conversion losses; real batteries also slow down when hot, cold or aged.',
    ],
  };
}

/* ================= 148 Stopping distance / speed converter ================= */

const SPEED_TO_MS = {
  mph: 0.44704, 'mi/h': 0.44704,
  kmh: 1 / 3.6, 'km/h': 1 / 3.6, kph: 1 / 3.6,
  ms: 1, 'm/s': 1, mps: 1,
  knots: 0.5144444444444445, knot: 0.5144444444444445, kn: 0.5144444444444445, kt: 0.5144444444444445,
};
const speedUnitKey = (u) => {
  const k = String(u ?? '').trim().toLowerCase();
  if (!(k in SPEED_TO_MS)) throw new Error(`Unknown speed unit "${u}". Use mph, km/h, m/s or knots.`);
  return k;
};
export function speedConvert(value, from, to) {
  const v = num(value, 'Speed');
  return v * SPEED_TO_MS[speedUnitKey(from)] / SPEED_TO_MS[speedUnitKey(to)];
}
export const ROAD_FRICTION = { dry: 0.7, wet: 0.4, snow: 0.2, ice: 0.1 };
export function stoppingDistance(opts = {}) {
  const o = (opts && typeof opts === 'object') ? opts : { speedMph: opts };
  let speedMph;
  if (o.speedMph != null) speedMph = num(o.speedMph, 'Speed (mph)');
  else if (o.speed != null) speedMph = speedConvert(o.speed, o.unit ?? o.speedUnit ?? 'mph', 'mph');
  else if (o.speedKmh != null) speedMph = speedConvert(o.speedKmh, 'kmh', 'mph');
  else throw new Error('Give a speed — speedMph, or speed with a unit.');
  if (speedMph < 0) throw new Error('Speed cannot be negative.');
  const reactionSec = num(o.reactionSec ?? o.reactionTime ?? o.reaction ?? 1.5, 'Reaction time');
  if (reactionSec < 0) throw new Error('Reaction time cannot be negative.');
  const condition = String(o.condition ?? o.surface ?? 'dry').toLowerCase();
  let mu = o.mu ?? o.friction ?? ROAD_FRICTION[condition];
  if (mu == null) throw new Error(`Unknown road condition "${o.condition}". Use dry, wet, snow or ice — or pass mu directly.`);
  mu = num(mu, 'Friction coefficient (mu)');
  if (mu <= 0) throw new Error('Friction coefficient (mu) must be greater than zero.');
  const g = 9.81;
  const speedMs = speedMph * SPEED_TO_MS.mph;
  const reactionMetres = speedMs * reactionSec;
  const brakingMetres = (speedMs * speedMs) / (2 * mu * g);
  const totalMetres = reactionMetres + brakingMetres;
  const toFeet = (m) => m * 3.280839895;
  return {
    speedMph: round4(speedMph),
    speedKmh: round4(speedConvert(speedMph, 'mph', 'kmh')),
    speedMs: round4(speedMs),
    speedKnots: round4(speedConvert(speedMph, 'mph', 'knots')),
    reactionSec,
    condition,
    mu,
    friction: mu,
    reactionMetres: round4(reactionMetres),
    brakingMetres: round4(brakingMetres),
    totalMetres: round4(totalMetres),
    reactionFeet: round4(toFeet(reactionMetres)),
    brakingFeet: round4(toFeet(brakingMetres)),
    totalFeet: round4(toFeet(totalMetres)),
    totalYards: round4(totalMetres * 1.0936133),
    carLengths: round4(totalMetres / 4),
    decelerationMs2: round4(mu * g),
    notes: [
      'Braking distance = v² / (2·μ·g). It grows with the square of speed — double the speed, four times the braking distance.',
      'Typical μ: dry asphalt ≈ 0.7, wet ≈ 0.4, packed snow ≈ 0.2, ice ≈ 0.1. Tyres, brakes, gradient and driver all change the real figure.',
    ],
  };
}

/* ================= 149 Cooking / recipe scaler & ingredient converter ================= */

const UNICODE_FRACTIONS = {
  '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅖': 2 / 5,
  '⅗': 3 / 5, '⅘': 4 / 5, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8,
  '⅞': 7 / 8, '⅐': 1 / 7, '⅑': 1 / 9, '⅒': 1 / 10,
};
function parseSingleQuantity(s) {
  const t = String(s).trim();
  let m = t.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m) {
    if (Number(m[3]) === 0) throw new Error('Fraction denominator cannot be zero.');
    return Number(m[1]) + Number(m[2]) / Number(m[3]);
  }
  m = t.match(/^(\d+)\s*([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅐⅑⅒])$/);
  if (m) return Number(m[1]) + UNICODE_FRACTIONS[m[2]];
  m = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (m) {
    if (Number(m[2]) === 0) throw new Error('Fraction denominator cannot be zero.');
    return Number(m[1]) / Number(m[2]);
  }
  if (Object.hasOwn(UNICODE_FRACTIONS, t)) return UNICODE_FRACTIONS[t];
  if (/^\d+(?:\.\d+)?$|^\.\d+$/.test(t)) return Number(t);
  throw new Error(`Could not parse quantity "${s}". Try 2, 1.5, 1/2, 1 1/2 or ½.`);
}
export function parseQuantity(str) {
  if (typeof str === 'number') return str;
  const s = String(str ?? '').trim();
  if (!s) throw new Error('Quantity is empty.');
  const range = s.match(/^(.+?)\s*(?:-|–|—|to)\s*(.+)$/i);
  // Only treat as a range when both sides parse as quantities (so "1-1/2"
  // style mixed numbers are not expected; use "1 1/2" for those).
  if (range && !/^\d+\s*\/\s*\d+$/.test(s)) {
    try {
      const min = parseSingleQuantity(range[1]);
      const max = parseSingleQuantity(range[2]);
      if (max >= min) return { min, max, value: (min + max) / 2, isRange: true };
    } catch { /* fall through to single parse */ }
  }
  return parseSingleQuantity(s);
}
export function formatFraction(n) {
  const value = num(n, 'Value');
  if (value === 0) return '0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const whole = Math.floor(abs);
  const frac = abs - whole;
  if (frac < 0.01) return `${sign}${whole}`;
  if (frac > 0.99) return `${sign}${whole + 1}`;
  let best = null;
  for (const den of [2, 3, 4, 6, 8, 16]) {
    const numerator = Math.round(frac * den);
    if (numerator === 0 || numerator === den) continue;
    const err = Math.abs(frac - numerator / den);
    if (!best || err < best.err) best = { numerator, den, err };
  }
  if (!best || best.err > 0.02) return `${sign}${round2(abs)}`;
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(best.numerator, best.den);
  const fracText = `${best.numerator / d}/${best.den / d}`;
  return whole ? `${sign}${whole} ${fracText}` : `${sign}${fracText}`;
}
// Grams per metric cup (240 ml). Approximations — brands and packing vary.
export const INGREDIENT_DENSITIES = {
  flour: 120, 'plain flour': 120, 'all-purpose flour': 120, 'self-raising flour': 120,
  'bread flour': 127, 'wholemeal flour': 113, cornflour: 128, cornstarch: 128,
  sugar: 200, 'granulated sugar': 200, 'caster sugar': 200, 'brown sugar': 220,
  'icing sugar': 120, 'powdered sugar': 120, butter: 227, water: 240, milk: 240,
  oil: 218, 'olive oil': 216, honey: 340, cocoa: 100, 'cocoa powder': 100,
  rice: 185, oats: 90, 'rolled oats': 90, cheese: 113, 'grated cheese': 113,
  yogurt: 245, yoghurt: 245, cream: 238, 'double cream': 238, almonds: 143,
  'ground almonds': 96, raisins: 145, breadcrumbs: 108, quinoa: 170,
  lentils: 192, 'peanut butter': 258, jam: 320, syrup: 328, 'golden syrup': 328,
};
const VOLUME_ML = {
  tsp: 5, teaspoon: 5, teaspoons: 5, tbsp: 15, tablespoon: 15, tablespoons: 15,
  cup: 240, cups: 240, ml: 1, millilitre: 1, millilitres: 1, milliliter: 1, milliliters: 1,
  l: 1000, litre: 1000, litres: 1000, liter: 1000, liters: 1000,
  floz: 29.5735, 'fl oz': 29.5735, pint: 568.261, pints: 568.261,
};
const WEIGHT_G = {
  g: 1, gram: 1, grams: 1, kg: 1000, kilogram: 1000, kilograms: 1000,
  oz: 28.349523125, ounce: 28.349523125, ounces: 28.349523125,
  lb: 453.59237, lbs: 453.59237, pound: 453.59237, pounds: 453.59237,
};
const normUnit = (u) => String(u ?? '').trim().toLowerCase().replace(/\.$/, '');
function densityFor(ingredient) {
  if (!ingredient) return null;
  const key = String(ingredient).trim().toLowerCase();
  if (Object.hasOwn(INGREDIENT_DENSITIES, key)) return INGREDIENT_DENSITIES[key];
  const found = Object.keys(INGREDIENT_DENSITIES)
    .filter((k) => key.includes(k) || k.includes(key))
    .sort((a, b) => b.length - a.length)[0];
  return found ? INGREDIENT_DENSITIES[found] : null;
}
export function convertIngredientDetail(value, from, to, ingredient) {
  const v = typeof value === 'string' ? parseQuantity(value) : num(value, 'Amount');
  const amount = typeof v === 'object' ? v.value : v;
  const f = normUnit(from); const t = normUnit(to);
  const fromVol = Object.hasOwn(VOLUME_ML, f); const toVol = Object.hasOwn(VOLUME_ML, t);
  const fromWt = Object.hasOwn(WEIGHT_G, f); const toWt = Object.hasOwn(WEIGHT_G, t);
  if (!fromVol && !fromWt) throw new Error(`Unknown unit "${from}". Use cup, tbsp, tsp, ml, l, fl oz, g, kg, oz or lb.`);
  if (!toVol && !toWt) throw new Error(`Unknown unit "${to}". Use cup, tbsp, tsp, ml, l, fl oz, g, kg, oz or lb.`);
  let result; let note = '';
  if (fromVol && toVol) result = amount * VOLUME_ML[f] / VOLUME_ML[t];
  else if (fromWt && toWt) result = amount * WEIGHT_G[f] / WEIGHT_G[t];
  else {
    const gramsPerCup = densityFor(ingredient);
    if (gramsPerCup == null) {
      throw new Error(`Converting between volume and weight needs an ingredient density — pick a known ingredient (${Object.keys(INGREDIENT_DENSITIES).slice(0, 8).join(', ')}, …) or convert within volume/weight only.`);
    }
    note = `Using ≈${gramsPerCup} g per cup for ${ingredient} — an approximation; weighing is more accurate.`;
    if (fromVol) result = (amount * VOLUME_ML[f] / 240 * gramsPerCup) / WEIGHT_G[t];
    else result = (amount * WEIGHT_G[f] / gramsPerCup * 240) / VOLUME_ML[t];
  }
  return { value: round4(result), from: f, to: t, ingredient: ingredient ?? null, note };
}
export function convertIngredient(value, from, to, ingredient) {
  return convertIngredientDetail(value, from, to, ingredient).value;
}
const QTY_PATTERN = String.raw`(?:\d+\s+\d+\s*\/\s*\d+|\d+\s*[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]|\d+\s*\/\s*\d+|[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]|\d+(?:\.\d+)?)`;
function formatScaled(value, originalText, unit) {
  const u = normUnit(unit || '');
  if (['g', 'gram', 'grams', 'ml', 'millilitre', 'millilitres'].includes(u)) {
    return String(Math.max(1, Math.round(value)));
  }
  if (/[/½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/.test(originalText) || value < 10) return formatFraction(value);
  return String(round2(value));
}
export function scaleRecipe(text, fromServings, toServings) {
  const from = num(fromServings, 'Original servings');
  const to = num(toServings, 'New servings');
  if (from <= 0 || to <= 0) throw new Error('Servings must be greater than zero.');
  const factor = to / from;
  const leading = new RegExp(`^(\\s*(?:[-*•]\\s*)?)(${QTY_PATTERN})(\\s*(?:-|–|to)\\s*(${QTY_PATTERN}))?(\\s*[a-zA-Z]+)?(.*)$`);
  const anywhere = new RegExp(`(${QTY_PATTERN})(\\s*(?:cups?|tbsp|tablespoons?|tsp|teaspoons?|ml|l|g|kg|oz|lbs?|fl oz)\\b)`, 'gi');
  const scaleQty = (qtyText, unit) => {
    const v = parseSingleQuantity(qtyText);
    return formatScaled(v * factor, qtyText, unit);
  };
  return String(text ?? '').split('\n').map((line) => {
    if (!line.trim()) return line;
    const m = line.match(leading);
    if (m && !/^\s*(?:step|method|preheat|bake|cook|heat)\b/i.test(line)) {
      const [, bullet, qty, rangePart, qty2, unit, rest] = m;
      // Don't scale temperatures / times that happen to start a line.
      if (/^\s*(?:°|degrees|minutes?|mins?|hours?|hrs?|seconds?|secs?)\b/i.test(`${unit || ''}${rest || ''}`)) return line;
      let scaled = scaleQty(qty, unit);
      if (rangePart && qty2) scaled += `-${scaleQty(qty2, unit)}`;
      return `${bullet}${scaled}${unit || ''}${rest || ''}`;
    }
    return line.replace(anywhere, (whole, qty, unit) => `${scaleQty(qty, unit)}${unit}`);
  }).join('\n');
}

/* ================= 150 Teams / bracket / Secret Santa splitter ================= */

export function parseNames(text, opts = {}) {
  const dedupe = typeof opts === 'boolean' ? opts : (opts.dedupe ?? true);
  const raw = Array.isArray(text) ? text : String(text ?? '').split(/[\n,;]+/);
  const seen = new Set();
  const names = [];
  for (const item of raw) {
    const name = String(item ?? '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (dedupe && seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}
function cryptoRandom() {
  if (globalThis.crypto?.getRandomValues) {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
}
export function shuffleCrypto(arr, randFn) {
  const out = [...(arr || [])];
  const rand = typeof randFn === 'function' ? randFn : cryptoRandom;
  for (let i = out.length - 1; i > 0; i -= 1) {
    const r = clamp(Number(rand()), 0, 0.999999999);
    const j = Math.floor(r * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export function splitTeams(names, teamCountOrOpts, maybeOpts) {
  const list = parseNames(names, { dedupe: false });
  if (list.length < 2) throw new Error('Add at least two names to split into teams.');
  const opts = (teamCountOrOpts && typeof teamCountOrOpts === 'object')
    ? teamCountOrOpts
    : { ...(maybeOpts || {}), teamCount: teamCountOrOpts };
  let teamCount = opts.teamCount ?? opts.teams ?? opts.count;
  if (teamCount == null && (opts.teamSize ?? opts.size) != null) {
    const size = Math.floor(num(opts.teamSize ?? opts.size, 'Team size'));
    if (size < 1) throw new Error('Team size must be at least 1.');
    teamCount = Math.ceil(list.length / size);
  }
  teamCount = Math.floor(num(teamCount ?? 2, 'Number of teams'));
  if (teamCount < 1) throw new Error('Number of teams must be at least 1.');
  if (teamCount > list.length) throw new Error(`Cannot make ${teamCount} teams from ${list.length} people.`);
  const ordered = opts.shuffle === false ? [...list] : shuffleCrypto(list, opts.randFn);
  const teams = Array.from({ length: teamCount }, () => []);
  ordered.forEach((name, i) => teams[i % teamCount].push(name));
  return teams;
}
function normaliseAvoidPairs(avoid) {
  const set = new Set();
  for (const pair of avoid || []) {
    let a; let b;
    if (Array.isArray(pair)) [a, b] = pair;
    else if (pair && typeof pair === 'object') { a = pair.giver ?? pair.from; b = pair.receiver ?? pair.to; }
    else {
      const parts = String(pair).split(/\s*(?:->|→|>|:)\s*/);
      [a, b] = parts;
    }
    if (a && b) set.add(`${String(a).trim().toLowerCase()}→${String(b).trim().toLowerCase()}`);
  }
  return set;
}
export function secretSanta(names, randFnOrOpts) {
  const list = parseNames(names);
  if (list.length < 2) throw new Error('Secret Santa needs at least two (different) names.');
  const opts = typeof randFnOrOpts === 'function' ? { randFn: randFnOrOpts } : (randFnOrOpts || {});
  const avoid = normaliseAvoidPairs(opts.avoidPairs ?? opts.previousPairs ?? opts.avoid ?? []);
  const maxAttempts = opts.maxAttempts ?? 1000;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const receivers = shuffleCrypto(list, opts.randFn);
    const ok = list.every((giver, i) => receivers[i] !== giver
      && !avoid.has(`${giver.toLowerCase()}→${receivers[i].toLowerCase()}`));
    if (ok) {
      return list.map((giver, i) => ({ giver, receiver: receivers[i], from: giver, to: receivers[i] }));
    }
  }
  throw new Error('Could not find a Secret Santa draw with no self-matches (and no avoided pairs) — try removing some avoided pairs or adding more people.');
}
export function tournamentBracket(names, opts = {}) {
  let list = parseNames(names, { dedupe: false });
  if (list.length < 2) throw new Error('A bracket needs at least two players/teams.');
  const o = typeof opts === 'function' ? { randFn: opts } : (opts || {});
  if (o.shuffle) list = shuffleCrypto(list, o.randFn);
  let size = 2;
  while (size < list.length) size *= 2;
  // Standard seeding order: 1 plays last, 2 plays second-last, etc.
  let order = [1, 2];
  while (order.length < size) {
    const next = order.length * 2;
    order = order.flatMap((seed) => [seed, next + 1 - seed]);
  }
  const matches = [];
  const byes = [];
  for (let i = 0; i < order.length; i += 2) {
    const seedA = order[i]; const seedB = order[i + 1];
    const playerA = list[seedA - 1] ?? null;
    const playerB = list[seedB - 1] ?? null;
    const bye = !playerA || !playerB;
    if (bye) byes.push(playerA || playerB);
    matches.push({
      match: matches.length + 1,
      round: 1,
      seedA, playerA,
      seedB, playerB,
      bye,
      winner: bye ? (playerA || playerB) : null,
      label: bye
        ? `${playerA || playerB} (seed ${playerA ? seedA : seedB}) — bye to round 2`
        : `#${seedA} ${playerA} vs #${seedB} ${playerB}`,
    });
  }
  matches.size = size;
  matches.byes = byes;
  matches.playerCount = list.length;
  matches.rounds = Math.log2(size);
  return matches;
}

/* ---------------- UI helpers (same patterns as Categories B-F) ---------------- */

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
const numIn = (uid, key, label, value, extra = 'step="any"') => field(uid, key, label,
  `<input id="${uid}-${key}" class="input" data-field="${key}" type="number" value="${esc(value)}" ${extra}>`);
function selectIn(uid, key, label, options, value) {
  const opts = options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`).join('');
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
const copyDownloadRow = () => btnRow(btn('copyOutput', 'Copy output', true) + btn('downloadOutput', 'Download output'));
const tableHtml = (heads, rows) => '<div style="overflow:auto"><table style="border-collapse:collapse;width:100%;font-size:.9rem">'
  + `<thead><tr>${heads.map((h) => `<th style="text-align:left;padding:.4rem;border-bottom:1px solid var(--border,#2a3a32)">${esc(h)}</th>`).join('')}</tr></thead>`
  + `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td style="padding:.4rem;border-bottom:1px solid var(--border,#2a3a32)">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const grid2 = (left, right) => `<div class="tool-grid" style="align-items:start"><section>${left}</section><section>${right}</section></div>`;
function lineChartSvg(points, { width = 640, height = 220, label = 'Chart' } = {}) {
  const vals = points.map((p) => Number(p.y)).filter(Number.isFinite);
  if (vals.length < 2) return '<p class="muted">Not enough data for a chart.</p>';
  const min = Math.min(0, ...vals); const max = Math.max(...vals);
  const span = max - min || 1;
  const xs = points.map((p) => Number(p.x));
  const xMin = Math.min(...xs); const xMax = Math.max(...xs); const xSpan = xMax - xMin || 1;
  const pad = 38;
  const coords = points.map((p) => [
    pad + (Number(p.x) - xMin) / xSpan * (width - pad * 2),
    height - pad - (Number(p.y) - min) / span * (height - pad * 2),
  ]);
  const poly = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="${esc(label)}" style="max-width:${width}px">`
    + `<line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}" stroke="currentColor" opacity=".35"/>`
    + `<line x1="${pad}" y1="${pad}" x2="${pad}" y2="${height - pad}" stroke="currentColor" opacity=".35"/>`
    + `<polyline fill="none" stroke="#38bdf8" stroke-width="2.5" points="${poly}"/>`
    + coords.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#38bdf8"/>`).join('')
    + `<text x="${pad}" y="18" fill="currentColor" font-size="12">${esc(fmtSmart(max))}</text>`
    + `<text x="${pad}" y="${height - 8}" fill="currentColor" font-size="12">${esc(fmtSmart(min))}</text>`
    + `<text x="${width - pad - 70}" y="${height - 8}" fill="currentColor" font-size="12">${esc(points[points.length - 1].xLabel ?? points[points.length - 1].x)}</text></svg>`;
}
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
      setOutput(root, ''); setPreview(root, ''); setStats(root, []);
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
function wireCopyDownload(root, helpers, filename) {
  q(root, '[data-action="copyOutput"]')?.addEventListener('click', () => {
    helpers.copy(q(root, '[data-output]')?.value || '');
  });
  q(root, '[data-action="downloadOutput"]')?.addEventListener('click', () => {
    helpers.download(filename, q(root, '[data-output]')?.value || '');
  });
}

/* --- mounters --- */

function mountSubnet(root, helpers, uid) {
  liveTool(root, helpers,
    intro('Visualise an IPv4 subnet in binary (network bits highlighted), get the wildcard mask and host range, split it into smaller subnets, and build/parse an 802.1Q VLAN tag.')
    + grid2(
      textIn(uid, 'ip', 'IPv4 address', '192.168.1.130')
      + numIn(uid, 'cidr', 'CIDR prefix (0-32)', 24, 'step="1" min="0" max="32"')
      + numIn(uid, 'newCidr', 'Split into subnets of prefix', 26, 'step="1" min="0" max="32"')
      + '<h3>VLAN tag (802.1Q)</h3>'
      + numIn(uid, 'vlanId', 'VLAN ID (1-4094)', 100, 'step="1" min="0" max="4095"')
      + numIn(uid, 'priority', 'Priority / PCP (0-7)', 5, 'step="1" min="0" max="7"')
      + checkIn('dei', 'DEI (drop eligible) = 1')
      + textIn(uid, 'tagIn', '…or parse a tag (hex)', '0xA064'),
      outputBox(uid, 'Subnet summary', 14, 'subnet.txt') + copyDownloadRow() + statsBox() + previewBox('Binary view, subnets & VLAN')),
    () => {
      const r = subnetVisualizer(fieldVal(root, 'ip'), fieldNum(root, 'cidr', 24));
      let subs = []; let splitError = '';
      try { subs = splitSubnets(r.ip, r.cidr, fieldNum(root, 'newCidr', r.cidr)); }
      catch (e) { splitError = e.message; }
      const vlan = vlanCalc({
        vlanId: fieldNum(root, 'vlanId', 0), priority: fieldNum(root, 'priority', 0),
        dei: fieldChecked(root, 'dei') ? 1 : 0,
      });
      let parsedTag = '';
      try {
        const p = parseVlanTag(fieldVal(root, 'tagIn'));
        parsedTag = `Parsed ${p.tagHex}: PCP ${p.pcp}, DEI ${p.dei}, VLAN ${p.vid}${p.valid ? '' : ' (reserved/invalid)'}`;
      } catch (e) { parsedTag = e.message; }
      const lines = [
        `Address:        ${r.ip}/${r.cidr}${r.isPrivate ? '  (private RFC 1918)' : ''}`,
        `Netmask:        ${r.netmask}`,
        `Wildcard mask:  ${r.wildcard}`,
        `Network:        ${r.network}/${r.cidr}`,
        `Broadcast:      ${r.broadcast}`,
        `First host:     ${r.firstHost}`,
        `Last host:      ${r.lastHost}`,
        `Total addresses:${' '}${r.hostCount.toLocaleString('en-GB')}`,
        `Usable hosts:   ${r.usableHosts.toLocaleString('en-GB')}`,
        `Binary IP:      ${r.binaryIp}`,
        `Binary mask:    ${r.binaryMask}`,
        ...r.notes.map((n) => `Note: ${n}`),
        '',
        vlan.valid
          ? `VLAN ${vlan.vid}, PCP ${vlan.pcp} (${vlan.pcpName}), DEI ${vlan.dei} → TCI ${vlan.tagHex} (${vlan.binary})`
          : `VLAN tag invalid: ${vlan.notes.join(' ')}`,
        parsedTag,
      ];
      const bitSpan = (bit, isNetwork) => `<span style="display:inline-block;min-width:1.15em;text-align:center;padding:.15em 0;border:1px solid var(--border,#2a3a32);${isNetwork ? 'background:rgba(56,189,248,.35);font-weight:700' : 'opacity:.75'}">${bit}</span>`;
      const octetHtml = r.octets.map((o, i) => `<div style="margin:.35rem 0"><strong>${o.decimal}</strong> `
        + `<span class="muted small">octet ${i + 1} · ${o.networkBits} network / ${o.hostBits} host bits</span><br>`
        + o.binary.split('').map((bit, b) => bitSpan(bit, b < o.networkBits)).join('') + '</div>').join('');
      const preview = `<p class="small" style="margin-top:0"><span style="background:rgba(56,189,248,.35);padding:.1em .4em;border-radius:4px">network bits</span> `
        + `<span class="muted">host bits plain</span> · class ${esc(r.ipClass)}</p>${octetHtml}`
        + '<h3>Split subnets</h3>'
        + (splitError ? `<p class="error">${esc(splitError)}</p>`
          : tableHtml(['#', 'Subnet', 'First host', 'Last host', 'Broadcast', 'Usable'],
            subs.map((s) => [s.index, s.prefix, s.firstHost, s.lastHost, s.broadcast, s.usableHosts.toLocaleString('en-GB')])))
        + `<h3>VLAN</h3><p>${vlan.valid
          ? `VLAN <strong>${vlan.vid}</strong> · PCP ${vlan.pcp} (${esc(vlan.pcpName)}) · DEI ${vlan.dei} · TCI <code>${esc(vlan.tagHex)}</code>`
          : `<span class="error">${esc(vlan.notes.join(' '))}</span>`}</p>`
        + `<p class="small muted">${esc(parsedTag)}</p>`;
      return {
        output: lines.join('\n'),
        stats: [['Network', `${r.network}/${r.cidr}`], ['Usable hosts', r.usableHosts.toLocaleString('en-GB')],
          ['Wildcard', r.wildcard], ['Private?', r.isPrivate ? 'Yes' : 'No']],
        preview,
      };
    });
  wireCopyDownload(root, helpers, 'subnet.txt');
}

function mountMac(root, helpers, uid) {
  const update = liveTool(root, helpers,
    intro('Normalise a MAC address into every common format, decode the multicast / locally-administered bits, and look the vendor up in a small built-in OUI table (not the full IEEE registry — randomised privacy MACs will not match).')
    + grid2(
      textIn(uid, 'mac', 'MAC address (any format)', 'B8:27:EB:12:34:56')
      + btnRow(btn('randomMac', 'Generate random local MAC', true))
      + '<p class="muted small">Accepts colon, dash, Cisco dotted (aabb.ccdd.eeff) and plain hex. Random addresses are locally administered unicast, safe for lab use.</p>',
      outputBox(uid, 'Normalised MAC', 12, 'mac.txt') + copyDownloadRow() + statsBox() + previewBox('Formats & bits')),
    () => {
      const r = parseMac(fieldVal(root, 'mac'));
      const lines = [
        `Vendor (OUI ${r.oui}): ${r.vendor}`,
        `Colon:      ${r.formats.colon}`,
        `Uppercase:  ${r.formats.upperColon}`,
        `Dash:       ${r.formats.dash}`,
        `Cisco:      ${r.formats.cisco}`,
        `Plain hex:  ${r.formats.plain}`,
        `Type:       ${r.isBroadcast ? 'Broadcast' : r.isMulticast ? 'Multicast' : 'Unicast'}`,
        `Admin:      ${r.isLocallyAdministered ? 'Locally administered' : 'Universally administered'}`,
        '',
        ...r.notes,
      ];
      return {
        output: lines.join('\n'),
        stats: [['Vendor', r.vendorKnown ? r.vendor : 'Unknown'], ['OUI', r.oui],
          ['Type', r.isBroadcast ? 'Broadcast' : r.isMulticast ? 'Multicast' : 'Unicast'],
          ['Local?', r.isLocallyAdministered ? 'Yes' : 'No']],
        preview: tableHtml(['Format', 'Value'], [
          ['Colon', r.formats.colon], ['Uppercase colon', r.formats.upperColon],
          ['Dash', r.formats.dash], ['Cisco dotted', r.formats.cisco], ['Plain hex', r.formats.plain],
        ]) + `<p class="small">${r.notes.map(esc).join('<br>')}</p>`
          + `<p class="small muted">Built-in table holds ${Object.keys(OUI_TABLE).length} well-known OUIs.</p>`,
      };
    });
  wireCopyDownload(root, helpers, 'mac.txt');
  q(root, '[data-action="randomMac"]')?.addEventListener('click', () => {
    const input = q(root, '[data-field="mac"]');
    if (input) { input.value = randomMac(); update(); }
  });
}

function mountWifi(root, helpers, uid) {
  let lastQr = null; let lastOpts = null;
  liveTool(root, helpers,
    intro('Make a Wi-Fi join QR code and printable card. WPA3 networks are encoded as WPA in the QR payload, as the Wi-Fi QR spec requires. Anyone who scans the code gets the password — only share it with people you trust.')
    + grid2(
      textIn(uid, 'ssid', 'Network name (SSID)', 'HomeWiFi')
      + field(uid, 'password', 'Password',
        `<input id="${uid}-password" class="input" data-field="password" type="password" value="correct-horse-battery" autocomplete="off">`)
      + checkIn('showPw', 'Show password')
      + selectIn(uid, 'security', 'Security', [['WPA', 'WPA / WPA2'], ['WPA3', 'WPA3 (encoded as WPA)'],
        ['WEP', 'WEP (legacy)'], ['nopass', 'Open / no password']], 'WPA')
      + checkIn('hidden', 'Hidden network (SSID not broadcast)')
      + btnRow(btn('downloadPng', 'Download QR PNG', true) + btn('downloadSvg', 'Download QR SVG')
        + btn('downloadCard', 'Download printable card (HTML)')),
      outputBox(uid, 'QR payload & card text', 10, 'wifi.txt') + copyDownloadRow() + statsBox() + previewBox('QR code & card')),
    () => {
      const pwInput = q(root, '[data-field="password"]');
      if (pwInput) pwInput.type = fieldChecked(root, 'showPw') ? 'text' : 'password';
      const opts = {
        ssid: fieldVal(root, 'ssid'), password: fieldVal(root, 'password'),
        security: fieldVal(root, 'security'), hidden: fieldChecked(root, 'hidden'),
      };
      const payload = wifiQrPayload(opts);
      lastOpts = opts;
      lastQr = encodeQr(payload, { ecc: 'M' });
      const svg = qrToSvg(lastQr.modules, { scale: 7 });
      const card = '<div style="text-align:center;border:2px dashed var(--border,#2a3a32);border-radius:14px;padding:1rem">'
        + `<h3 style="margin:.2rem 0">Wi-Fi: ${esc(opts.ssid)}</h3>`
        + `<div style="display:inline-block;background:#fff;padding:.5rem;border-radius:10px">${svg}</div>`
        + (opts.security === 'nopass' ? '<p>Open network — no password.</p>'
          : `<p>Password: <strong>${esc(opts.password)}</strong></p>`)
        + '<p class="muted small">Point your phone camera at the code to join.</p></div>';
      return {
        output: `${payload}\n\n${wifiCardText(opts)}`,
        stats: [['SSID', opts.ssid], ['Security', opts.security], ['QR version', String(lastQr.version)],
          ['Hidden', opts.hidden ? 'Yes' : 'No']],
        preview: card,
        status: 'QR ready — warning: anyone who scans it learns the password.',
      };
    });
  wireCopyDownload(root, helpers, 'wifi.txt');
  q(root, '[data-action="downloadSvg"]')?.addEventListener('click', () => {
    if (lastQr) helpers.download('wifi-qr.svg', qrToSvg(lastQr.modules, { scale: 10 }));
  });
  q(root, '[data-action="downloadCard"]')?.addEventListener('click', () => {
    if (!lastQr || !lastOpts) return;
    const svg = qrToSvg(lastQr.modules, { scale: 10 });
    const html = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Wi-Fi card</title></head>'
      + '<body style="font-family:system-ui,sans-serif;text-align:center;padding:2rem">'
      + `<h1>Wi-Fi: ${esc(lastOpts.ssid)}</h1>${svg}`
      + (lastOpts.security === 'nopass' ? '<p>Open network — no password.</p>'
        : `<p>Password: <strong>${esc(lastOpts.password)}</strong></p>`)
      + '<p>Point your phone camera at the code to join.</p></body></html>';
    helpers.download('wifi-card.html', html);
  });
  q(root, '[data-action="downloadPng"]')?.addEventListener('click', () => {
    if (!lastQr) return;
    const scale = 16; const margin = 4;
    const size = (lastQr.modules.length + margin * 2) * scale;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#000000';
    lastQr.modules.forEach((row, y) => row.forEach((cell, x) => {
      if (cell) ctx.fillRect((x + margin) * scale, (y + margin) * scale, scale, scale);
    }));
    canvas.toBlob((blob) => {
      if (!blob) { helpers.setStatus('PNG export failed in this browser.', 'error'); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'wifi-qr.png'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      helpers.setStatus('Downloaded wifi-qr.png.', 'ok');
    }, 'image/png');
  });
}

function mountTypes(root, helpers, uid) {
  const sample = JSON.stringify({
    id: 42, name: 'Jane Doe', email: 'jane@example.co.uk', active: true,
    address: { line1: '1 High Street', postcode: 'SW1A 1AA', country: 'GB' },
    tags: ['admin', 'beta'],
    orders: [
      { id: 1001, total: 59.99, note: 'Gift wrap' },
      { id: 1002, total: 12.5 },
    ],
    nickname: null,
  }, null, 2);
  liveTool(root, helpers,
    intro('Paste a JSON sample and get TypeScript interfaces, a Zod schema, Python dataclasses and a JSON Schema. Arrays of objects are merged — fields missing from some items become optional, mixed types become unions.')
    + grid2(
      areaIn(uid, 'json', 'JSON sample', sample, 16)
      + textIn(uid, 'rootName', 'Root type name', 'User')
      + selectIn(uid, 'format', 'Output format', [['typescript', 'TypeScript interfaces'],
        ['zod', 'Zod schema'], ['python', 'Python dataclass'], ['jsonSchema', 'JSON Schema']], 'typescript'),
      outputBox(uid, 'Generated types', 20, 'types.txt') + copyDownloadRow() + statsBox() + previewBox('All formats at a glance')),
    () => {
      const format = fieldVal(root, 'format');
      const r = generateTypes(fieldVal(root, 'json'), { rootName: fieldVal(root, 'rootName') || 'Root' });
      const output = format === 'jsonSchema' ? r.jsonSchemaText : r[format];
      const preview = ['typescript', 'zod', 'python'].map((f) =>
        `<h3 style="text-transform:capitalize">${f}</h3><pre style="overflow:auto;font-size:.82rem">${esc(r[f])}</pre>`).join('')
        + `<h3>JSON Schema</h3><pre style="overflow:auto;font-size:.82rem">${esc(r.jsonSchemaText)}</pre>`;
      return {
        output,
        stats: [['Root type', r.rootName], ['Format', format],
          ['Lines', String(output.split('\n').length)], ['Characters', String(output.length)]],
        preview,
      };
    });
  wireCopyDownload(root, helpers, 'types.txt');
}

function mountJwt(root, helpers, uid) {
  root.innerHTML = intro('Sign and verify HS256 JSON Web Tokens entirely in your browser (WebCrypto HMAC-SHA256). The secret is never stored or sent anywhere — but never paste a production secret into any website, including this one; use a test secret.')
    + grid2(
      areaIn(uid, 'header', 'Header (JSON)', '{\n  "alg": "HS256",\n  "typ": "JWT"\n}', 4)
      + areaIn(uid, 'payload', 'Payload (JSON)',
        '{\n  "sub": "1234567890",\n  "name": "John Doe",\n  "iat": 1516239022\n}', 6)
      + field(uid, 'secret', 'Secret (not stored)',
        `<input id="${uid}-secret" class="input" data-field="secret" type="password" value="" placeholder="your-256-bit-secret" autocomplete="off">`)
      + checkIn('showSecret', 'Show secret')
      + btnRow(btn('sign', 'Sign token', true) + btn('verify', 'Verify token below') + btn('decode', 'Decode only')),
      areaIn(uid, 'token', 'Token (sign output / paste to verify)',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c', 5)
      + outputBox(uid, 'Result', 12, 'jwt.txt') + copyDownloadRow() + statsBox() + previewBox('Decoded token'));
  const parseJsonField = (key, label) => {
    try { return JSON.parse(fieldVal(root, key)); }
    catch (e) { throw new Error(`${label} is not valid JSON: ${e.message}`); }
  };
  const showDecoded = (header, payload, extraLines = []) => {
    const exp = typeof payload?.exp === 'number' ? payload.exp : null;
    const expired = exp != null && Math.floor(Date.now() / 1000) >= exp;
    setPreview(root, `<h3>Header</h3><pre style="overflow:auto">${esc(JSON.stringify(header, null, 2))}</pre>`
      + `<h3>Payload</h3><pre style="overflow:auto">${esc(JSON.stringify(payload, null, 2))}</pre>`
      + (exp != null
        ? `<p>${expired ? '<span class="error">Expired</span>' : 'Expires'}: ${esc(new Date(exp * 1000).toLocaleString('en-GB'))} (${esc(new Date(exp * 1000).toISOString())})</p>`
        : '<p class="muted small">No exp claim — this token does not expire.</p>'));
    setStats(root, [['Algorithm', header?.alg ?? '—'], ['Subject', payload?.sub ?? '—'],
      ['Expires', exp != null ? new Date(exp * 1000).toISOString() : 'Never'],
      ['Expired?', exp == null ? 'n/a' : expired ? 'Yes' : 'No']]);
    return expired;
  };
  q(root, '[data-field="showSecret"]')?.addEventListener('change', (e) => {
    const s = q(root, '[data-field="secret"]');
    if (s) s.type = e.target.checked ? 'text' : 'password';
  });
  q(root, '[data-action="sign"]')?.addEventListener('click', async () => {
    try {
      const header = parseJsonField('header', 'Header');
      const payload = parseJsonField('payload', 'Payload');
      const token = await signJwtHS256({ header, payload, secret: fieldVal(root, 'secret') });
      q(root, '[data-field="token"]').value = token;
      setOutput(root, token);
      showDecoded(header, payload);
      helpers.setStatus('Signed. The secret was used only in this page and was not stored.', 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="verify"]')?.addEventListener('click', async () => {
    try {
      const r = await verifyJwtHS256(fieldVal(root, 'token'), fieldVal(root, 'secret'));
      if (r.header && r.payload) showDecoded(r.header, r.payload);
      setOutput(root, [
        r.valid ? 'VALID — signature matches and token is in date.' : `INVALID — ${r.error}`,
        `Expired: ${r.expired ? 'yes' : 'no'}`,
        `Expires at: ${r.expiresAt ?? '(no exp claim)'}`,
        '', 'Header:', JSON.stringify(r.header, null, 2),
        '', 'Payload:', JSON.stringify(r.payload, null, 2),
      ].join('\n'));
      helpers.setStatus(r.valid ? 'Token verified.' : r.error, r.valid ? 'ok' : 'error');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  q(root, '[data-action="decode"]')?.addEventListener('click', () => {
    try {
      const { header, payload } = decodeJwt(fieldVal(root, 'token'));
      showDecoded(header, payload);
      setOutput(root, 'Decoded only — signature NOT checked. Anyone can forge an unsigned-looking payload; use Verify with the secret.\n\n'
        + `Header:\n${JSON.stringify(header, null, 2)}\n\nPayload:\n${JSON.stringify(payload, null, 2)}`);
      helpers.setStatus('Decoded (signature not checked).', 'ok');
    } catch (e) { helpers.setStatus(e.message, 'error'); }
  });
  wireCopyDownload(root, helpers, 'jwt.txt');
  try {
    const { header, payload } = decodeJwt(fieldVal(root, 'token'));
    showDecoded(header, payload);
    setOutput(root, 'Example token loaded. Enter the secret "your-256-bit-secret" and press Verify, or Sign to reproduce it.');
  } catch { /* prefilled token always decodes */ }
}

function mountRegex(root, helpers, uid) {
  const categories = [...new Set(REGEX_LIBRARY.map((e) => e.category))];
  liveTool(root, helpers,
    intro('A library of common, tested regex patterns. Search or filter by category, copy a pattern, and type a test string to see which patterns match it live.')
    + grid2(
      textIn(uid, 'query', 'Search patterns', '')
      + selectIn(uid, 'category', 'Category',
        [['', 'All categories'], ...categories.map((c) => [c, c])], '')
      + textIn(uid, 'test', 'Test string (checked against every pattern shown)', 'jane.doe@example.co.uk')
      + '<p class="muted small">Patterns are shown without delimiters; flags are listed separately. Shape checks (postcode, card, IBAN…) still need proper validation for real data.</p>',
      outputBox(uid, 'Matching patterns', 12, 'regex.txt') + copyDownloadRow() + statsBox() + previewBox('Pattern cards')),
    () => {
      const entries = searchRegexLibrary(fieldVal(root, 'query'), fieldVal(root, 'category') || undefined);
      const test = fieldVal(root, 'test');
      const cards = entries.map((entry) => {
        const idx = REGEX_LIBRARY.indexOf(entry);
        let result = '';
        if (test) {
          let matches = false;
          try { matches = new RegExp(entry.pattern, entry.flags).test(test); } catch { matches = false; }
          result = matches
            ? ' <span class="chip" style="background:rgba(52,211,153,.25)">test string matches</span>'
            : ' <span class="chip">no match</span>';
        }
        return '<article style="border:1px solid var(--border,#2a3a32);border-radius:12px;padding:.8rem;margin:.6rem 0">'
          + `<strong>${esc(entry.name)}</strong> <span class="chip">${esc(entry.category)}</span>${result}`
          + `<p class="small muted" style="margin:.35rem 0">${esc(entry.description)}</p>`
          + `<code style="display:block;overflow:auto;font-size:.85rem;padding:.5rem;border-radius:8px;background:rgba(127,127,127,.12)">/${esc(entry.pattern)}/${esc(entry.flags)}</code>`
          + `<p class="small" style="margin:.35rem 0">Example: <code>${esc(entry.example)}</code></p>`
          + `<button type="button" class="btn btn-ghost" data-copy-idx="${idx}">Copy pattern</button></article>`;
      }).join('');
      return {
        output: entries.map((e) => `${e.name} [${e.category}]\n/${e.pattern}/${e.flags}\n${e.description}\nExample: ${e.example}`).join('\n\n'),
        stats: [['Patterns shown', String(entries.length)], ['Library size', String(REGEX_LIBRARY.length)],
          ['Categories', String(categories.length)]],
        preview: cards || '<p class="muted">No patterns match that search.</p>',
      };
    });
  wireCopyDownload(root, helpers, 'regex.txt');
  root.addEventListener('click', (e) => {
    const button = e.target.closest?.('[data-copy-idx]');
    if (!button) return;
    const entry = REGEX_LIBRARY[Number(button.dataset.copyIdx)];
    if (entry) { helpers.copy(entry.pattern); helpers.setStatus(`Copied the ${entry.name} pattern.`, 'ok'); }
  });
}

function mountBattery(root, helpers, uid) {
  liveTool(root, helpers,
    intro('Estimate charge time (with the usual slow-down above 80%) and runtime from capacity, charger power and efficiency. Give capacity as mAh + voltage, or set Wh directly (Wh wins when above zero).')
    + grid2(
      numIn(uid, 'mah', 'Capacity (mAh)', 5000, 'step="any" min="0"')
      + numIn(uid, 'voltage', 'Nominal voltage (V)', 3.7, 'step="any" min="0"')
      + numIn(uid, 'wh', '…or capacity (Wh, 0 = use mAh)', 0, 'step="any" min="0"')
      + numIn(uid, 'chargerWatts', 'Charger power (W, 0 = use amps × volts)', 25, 'step="any" min="0"')
      + numIn(uid, 'chargerAmps', 'Charger current (A)', 3, 'step="any" min="0"')
      + numIn(uid, 'chargerVolts', 'Charger voltage (V)', 5, 'step="any" min="0"')
      + numIn(uid, 'efficiency', 'Charging efficiency %', 85, 'step="any" min="1" max="100"')
      + numIn(uid, 'current', 'Current charge %', 20, 'step="any" min="0" max="100"')
      + numIn(uid, 'target', 'Target charge %', 100, 'step="any" min="0" max="100"')
      + numIn(uid, 'load', 'Load / drain (W)', 5, 'step="any" min="0"')
      + numIn(uid, 'degradation', 'Battery wear / degradation %', 0, 'step="any" min="0" max="95"'),
      outputBox(uid, 'Estimate', 14, 'battery.txt') + copyDownloadRow() + statsBox() + previewBox('Charge curve')),
    () => {
      const wh = fieldNum(root, 'wh');
      const watts = fieldNum(root, 'chargerWatts');
      const r = batteryCalc({
        capacityMah: fieldNum(root, 'mah'), voltage: fieldNum(root, 'voltage', 3.7),
        capacityWh: wh > 0 ? wh : undefined,
        chargerWatts: watts > 0 ? watts : undefined,
        chargerAmps: fieldNum(root, 'chargerAmps'), chargerVolts: fieldNum(root, 'chargerVolts', 5),
        efficiency: fieldNum(root, 'efficiency', 85),
        currentPercent: fieldNum(root, 'current'), targetPercent: fieldNum(root, 'target', 100),
        loadWatts: fieldNum(root, 'load') > 0 ? fieldNum(root, 'load') : undefined,
        degradationPercent: fieldNum(root, 'degradation'),
      });
      const lines = [
        `Capacity: ${fmtSmart(r.capacityWh)} Wh${r.capacityMah ? ` (${fmtSmart(r.capacityMah)} mAh @ ${r.voltage} V)` : ''}`,
        `Usable after ${r.degradationPercent}% wear: ${fmtSmart(r.usableWh)} Wh`,
        `Charger: ${fmtSmart(r.chargerWatts)} W at ${Math.round(r.efficiency * 100)}% efficiency`,
        `Charge ${r.currentPercent}% → ${r.targetPercent}%: ${r.chargeTimeText} (${fmtSmart(r.chargeHours)} h, ${fmtSmart(r.energyNeededWh)} Wh needed)`,
        r.hoursTo80 != null ? `  …reaching 80% after ${formatDuration(r.hoursTo80)}; the taper makes the rest slower.` : '',
        `Naive no-taper estimate would be ${formatDuration(r.naiveChargeHours)}.`,
        r.runtimeHours != null ? `Runtime at ${fmtSmart(r.loadWatts)} W load: ${r.runtimeText} (${fmtSmart(r.runtimeHours)} h from full, ${formatDuration(r.runtimeFromCurrentHours)} from ${r.currentPercent}%).` : '',
        '',
        ...r.notes,
      ].filter(Boolean);
      const points = r.curve.map((p) => ({ x: p.percent, y: round2(p.cumulativeHours ?? 0), xLabel: `${p.percent}%` }));
      return {
        output: lines.join('\n'),
        stats: [['Capacity', `${fmtSmart(r.capacityWh)} Wh`], ['Charge time', r.chargeTimeText],
          ['Runtime', r.runtimeText], ['Usable', `${fmtSmart(r.usableWh)} Wh`]],
        preview: '<p class="small muted" style="margin-top:0">Cumulative hours vs charge % — note the curve steepening after 80%.</p>'
          + lineChartSvg(points, { label: 'Charge curve: hours against percent' })
          + tableHtml(['Charge %', 'Time from start'],
            r.curve.map((p) => [`${p.percent}%`, formatDuration(p.cumulativeHours)])),
      };
    });
  wireCopyDownload(root, helpers, 'battery.txt');
}

function mountStopping(root, helpers, uid) {
  liveTool(root, helpers,
    intro('Thinking (reaction) distance plus braking distance from physics: braking = v² / (2·μ·g). Conditions set the friction coefficient μ. Estimates only — tyres, brakes, gradient, load and the driver all matter, so always leave a bigger gap.')
    + grid2(
      numIn(uid, 'speed', 'Speed', 30, 'step="any" min="0"')
      + selectIn(uid, 'unit', 'Speed unit', [['mph', 'mph'], ['kmh', 'km/h'], ['ms', 'm/s'], ['knots', 'knots']], 'mph')
      + selectIn(uid, 'condition', 'Road condition', [['dry', 'Dry (μ 0.7)'], ['wet', 'Wet (μ 0.4)'],
        ['snow', 'Packed snow (μ 0.2)'], ['ice', 'Ice (μ 0.1)']], 'dry')
      + numIn(uid, 'reaction', 'Reaction time (seconds)', 1.5, 'step="any" min="0"'),
      outputBox(uid, 'Stopping distance', 13, 'stopping-distance.txt') + copyDownloadRow() + statsBox()
      + previewBox('By speed (same conditions)')),
    () => {
      const condition = fieldVal(root, 'condition');
      const reactionSec = fieldNum(root, 'reaction', 1.5);
      const r = stoppingDistance({
        speed: fieldNum(root, 'speed'), unit: fieldVal(root, 'unit'), condition, reactionSec,
      });
      const speeds = [10, 20, 30, 40, 50, 60, 70];
      const rows = speeds.map((mph) => stoppingDistance({ speedMph: mph, condition, reactionSec }));
      const lines = [
        `Speed: ${fmtSmart(r.speedMph)} mph = ${fmtSmart(r.speedKmh)} km/h = ${fmtSmart(r.speedMs)} m/s = ${fmtSmart(r.speedKnots)} knots`,
        `Condition: ${r.condition} (μ = ${r.mu}), reaction time ${r.reactionSec} s`,
        `Thinking distance: ${fmtSmart(r.reactionMetres)} m (${fmtSmart(r.reactionFeet)} ft)`,
        `Braking distance:  ${fmtSmart(r.brakingMetres)} m (${fmtSmart(r.brakingFeet)} ft)`,
        `TOTAL STOPPING:    ${fmtSmart(r.totalMetres)} m (${fmtSmart(r.totalFeet)} ft, ${fmtSmart(r.totalYards)} yd, ≈${fmtSmart(r.carLengths)} car lengths)`,
        '',
        ...r.notes,
        'Disclaimer: an educational estimate, not a safety guarantee.',
      ];
      return {
        output: lines.join('\n'),
        stats: [['Total', `${fmtSmart(r.totalMetres)} m`], ['Thinking', `${fmtSmart(r.reactionMetres)} m`],
          ['Braking', `${fmtSmart(r.brakingMetres)} m`], ['Speed', `${fmtSmart(r.speedKmh)} km/h`]],
        preview: tableHtml(['mph', 'km/h', 'Thinking (m)', 'Braking (m)', 'Total (m)', 'Total (ft)'],
          rows.map((s) => [s.speedMph, fmtSmart(s.speedKmh), fmtSmart(s.reactionMetres),
            fmtSmart(s.brakingMetres), fmtSmart(s.totalMetres), fmtSmart(s.totalFeet)]))
          + lineChartSvg(rows.map((s) => ({ x: s.speedMph, y: s.totalMetres, xLabel: '70 mph' })),
            { label: 'Total stopping distance in metres against speed in mph' }),
      };
    });
  wireCopyDownload(root, helpers, 'stopping-distance.txt');
}

function mountCooking(root, helpers, uid) {
  const recipe = ['200g plain flour', '1 1/2 cups milk', '½ tsp salt', '2-3 cloves garlic, crushed',
    '2 eggs', '50g butter, melted', 'Salt and pepper to taste'].join('\n');
  const unitOptions = [['cup', 'cups'], ['tbsp', 'tbsp'], ['tsp', 'tsp'], ['ml', 'ml'], ['l', 'litres'],
    ['floz', 'fl oz'], ['g', 'grams'], ['kg', 'kg'], ['oz', 'oz'], ['lb', 'lb']];
  const ingredientOptions = [['', '(none — same-dimension only)'],
    ...Object.keys(INGREDIENT_DENSITIES).map((k) => [k, `${k} (≈${INGREDIENT_DENSITIES[k]} g/cup)`])];
  liveTool(root, helpers,
    intro('Scale a recipe between serving counts (fractions, ranges and unicode ½ all handled) and convert ingredient amounts between cups/spoons and grams using density approximations — weighing beats volume for baking.')
    + grid2(
      areaIn(uid, 'recipe', 'Ingredients (one per line)', recipe, 9)
      + numIn(uid, 'fromServings', 'Original servings', 4, 'step="any" min="0"')
      + numIn(uid, 'toServings', 'New servings', 6, 'step="any" min="0"')
      + '<h3>Ingredient converter</h3>'
      + textIn(uid, 'amount', 'Amount (fractions OK)', '1 1/2')
      + selectIn(uid, 'fromUnit', 'From', unitOptions, 'cup')
      + selectIn(uid, 'toUnit', 'To', unitOptions, 'g')
      + selectIn(uid, 'ingredient', 'Ingredient (for cup ↔ gram)', ingredientOptions, 'flour'),
      outputBox(uid, 'Scaled recipe & conversion', 16, 'recipe.txt') + copyDownloadRow() + statsBox() + previewBox('Scaled ingredients')),
    () => {
      const from = fieldNum(root, 'fromServings', 4);
      const to = fieldNum(root, 'toServings', 6);
      const scaled = scaleRecipe(fieldVal(root, 'recipe'), from, to);
      let conversion;
      try {
        const detail = convertIngredientDetail(fieldVal(root, 'amount'), fieldVal(root, 'fromUnit'),
          fieldVal(root, 'toUnit'), fieldVal(root, 'ingredient') || undefined);
        conversion = `${fieldVal(root, 'amount')} ${fieldVal(root, 'fromUnit')} = ${fmtSmart(detail.value)} ${fieldVal(root, 'toUnit')}`
          + (detail.note ? `\n${detail.note}` : '');
      } catch (e) { conversion = `Converter: ${e.message}`; }
      return {
        output: `Scaled ×${fmtSmart(to / from)} (${from} → ${to} servings):\n\n${scaled}\n\nConverter:\n${conversion}`,
        stats: [['Scale factor', `×${fmtSmart(to / from)}`], ['Servings', `${from} → ${to}`],
          ['Lines', String(scaled.split('\n').filter(Boolean).length)]],
        preview: '<ul style="margin:0;padding-left:1.2rem">'
          + scaled.split('\n').filter(Boolean).map((l) => `<li>${esc(l)}</li>`).join('') + '</ul>'
          + `<p class="small">${esc(conversion)}</p>`,
      };
    });
  wireCopyDownload(root, helpers, 'recipe.txt');
}

function mountSplitter(root, helpers, uid) {
  let seed = 0;
  let revealed = 0;
  let cacheKey = '';
  let cacheResult = null;
  let santaDraw = null;
  const names = ['Alex', 'Beth', 'Chris', 'Dana', 'Eli', 'Fay', 'Gus', 'Hana'].join('\n');
  const update = liveTool(root, helpers,
    intro('Split names into balanced random teams, a seeded single-elimination bracket (top seeds get byes), or a Secret Santa draw with no self-matches. Randomness uses crypto-grade shuffling on this device.')
    + grid2(
      areaIn(uid, 'names', 'Names (one per line, or comma-separated)', names, 9)
      + selectIn(uid, 'mode', 'Mode', [['teams', 'Random teams'], ['bracket', 'Tournament bracket'],
        ['santa', 'Secret Santa']], 'teams')
      + numIn(uid, 'teamCount', 'Number of teams', 2, 'step="1" min="1"')
      + numIn(uid, 'teamSize', '…or team size (0 = use team count)', 0, 'step="1" min="0"')
      + checkIn('shuffleBracket', 'Bracket: shuffle seeds (off = list order is seed order)')
      + areaIn(uid, 'avoid', 'Secret Santa: pairs to avoid, one per line (Giver > Receiver)', '', 3)
      + btnRow(btn('reshuffle', 'Reshuffle / redraw', true) + btn('revealNext', 'Secret Santa: reveal next')
        + btn('revealAll', 'Secret Santa: reveal all')),
      outputBox(uid, 'Result', 14, 'splitter.txt') + copyDownloadRow() + statsBox() + previewBox('Result')),
    () => {
      const key = [fieldVal(root, 'names'), fieldVal(root, 'mode'), fieldVal(root, 'teamCount'),
        fieldVal(root, 'teamSize'), fieldChecked(root, 'shuffleBracket'), fieldVal(root, 'avoid'),
        seed, revealed].join('|');
      if (key === cacheKey && cacheResult) return cacheResult;
      const list = parseNames(fieldVal(root, 'names'));
      const mode = fieldVal(root, 'mode');
      let result;
      if (mode === 'teams') {
        const size = fieldNum(root, 'teamSize');
        const teams = splitTeams(list, size > 0 ? { teamSize: size } : { teamCount: fieldNum(root, 'teamCount', 2) });
        const output = teams.map((team, i) => `Team ${i + 1} (${team.length}): ${team.join(', ')}`).join('\n');
        result = {
          output,
          stats: [['People', String(list.length)], ['Teams', String(teams.length)],
            ['Sizes', teams.map((t) => t.length).join(' / ')]],
          preview: teams.map((team, i) => `<h3>Team ${i + 1}</h3><p>${team.map((n) => `<span class="chip">${esc(n)}</span>`).join(' ')}</p>`).join(''),
        };
      } else if (mode === 'bracket') {
        const matches = tournamentBracket(list, { shuffle: fieldChecked(root, 'shuffleBracket') });
        const output = [`Single-elimination bracket — ${list.length} entrants, bracket size ${matches.size}, ${matches.rounds} rounds.`, '',
          ...matches.map((m) => `Match ${m.match}: ${m.label}`)].join('\n');
        result = {
          output,
          stats: [['Entrants', String(list.length)], ['Bracket size', String(matches.size)],
            ['Byes', String(matches.byes.length)], ['Rounds', String(matches.rounds)]],
          preview: tableHtml(['Match', 'Fixture'],
            matches.map((m) => [m.match, m.label])),
        };
      } else {
        const avoidPairs = fieldVal(root, 'avoid').split('\n').map((s) => s.trim()).filter(Boolean);
        const drawKey = ['santa-draw', fieldVal(root, 'names'), fieldVal(root, 'avoid'), seed].join('|');
        if (!santaDraw || santaDraw.key !== drawKey) {
          santaDraw = { key: drawKey, pairs: secretSanta(list, { avoidPairs }) };
        }
        const pairs = santaDraw.pairs;
        const shown = pairs.slice(0, revealed);
        const output = [
          'Secret Santa — reveal one by one so nobody sees the whole list.',
          'Privacy note: this page shows every pair once revealed; hand the device to each person in turn, or copy only their line.',
          '',
          ...shown.map((p) => `${p.giver} → buys for ${p.receiver}`),
          ...(revealed < pairs.length ? [`…${pairs.length - revealed} pair(s) still hidden.`] : ['All pairs revealed.']),
        ].join('\n');
        result = {
          output,
          stats: [['People', String(list.length)], ['Revealed', `${Math.min(revealed, pairs.length)} / ${pairs.length}`]],
          preview: shown.length
            ? tableHtml(['Giver', 'Buys for'], shown.map((p) => [p.giver, p.receiver]))
            : '<p class="muted">Draw ready. Press “reveal next” and hand the device to that giver — nobody needs to see the full list.</p>',
        };
      }
      cacheKey = key;
      cacheResult = result;
      return result;
    });
  wireCopyDownload(root, helpers, 'splitter.txt');
  q(root, '[data-action="reshuffle"]')?.addEventListener('click', () => {
    seed += 1; revealed = 0; cacheKey = ''; update();
  });
  q(root, '[data-action="revealNext"]')?.addEventListener('click', () => { revealed += 1; update(); });
  q(root, '[data-action="revealAll"]')?.addEventListener('click', () => { revealed = 9999; update(); });
}

const MOUNTERS = {
  'subnet-vlan-and-ipv4-wildcard-binary-visualizer': mountSubnet,
  'mac-address-vendor-oui-and-format-normalizer': mountMac,
  'wi-fi-qr-code-and-captive-portal-string-generator': mountWifi,
  'json-schema-and-typescript-zod-interface-generator': mountTypes,
  'jwt-signer-hs256-verifier-client-side': mountJwt,
  'regex-cheatsheet-and-common-pattern-library': mountRegex,
  'battery-charge-time-and-runtime-estimator': mountBattery,
  'brake-stopping-distance-and-speed-converter-mph-to-km-h': mountStopping,
  'cooking-and-recipe-scaler-ingredient-unit-converter': mountCooking,
  'random-team-bracket-and-secret-santa-group-splitter': mountSplitter,
};

export function mountCatJ(id, root, helpers = {}) {
  const h = { copy: () => {}, download: () => {}, setStatus: () => {}, ...(helpers || {}) };
  if (!root || typeof root !== 'object') return () => {};
  const mounter = MOUNTERS[id];
  if (!mounter) {
    root.innerHTML = `<p class="error">Unknown tool: ${esc(id)}</p>`;
    h.setStatus(`Unknown tool: ${id}`);
    return () => {};
  }
  mountSeq += 1;
  const uid = `cat-j-${mountSeq}`;
  root.dataset.toolId = id;
  mounter(root, h, uid);
  h.setStatus('Ready — runs entirely on this device. Nothing is uploaded.', 'ok');
  return () => { root.innerHTML = ''; };
}
