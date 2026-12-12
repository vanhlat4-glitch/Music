// Processes design/stage-layers/* + design/references/target-hero.webp into public/stage/*.
// Usage: npm run stage
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = (f) => path.join(root, 'design/stage-layers', f);
const OUT = path.join(root, 'public/stage');
fs.mkdirSync(OUT, { recursive: true });

const SCALE = 2;
const WEBP = { quality: 85, effort: 6, smartSubsample: true };

// Gemini sparkle watermark rectangle on the 1270x800 sources (sparkle ~ x1124-1176, y655-705).
const WM = { x: 1108, y: 640, w: 84, h: 80 };
const FEATHER = 10;

async function loadRGBA(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: Buffer.from(data), w: info.width, h: info.height };
}

/** Patch the watermark rect from the floor texture 110px to the left, matching the surrounding
 *  colour level (ring mean offset) and blending with a feathered mask so there is no seam. */
function inpaintWatermark({ data, w }, ch) {
  const SHIFT = 110;
  const ring = (cx0, cy0) => {
    const sum = [0, 0, 0];
    let n = 0;
    for (let y = -6; y < WM.h + 6; y++)
      for (let x = -6; x < WM.w + 6; x++) {
        if (x >= 0 && x < WM.w && y >= 0 && y < WM.h) continue;
        const i = ((cy0 + y) * w + cx0 + x) * ch;
        for (let c = 0; c < 3; c++) sum[c] += data[i + c];
        n++;
      }
    return sum.map((s) => s / n);
  };
  const tgt = ring(WM.x, WM.y);
  const src = ring(WM.x - SHIFT, WM.y);
  const off = tgt.map((t, c) => t - src[c]);
  const orig = Buffer.from(data);
  for (let y = 0; y < WM.h; y++)
    for (let x = 0; x < WM.w; x++) {
      const d = Math.min(x, y, WM.w - 1 - x, WM.h - 1 - y);
      const m = Math.min(1, (d + 1) / FEATHER);
      const di = ((WM.y + y) * w + WM.x + x) * ch;
      const si = ((WM.y + y) * w + WM.x - SHIFT + x) * ch;
      for (let c = 0; c < 3; c++) {
        const v = orig[si + c] + off[c];
        data[di + c] = Math.max(0, Math.min(255, Math.round(orig[di + c] * (1 - m) + v * m)));
      }
    }
}

/** Layers that already carry (or need) alpha: clean it up.
 *  1. near-white, near-neutral pixels are leftover background -> transparent
 *  2. clear the watermark rect
 *  3. decontaminate: semi-transparent light neutral pixels (white halo) are darkened and
 *     their alpha reduced; warm pixels (lamp lenses, wood) are untouched. */
function cleanAlpha({ data, w, h }) {
  for (let i = 0; i < w * h * 4; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    if (mn >= 238 && mx - mn <= 10) data[i + 3] = 0;
  }
  for (let y = WM.y; y < WM.y + WM.h; y++)
    for (let x = WM.x; x < WM.x + WM.w; x++) data[(y * w + x) * 4 + 3] = 0;
  for (let i = 0; i < w * h * 4; i += 4) {
    const a = data[i + 3];
    if (a === 0 || a === 255) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    const neutralLight = mn > 110 && mx - mn < 40 && b > r * 0.9;
    if (neutralLight) {
      // un-premultiply against white: remove the white contribution (1-a)*255
      const k = Math.max(0, mn - (255 - a)) / Math.max(mn, 1);
      for (let c = 0; c < 3; c++) data[i + c] = Math.round(data[i + c] * Math.min(1, k + 0.15));
      data[i + 3] = Math.round(a * 0.8);
    }
  }
}

function sharpFromRaw({ data, w, h }, ch = 4) {
  return sharp(data, { raw: { width: w, height: h, channels: ch } });
}

const up = (s, w, h) =>
  s.resize(w * SCALE, h * SCALE, { kernel: 'lanczos3' }).sharpen({ sigma: 0.7, m1: 0.8, m2: 1.2 });

async function main() {
  // --- backdrop (no alpha) ---
  const bd = await loadRGBA(L('backdrop.webp'));
  inpaintWatermark(bd, 4);
  await up(sharpFromRaw(bd).removeAlpha(), bd.w, bd.h).webp(WEBP).toFile(path.join(OUT, 'backdrop.webp'));

  // --- hero fallback (target hero, watermark removed) ---
  const hero = await loadRGBA(path.join(root, 'design/references/target-hero.webp'));
  inpaintWatermark(hero, 4);
  await up(sharpFromRaw(hero).removeAlpha(), hero.w, hero.h).webp(WEBP).toFile(path.join(OUT, 'hero-fallback.webp'));

  // --- curtains: split in the middle, same canvas as backdrop ---
  const cu = await loadRGBA(L('curtains-sides-whitebg.webp'));
  cleanAlpha(cu);
  const mid = Math.floor(cu.w / 2);
  for (const side of ['left', 'right']) {
    const d = Buffer.from(cu.data);
    for (let y = 0; y < cu.h; y++)
      for (let x = 0; x < cu.w; x++) {
        const keep = side === 'left' ? x < mid : x >= mid;
        if (!keep) d[(y * cu.w + x) * 4 + 3] = 0;
      }
    await up(sharpFromRaw({ data: d, w: cu.w, h: cu.h }), cu.w, cu.h)
      .webp({ ...WEBP, alphaQuality: 100 })
      .toFile(path.join(OUT, `curtain-${side}.webp`));
  }

  // --- truss ---
  const tr = await loadRGBA(L('truss-whitebg.png'));
  cleanAlpha(tr);
  await up(sharpFromRaw(tr), tr.w, tr.h).webp({ ...WEBP, alphaQuality: 100 }).toFile(path.join(OUT, 'truss.webp'));

  for (const f of fs.readdirSync(OUT)) console.log(f, Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + 'KB');
}

