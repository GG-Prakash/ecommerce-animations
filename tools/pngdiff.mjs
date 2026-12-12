// node pngdiff.mjs <dir>  -> compares live_*.png vs clone_*.png (8-bit RGB/RGBA, non-interlaced)
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path';
function decode(f) {
  const b = fs.readFileSync(f); let o = 8, w, h, ct, idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), type = b.toString('ascii', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; }
    if (type === 'IDAT') idat.push(d);
    o += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0, up = y ? px[(y - 1) * stride + x] : 0, c = y && x >= bpp ? px[(y - 1) * stride + x - bpp] : 0;
      let v = line[x];
      if (ft === 1) v += a; else if (ft === 2) v += up; else if (ft === 3) v += (a + up) >> 1;
      else if (ft === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[y * stride + x] = v & 255;
    }
  }
  return { w, h, bpp, px };
}
const dir = process.argv[2];
for (const f of fs.readdirSync(dir).filter((f) => f.startsWith('live_')).sort()) {
  const c = path.join(dir, f.replace('live_', 'clone_'));
  if (!fs.existsSync(c)) continue;
  const A = decode(path.join(dir, f)), B = decode(c);
  if (A.w !== B.w || A.h !== B.h) { console.log(f, 'size mismatch'); continue; }
  let diff = 0; const rows = new Array(A.h).fill(0);
  for (let i = 0, n = A.w * A.h; i < n; i++) {
    let d = 0; for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(A.px[i * A.bpp + k] - B.px[i * B.bpp + k]));
    if (d > 24) { diff++; rows[Math.floor(i / A.w)]++; }
  }
  const bands = []; let start = -1;
  rows.forEach((r, y) => { if (r > A.w * 0.02 && start < 0) start = y; if ((r <= A.w * 0.02 || y === A.h - 1) && start >= 0) { bands.push(start + '-' + y); start = -1; } });
  console.log(f.replace('live_', '').padEnd(34), ((diff / (A.w * A.h)) * 100).toFixed(2) + '% differ', bands.slice(0, 6).join(' '));
}
