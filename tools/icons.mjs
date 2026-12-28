// Geometric balance scale emblem for Saudi Zakat vs CIT & WHT.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function distToSeg(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const len2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const s = n / 24;
  const stroke = 0.85 * s;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5, py = y + 0.5;
      const inFrame = Math.abs(px - n / 2) < n * 0.42 && Math.abs(py - n / 2) < n * 0.42;
      const d = Math.min(
        distToSeg(px, py, 12 * s, 5 * s, 12 * s, 18.5 * s),
        distToSeg(px, py, 6.5 * s, 8.5 * s, 17.5 * s, 8.5 * s),
        distToSeg(px, py, 8.5 * s, 18.5 * s, 15.5 * s, 18.5 * s),
        distToSeg(px, py, 6.5 * s, 8.5 * s, 4.5 * s, 13 * s),
        distToSeg(px, py, 6.5 * s, 8.5 * s, 8.5 * s, 13 * s),
        distToSeg(px, py, 4.5 * s, 13 * s, 8.5 * s, 13 * s),
        distToSeg(px, py, 17.5 * s, 8.5 * s, 15.5 * s, 13 * s),
        distToSeg(px, py, 17.5 * s, 8.5 * s, 19.5 * s, 13 * s),
        distToSeg(px, py, 15.5 * s, 13 * s, 19.5 * s, 13 * s)
      );
      const ink = inFrame && d <= stroke;
      data.writeUIntBE(ink ? 0xf5f3ec : 0x1d5c3b, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