// ---------------------------------------------------------------------------
// Grading: pre-bake the warm/dark look so the page needs no CSS filter / blend layers at runtime.
// Reads public/stage/{backdrop,truss,curtain-*}.webp, writes g-*.webp and beams.webp.
// ---------------------------------------------------------------------------
const mixSepia = (k) => {
  const sep = [[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]];
  return sep.map((row, i) => row.map((v, j) => v * k + (i === j ? 1 - k : 0)));
};

async function gradeOne(name, { b, s, sep, a, c }) {
  const src = path.join(OUT, name);
  const meta = await sharp(src).metadata();
  const lin = meta.hasAlpha ? [[a, a, a, 1], [c, c, c, 0]] : [[a, a, a], [c, c, c]];
  await sharp(src)
    .modulate({ brightness: b, saturation: s })
    .recomb(mixSepia(sep))
    .linear(...lin)
    .webp({ ...WEBP, alphaQuality: 100 })
    .toFile(path.join(OUT, 'g-' + name));
}

function beamsSvg() {
  const W = 1270, H = 800;
  const beam = (lx, ly, tx, ty, w, op, blur) =>
    `<polygon points="${lx - 5},${ly} ${lx + 5},${ly} ${tx + w},${ty} ${tx - w},${ty}" fill="url(#bg)" opacity="${op}" filter="url(#bl${blur})"/>`;
  const glow = (x, y, r, k = 1) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gl)" opacity="${k}"/><circle cx="${x}" cy="${y}" r="${r * 0.14}" fill="#fff8e6"/>`;
  let body = '';
  const sides = [[180, 127, 300, 470, 75], [263, 190, 392, 520, 62], [375, 195, 475, 520, 55]];
  for (const [lx, ly, tx, ty, w] of sides) {
    body += beam(lx, ly, tx, ty, w, 0.95, 16) + beam(W - lx, ly, W - tx, ty, w, 0.95, 16);
  }
  body += beam(635, 0, 635, 540, 190, 0.65, 28);
  // warm pools: behind the disc and on the floor
  body += `<ellipse cx="635" cy="445" rx="270" ry="310" fill="url(#pool)" opacity="0.5" filter="url(#bl48)"/>`;
  body += `<ellipse cx="635" cy="655" rx="470" ry="105" fill="url(#floor)" opacity="1" filter="url(#bl30)"/>`;
  // lamp heads on the truss (+ the four the painted truss lacks) and the footlights
  for (const [x, y] of [[375, 195], [455, 180], [543, 190], [730, 188], [813, 182], [893, 188], [180, 127], [263, 190], [1005, 190], [1090, 127]])
    body += glow(x, y, 34, 0.95);
  for (const [x, y] of [[50, 622], [140, 604], [1130, 604], [1218, 622]]) {
    body += glow(x, y, 42, 1);
    body += `<rect x="${x - 4}" y="${y + 14}" width="8" height="85" fill="url(#bg)" opacity="0.8" filter="url(#bl4)"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}">
<defs>
${[4, 16, 28, 30, 48].map((n) => `<filter id="bl${n}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${n}"/></filter>`).join('')}
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd590" stop-opacity="0.75"/><stop offset="0.6" stop-color="#ffbe70" stop-opacity="0.22"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></linearGradient>
<radialGradient id="gl"><stop offset="0" stop-color="#fff2cf" stop-opacity="1"/><stop offset="0.18" stop-color="#ffdc9a" stop-opacity="0.85"/><stop offset="0.45" stop-color="#ffb860" stop-opacity="0.28"/><stop offset="1" stop-color="#ff9a40" stop-opacity="0"/></radialGradient>
<radialGradient id="pool"><stop offset="0" stop-color="#ffc878" stop-opacity="0.55"/><stop offset="1" stop-color="#ff9a40" stop-opacity="0"/></radialGradient>
<radialGradient id="floor"><stop offset="0" stop-color="#ffb866" stop-opacity="0.7"/><stop offset="0.6" stop-color="#ff9a44" stop-opacity="0.25"/><stop offset="1" stop-color="#ff8a30" stop-opacity="0"/></radialGradient>
</defs>${body}</svg>`;
}

async function grade() {
  await gradeOne('backdrop.webp', { b: 1.08, s: 0.95, sep: 0.2, a: 1.15, c: -14 });
  await gradeOne('truss.webp', { b: 0.8, s: 0.9, sep: 0.1, a: 1, c: 0 });
  await gradeOne('curtain-left.webp', { b: 0.74, s: 0.8, sep: 0.2, a: 1.05, c: -6 });
  await gradeOne('curtain-right.webp', { b: 0.74, s: 0.8, sep: 0.2, a: 1.05, c: -6 });
  await sharp(Buffer.from(beamsSvg())).webp({ quality: 82, effort: 6, alphaQuality: 90 }).toFile(path.join(OUT, 'beams.webp'));
  for (const f of fs.readdirSync(OUT)) console.log(f, Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + 'KB');
}

const gradeOnly = process.argv.includes('--grade-only');
(gradeOnly ? Promise.resolve() : main()).then(grade).catch((e) => { console.error(e); process.exit(1); });
