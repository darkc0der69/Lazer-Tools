// Shared QR encoder (from scratch, byte mode) for vorhand.co.uk Tools.
// Used by Category C vCard tool (42) and Category D QR generator (60).
// Vanilla ES module: no imports, no external dependencies, no network.

/* ================= QR encoder (from scratch, byte mode) =================
   Shared by tool 42 now; Category D QR/barcode tool can reuse this.
   Reed-Solomon over GF(256), versions 1-40, ECC L/M/Q/H, mask chosen by
   penalty scoring. Tables are the QR specification constants. */

const QR_ECC_PER_BLOCK = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
const QR_NUM_BLOCKS = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 38, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};
const QR_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x; GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
})();
const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

function rsDivisor(degree) {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < result.length; j += 1) {
      result[j] = gfMul(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return result;
}
function rsRemainder(data, divisor) {
  const result = new Array(divisor.length).fill(0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    divisor.forEach((coef, i) => { result[i] ^= gfMul(coef, factor); });
  }
  return result;
}
export function qrRawDataModules(version) {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}
export function qrDataCodewords(version, ecc) {
  return Math.floor(qrRawDataModules(version) / 8)
    - QR_ECC_PER_BLOCK[ecc][version] * QR_NUM_BLOCKS[ecc][version];
}
export function qrByteCapacity(version, ecc) {
  const countBits = version <= 9 ? 8 : 16;
  return Math.floor((qrDataCodewords(version, ecc) * 8 - 4 - countBits) / 8);
}

export function encodeQr(text, { ecc = 'M' } = {}) {
  if (!QR_ECC_PER_BLOCK[ecc]) throw new Error('ECC level must be L, M, Q or H.');
  const data = new TextEncoder().encode(String(text ?? ''));
  if (!data.length) throw new Error('Nothing to encode.');
  let version = 0;
  for (let v = 1; v <= 40; v += 1) {
    if (data.length <= qrByteCapacity(v, ecc)) { version = v; break; }
  }
  if (!version) throw new Error(`Too much data for a QR code at ECC ${ecc} (max ${qrByteCapacity(40, ecc)} bytes).`);
  // bitstream: byte mode
  const bits = [];
  const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i -= 1) bits.push((val >>> i) & 1); };
  pushBits(0b0100, 4);
  pushBits(data.length, version <= 9 ? 8 : 16);
  for (const b of data) pushBits(b, 8);
  const capacityBits = qrDataCodewords(version, ecc) * 8;
  pushBits(0, Math.min(4, capacityBits - bits.length));
  while (bits.length % 8) bits.push(0);
  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    dataCodewords.push(bits.slice(i, i + 8).reduce((acc, bit) => (acc << 1) | bit, 0));
  }
  for (let pad = 0xec; dataCodewords.length < qrDataCodewords(version, ecc); pad ^= 0xec ^ 0x11) {
    dataCodewords.push(pad);
  }
  // split into blocks + ECC, interleave
  const numBlocks = QR_NUM_BLOCKS[ecc][version];
  const eccPerBlock = QR_ECC_PER_BLOCK[ecc][version];
  const totalCodewords = Math.floor(qrRawDataModules(version) / 8);
  const numShort = numBlocks - (totalCodewords % numBlocks);
  const shortLen = Math.floor(totalCodewords / numBlocks);
  const divisor = rsDivisor(eccPerBlock);
  const blocks = [];
  let k = 0;
  for (let i = 0; i < numBlocks; i += 1) {
    const datLen = shortLen - eccPerBlock + (i >= numShort ? 1 : 0);
    const block = dataCodewords.slice(k, k + datLen);
    k += datLen;
    blocks.push([...block, ...rsRemainder(block, divisor)]);
  }
  const result = [];
  const maxLen = Math.max(...blocks.map((b) => b.length));
  for (let i = 0; i < maxLen; i += 1) {
    blocks.forEach((block, bi) => {
      // skip the padding position in short blocks (data/ecc boundary)
      if (i === shortLen - eccPerBlock && bi < numShort) return;
      if (i < block.length) result.push(block[i]);
    });
  }
  return drawQr(version, ecc, result);
}

function qrAlignmentPositions(version, size) {
  if (version === 1) return [];
  const num = Math.floor(version / 7) + 2;
  const last = size - 7;
  const step = Math.round((last - 6) / (num - 1) / 2) * 2;
  const positions = [6];
  for (let i = num - 2; i >= 0; i -= 1) positions.push(last - i * step);
  return positions;
}

