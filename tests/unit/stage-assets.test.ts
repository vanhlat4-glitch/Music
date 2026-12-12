import { describe, it, expect } from 'vitest';
import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';

const dir = path.resolve(__dirname, '../../public/stage');
const names = ['backdrop', 'curtain-left', 'curtain-right', 'truss', 'hero-fallback'];
const file = (n: string) => path.join(dir, `${n}.webp`);

async function raw(n: string) {
  const { data, info } = await sharp(file(n)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x: number, y: number) => {
    const i = (y * info.width + x) * 4;
    return { r: data[i], g: data[i + 1], b: data[i + 2], a: data[i + 3] };
  };
  return { info, px };
}

// Gemini sparkle watermark sits near (1150,680) on the 1270x800 source => (2300,1360) at 2x.
async function maxLuma(n: string) {
  const { px } = await raw(n);
  let max = 0;
  for (let y = 1320; y <= 1400; y++)
    for (let x = 2260; x <= 2340; x++) {
      const p = px(x, y);
      max = Math.max(max, 0.299 * p.r + 0.587 * p.g + 0.114 * p.b);
    }
  return max;
}

describe('stage assets', () => {
  it.each(names)('%s.webp exists', (n) => {
    expect(fs.existsSync(file(n))).toBe(true);
  });

  it('backdrop is >= 2400 wide, no alpha', async () => {
    const m = await sharp(file('backdrop')).metadata();
    expect(m.width).toBeGreaterThanOrEqual(2400);
    expect(m.hasAlpha).toBe(false);
  });

  it('layers share the backdrop canvas size', async () => {
    const b = await sharp(file('backdrop')).metadata();
    for (const n of ['curtain-left', 'curtain-right', 'truss', 'hero-fallback']) {
      const m = await sharp(file(n)).metadata();
      expect([m.width, m.height]).toEqual([b.width, b.height]);
    }
  });

  it.each(['curtain-left', 'curtain-right', 'truss'])('%s has alpha', async (n) => {
    expect((await sharp(file(n)).metadata()).hasAlpha).toBe(true);
  });

  it('curtains: top-centre transparent, curtain body opaque, each only its side', async () => {
    const L = await raw('curtain-left');
    const R = await raw('curtain-right');
    expect(L.px(1270, 200).a).toBe(0);
    expect(R.px(1270, 200).a).toBe(0);
    expect(L.px(500, 600).a).toBe(255);
    expect(R.px(2040, 600).a).toBe(255);
    expect(L.px(2040, 600).a).toBe(0);
    expect(R.px(500, 600).a).toBe(0);
  });

  it('truss: empty below the rig, opaque metal and lamp lens kept', async () => {
    const T = await raw('truss');
    expect(T.px(1270, 1200).a).toBe(0);
    // lamp lens at ~ (180,127) in 1270x800 source
    const lens = T.px(360, 254);
    expect(lens.a).toBeGreaterThan(240);
    expect(lens.r).toBeGreaterThan(150);
  });

  it('no sparkle watermark remains', async () => {
    expect(await maxLuma('hero-fallback')).toBeLessThan(150);
    expect(await maxLuma('backdrop')).toBeLessThan(150);
    for (const n of ['curtain-left', 'curtain-right', 'truss']) {
      const { px } = await raw(n);
      expect(px(2300, 1360).a).toBe(0);
    }
  });

  it.each(names)('%s.webp stays under 700KB', (n) => {
    expect(fs.statSync(file(n)).size).toBeLessThan(700 * 1024);
  });
});
