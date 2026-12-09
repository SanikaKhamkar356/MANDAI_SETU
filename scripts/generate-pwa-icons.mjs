/**
 * Generates crisp MANDISETU PNG app icons (180x180, 192x192, 512x512, maskable 512x512)
 * using pure Node zlib (zero external dependencies) for valid PWA WebAPK installation.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function makeCrcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
}
const CRC_TABLE = makeCrcTable();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function renderMandiSetuIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const padRatio = maskable ? 0.16 : 0.06;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = x / size;
      const ny = y / size;

      // Rounded rect mask for standard icon; full bleed for maskable
      let inside = true;
      if (!maskable) {
        const r = 0.22;
        const dx = Math.max(0, Math.max(r - nx, nx - (1 - r)));
        const dy = Math.max(0, Math.max(r - ny, ny - (1 - r)));
        inside = dx * dx + dy * dy <= r * r;
      }

      if (!inside) {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
        continue;
      }

      // Forest green background (#0B3B24 -> #14532D subtle vertical gradient)
      let r = Math.round(11 + ny * 9);
      let g = Math.round(59 + ny * 24);
      let b = Math.round(36 + ny * 9);

      // Map normalized coords inside emblem safe area
      const ex = (nx - 0.5) / (1 - padRatio * 2) + 0.5;
      const ey = (ny - 0.5) / (1 - padRatio * 2) + 0.5;

      // Amber sunrise arch
      const distArch = Math.hypot(ex - 0.5, (ey - 0.68) * 1.1);
      if (ey <= 0.68 && Math.abs(distArch - 0.34) < 0.042 && ex >= 0.16 && ex <= 0.84) {
        r = 217;
        g = 119;
        b = 6;
      }

      // Cream horizon line
      if (Math.abs(ey - 0.68) < 0.032 && ex >= 0.17 && ex <= 0.83) {
        r = 247;
        g = 245;
        b = 239;
      }

      // Vertical emerald stem
      if (Math.abs(ex - 0.5) < 0.035 && ey >= 0.24 && ey <= 0.68) {
        r = 16;
        g = 185;
        b = 129;
      }

      // Left leaf
      if ((ex - 0.36) * (ex - 0.36) / 0.022 + (ey - 0.34) * (ey - 0.34) / 0.012 <= 1 && ex <= 0.5) {
        r = 16;
        g = 185;
        b = 129;
      }

      // Right leaf (brighter emerald)
      if ((ex - 0.63) * (ex - 0.63) / 0.022 + (ey - 0.27) * (ey - 0.27) / 0.012 <= 1 && ex >= 0.5) {
        r = 52;
        g = 211;
        b = 153;
      }

      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = 255;
    }
  }

  return encodePng(size, size, buf);
}

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderMandiSetuIcon(180, false));
fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderMandiSetuIcon(192, false));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderMandiSetuIcon(512, false));
fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), renderMandiSetuIcon(512, true));

console.log('Generated valid PNG PWA icons in public/icons/');