function drawQr(version, ecc, codewords) {
  const size = version * 4 + 17;
  let best = null;
  for (let mask = 0; mask < 8; mask += 1) {
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, dark) => {
      if (x >= 0 && x < size && y >= 0 && y < size) { modules[y][x] = dark; isFunc[y][x] = true; }
    };
    // timing
    for (let i = 0; i < size; i += 1) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    // finder patterns
    const finder = (cx, cy) => {
      for (let dy = -4; dy <= 4; dy += 1) {
        for (let dx = -4; dx <= 4; dx += 1) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          set(cx + dx, cy + dy, dist !== 2 && dist !== 4);
        }
      }
    };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    // alignment patterns
    const align = qrAlignmentPositions(version, size);
    for (const y of align) {
      for (const x of align) {
        const corner = (x === align[0] && y === align[0])
          || (x === align[0] && y === align[align.length - 1])
          || (x === align[align.length - 1] && y === align[0]);
        if (corner) continue;
        for (let dy = -2; dy <= 2; dy += 1) {
          for (let dx = -2; dx <= 2; dx += 1) {
            set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
          }
        }
      }
    }
    // reserve format bits (drawn after mask known, values set below)
    const drawFormat = (maskVal) => {
      const data = (QR_FORMAT_BITS[ecc] << 3) | maskVal;
      let rem = data;
      for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const bits = ((data << 10) | rem) ^ 0x5412;
      const get = (i) => ((bits >>> i) & 1) !== 0;
      for (let i = 0; i <= 5; i += 1) set(8, i, get(i));
      set(8, 7, get(6)); set(8, 8, get(7)); set(7, 8, get(8));
      for (let i = 9; i < 15; i += 1) set(14 - i, 8, get(i));
      for (let i = 0; i < 8; i += 1) set(size - 1 - i, 8, get(i));
      for (let i = 8; i < 15; i += 1) set(8, size - 15 + i, get(i));
      set(8, size - 8, true); // dark module
      return bits;
    };
    drawFormat(mask);
    // version info
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i += 1) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const bits = (version << 12) | rem;
      for (let i = 0; i < 18; i += 1) {
        const dark = ((bits >>> i) & 1) !== 0;
        set(Math.floor(i / 3), size - 11 + (i % 3), dark);
        set(size - 11 + (i % 3), Math.floor(i / 3), dark);
      }
    }
    // data placement, zigzag from bottom-right, skipping column 6
    const totalBits = codewords.length * 8;
    let bitIdx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert += 1) {
        for (let j = 0; j < 2; j += 1) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFunc[y][x] && bitIdx < totalBits) {
            let dark = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
            bitIdx += 1;
            if (qrMaskBit(mask, x, y)) dark = !dark;
            modules[y][x] = dark;
          }
        }
      }
    }
    const penalty = qrPenalty(modules, size);
    if (!best || penalty < best.penalty) best = { modules, mask, penalty };
  }
  return { version, size, ecc, mask: best.mask, modules: best.modules };
}
function qrMaskBit(mask, x, y) {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: { const p = x * y; return (p % 2) + (p % 3) === 0; }
    case 6: { const p = x * y; return ((p % 2) + (p % 3)) % 2 === 0; }
    case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return false;
  }
}
function qrPenalty(modules, size) {
  let penalty = 0;
  const lines = [];
  for (let y = 0; y < size; y += 1) lines.push(modules[y]);
  for (let x = 0; x < size; x += 1) lines.push(modules.map((row) => row[x]));
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= size; i += 1) {
      if (i < size && line[i] === line[i - 1]) run += 1;
      else { if (run >= 5) penalty += 3 + (run - 5); run = 1; }
    }
    const s = line.map((d) => (d ? '1' : '0')).join('');
    for (const pat of ['00001011101', '10111010000']) {
      let idx = s.indexOf(pat);
      while (idx >= 0) { penalty += 40; idx = s.indexOf(pat, idx + 1); }
    }
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const c = modules[y][x];
      if (modules[y][x + 1] === c && modules[y + 1][x] === c && modules[y + 1][x + 1] === c) penalty += 3;
    }
  }
  const dark = modules.flat().filter(Boolean).length;
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  penalty += Math.max(0, k) * 10;
  return penalty;
}
export function qrToSvg(modules, { scale = 8, margin = 4, dark = '#000000', light = '#ffffff' } = {}) {
  const size = modules.length;
  const dim = (size + margin * 2) * scale;
  let path = '';
  modules.forEach((row, y) => row.forEach((cell, x) => {
    if (cell) path += `M${(x + margin) * scale} ${(y + margin) * scale}h${scale}v${scale}h-${scale}z`;
  }));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${dim}" height="${dim}" viewBox="0 0 ${dim} ${dim}">`
    + `<rect width="${dim}" height="${dim}" fill="${light}"/><path d="${path}" fill="${dark}"/></svg>`;
}
export function qrFormatBits(ecc, mask) {
  const data = (QR_FORMAT_BITS[ecc] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}
