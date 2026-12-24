import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0;
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function blendPixel(buf, size, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= size || y >= size || a <= 0) return;
  const idx = (y * size + x) * 4;
  const srcA = Math.min(1, a);
  const dstA = buf[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * srcA + buf[idx] * dstA * (1 - srcA)) / outA);
  buf[idx + 1] = Math.round((g * srcA + buf[idx + 1] * dstA * (1 - srcA)) / outA);
  buf[idx + 2] = Math.round((b * srcA + buf[idx + 2] * dstA * (1 - srcA)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function roundedRectDist(px, py, cx, cy, hw, hh, rad) {
  const dx = Math.max(Math.abs(px - cx) - (hw - rad), 0);
  const dy = Math.max(Math.abs(py - cy) - (hh - rad), 0);
  return Math.hypot(dx, dy) - rad;
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const samples = 4; // 4x4 supersampling for crisp edges
  const cx = size / 2;
  const cy = size / 2;
  const pad = size * 0.04;
  const hw = size / 2 - pad;
  const hh = size / 2 - pad;
  const rad = size * 0.24;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sumR = 0, sumG = 0, sumB = 0, sumA = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = x + (sx + 0.5) / samples;
          const py = y + (sy + 0.5) / samples;
          const nx = px / size; // 0..1
          const ny = py / size; // 0..1

          // Background rounded square
          const d = roundedRectDist(px, py, cx, cy, hw, hh, rad);
          if (d > 0.5) continue;
          const bgAlpha = d < -0.5 ? 1 : 0.5 - d;

          // Deep forest green gradient (#047857 -> #064E3B)
          const t = Math.min(1, Math.max(0, ny * 0.85 + nx * 0.15));
          let r = 4 * (1 - t) + 6 * t;
          let g = 120 * (1 - t) + 78 * t;
          let b = 87 * (1 - t) + 59 * t;

          // Subtle inner warm amber border ring
          if (d > -size * 0.095 && d < -size * 0.055) {
            const gMix = size >= 32 ? 0.45 : 0.32;
            r = r * (1 - gMix) + 252 * gMix;
            g = g * (1 - gMix) + 211 * gMix;
            b = b * (1 - gMix) + 77 * gMix;
          }

          // Smooth sacred U-shaped Tilak curves (distance to smooth polyline) + golden flame
          const dx = nx - 0.5;
          const adx = Math.abs(dx);

          let drawGold = false;
          let drawIvory = false;

          // Smooth rounded U path: (x = 0.21*t, y) via cubic-like curve matching BrandLogo
          const uTop = 0.26;
          const uBottom = 0.65;
          if (ny >= uTop - 0.04 && ny <= uBottom + 0.06) {
            // Compute nearest distance to smooth U curve parameterized by t in [0..1]
            let minU = 999;
            for (let i = 0; i <= 28; i++) {
              const s = i / 28; // 0..1 from right tip through bottom to left (use symmetric adx)
              const cyU = uTop + (uBottom - uTop) * Math.sin(s * Math.PI * 0.5);
              const cxU = 0.215 * Math.cos(s * Math.PI * 0.5);
              const dist = Math.hypot(adx - cxU, ny - cyU);
              if (dist < minU) minU = dist;
            }
            if (minU <= 0.044) {
              drawIvory = true;
            }
          }

          // Central golden flame/tilak drop (smooth teardrop)
          if (ny >= 0.22 && ny <= 0.61) {
            const p = (ny - 0.22) / 0.39; // 0 top .. 1 bottom
            const flameWidth = 0.056 * Math.pow(Math.sin(p * Math.PI), 0.78);
            if (adx <= flameWidth) {
              drawGold = true;
              drawIvory = false;
            }
          }

          // Base temple pedestal bar (rounded ends)
          if (ny >= 0.755 && ny <= 0.805 && adx <= 0.27) {
            const capDist = Math.max(0, adx - 0.245);
            if (Math.hypot(capDist, ny - 0.78) <= 0.026) {
              drawGold = true;
              drawIvory = false;
            }
          }
          // Kalasam dot at top
          if (Math.hypot(dx, ny - 0.165) <= 0.036) {
            drawGold = true;
            drawIvory = false;
          }

          if (drawGold) {
            r = 251; g = 191; b = 36;
          } else if (drawIvory) {
            r = 255; g = 255; b = 255;
          }

          sumR += r * bgAlpha;
          sumG += g * bgAlpha;
          sumB += b * bgAlpha;
          sumA += bgAlpha;
        }
      }
      const n = samples * samples;
      const alpha = sumA / n;
      if (alpha > 0) {
        blendPixel(
          buf,
          size,
          x,
          y,
          Math.round(sumR / sumA),
          Math.round(sumG / sumA),
          Math.round(sumB / sumA),
          alpha
        );
      }
    }
  }
  return encodePNG(size, size, buf);
}

for (const size of [16, 32, 48, 128]) {
  const png = renderIcon(size);
  fs.writeFileSync(path.join(outDir, `icon${size}.png`), png);
  console.log(`Generated icon${size}.png (${png.length} bytes)`);
}
