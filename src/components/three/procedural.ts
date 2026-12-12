import {
  CanvasTexture,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';

/**
 * Texture thủ tục (vẽ bằng canvas) cho Vinyl / Turntable / StageFloor.
 * Mỗi texture chỉ sinh MỘT lần rồi cache ở mức module. Chỉ gọi ở client (cần `document`).
 */

const cache = new Map<string, CanvasTexture>();

function memo(key: string, build: () => CanvasTexture): CanvasTexture {
  let tex = cache.get(key);
  if (!tex) {
    tex = build();
    cache.set(key, tex);
  }
  return tex;
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('Canvas 2D không khả dụng');
  return { canvas, ctx };
}

/** Hash 0..1 ổn định, không cần Math.random (kết quả lặp lại được). */
function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export interface GrooveTextures {
  normalMap: CanvasTexture;
  roughnessMap: CanvasTexture;
  anisotropyMap: CanvasTexture;
}

/** Tổng thời gian (ms) đã dùng để dựng texture thủ tục (để đo / ghi log). */
export let textureBuildMs = 0;

function timed<T>(label: string, fn: () => T): T {
  const t0 = performance.now();
  const out = fn();
  const dt = performance.now() - t0;
  textureBuildMs += dt;
  if (process.env.NODE_ENV !== 'production') console.info(`[procedural] ${label}: ${dt.toFixed(1)}ms`);
  return out;
}

/** Rãnh khoảng 7 texel mỗi chu kỳ: trên Nyquist (2 texel) nên không bị moire ở mip0. */
const GROOVE_TEXELS = 7;

/**
 * Rãnh đĩa: texture phẳng nhìn từ trên xuống (u,v ∈ [0,1] ↔ x,y ∈ [-R, R]).
 * - normalMap: vân đồng tâm, có khoảng nghỉ giữa các bài và vành "dead wax".
 * - roughnessMap: nền nhám + xước theo góc (bất đối xứng để thấy đĩa quay).
 * - anisotropyMap: hướng tiếp tuyến -> dải sáng hình quạt. DÙNG CHUNG cho mọi kích thước (256²).
 * `size` = cạnh texture (12″: 1024, 7″: 512). Hồ sơ rãnh tính theo bảng tra bán kính nên mỗi pixel chỉ là tra bảng.
 */
export function getGrooveTextures(labelRatio: number, size = 1024): GrooveTextures {
  const key = `groove:${labelRatio.toFixed(3)}:${size}`;
  const lut = () => buildLut(labelRatio, size);
  const normalMap = memo(`${key}:n`, () => timed(`normal ${size}`, () => buildNormal(size, lut())));
  const roughnessMap = memo(`${key}:r`, () => timed(`roughness ${size}`, () => buildRoughness(size, lut())));
  const anisotropyMap = memo('aniso', () => timed('aniso 256', buildAnisotropy));
  return { normalMap, roughnessMap, anisotropyMap };
}

interface Lut {
  n: number;
  nx: Float32Array; // hệ số pháp tuyến theo hướng bán kính (đã chuẩn hoá)
  nz: Float32Array;
  rough: Float32Array;
}

function buildLut(labelRatio: number, size: number): Lut {
  const n = size * 2;
  const nx = new Float32Array(n);
  const nz = new Float32Array(n);
  const rough = new Float32Array(n);
  const pitch = GROOVE_TEXELS / (size / 2); // đơn vị bán kính đĩa
  const deadWaxOuter = labelRatio * 1.14;
  const lead = 0.972;
  const span = lead - deadWaxOuter;
  const strength = 0.4;
  for (let i = 0; i < n; i++) {
    const r = i / (n - 1);
    let slope = 0;
    let smooth = true;
    if (r > labelRatio && r > deadWaxOuter && r < lead) {
      const t = (r - deadWaxOuter) / span;
      let gap = false;
      for (let k = 1; k <= 4; k++) {
        const c = k / 5 + (k % 2 ? 0.015 : -0.012);
        if (Math.abs(t - c) < 0.006) gap = true;
      }
      if (!gap) {
        smooth = false;
        slope = Math.cos((r / pitch) * Math.PI * 2) * (0.82 + 0.18 * Math.sin(r * 61));
      }
    }
    const s = slope * strength;
    const len = Math.hypot(s, 1);
    nx[i] = s / len;
    nz[i] = 1 / len;
    rough[i] = smooth ? 0.38 : 0.46 + 0.09 * Math.abs(slope);
  }
  return { n, nx, nz, rough };
}

function finish(canvas: HTMLCanvasElement, mips: boolean) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = NoColorSpace;
  tex.anisotropy = 8;
  if (mips) {
    tex.generateMipmaps = true;
    tex.minFilter = LinearMipmapLinearFilter;
  }
  tex.needsUpdate = true;
  return tex;
}

function buildNormal(size: number, lut: Lut) {
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const last = lut.n - 1;
  for (let py = 0; py < size; py++) {
    const y = 1 - ((py + 0.5) / size) * 2;
    for (let px = 0; px < size; px++) {
      const x = ((px + 0.5) / size) * 2 - 1;
      const r = Math.sqrt(x * x + y * y);
      const i = (py * size + px) * 4;
      if (r >= 1) {
        data[i] = 128;
        data[i + 1] = 128;
        data[i + 2] = 255;
        data[i + 3] = 255;
        continue;
      }
      const k = (r * last) | 0;
      const inv = r > 1e-5 ? lut.nx[k] / r : 0;
      data[i] = ((x * inv * 0.5 + 0.5) * 255) | 0;
      data[i + 1] = ((y * inv * 0.5 + 0.5) * 255) | 0;
      data[i + 2] = ((lut.nz[k] * 0.5 + 0.5) * 255) | 0;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(canvas, true);
}

function buildRoughness(size: number, lut: Lut) {
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const last = lut.n - 1;
  // Xước theo góc: bảng tra theo "bin" góc (không cần hash mỗi pixel).
  const bins = 720;
  const scratch = new Float32Array(bins);
  for (let b = 0; b < bins; b++) scratch[b] = hash(b) > 0.95 ? 0.18 * hash(b + 9.1) : 0;
  for (let py = 0; py < size; py++) {
    const y = 1 - ((py + 0.5) / size) * 2;
    for (let px = 0; px < size; px++) {
      const x = ((px + 0.5) / size) * 2 - 1;
      const r = Math.sqrt(x * x + y * y);
      const i = (py * size + px) * 4;
      let v = 0.38;
      if (r < 1) {
        v = lut.rough[(r * last) | 0];
        if (r > 0.4) {
          const bin = (((Math.atan2(y, x) + Math.PI) / (Math.PI * 2)) * bins) | 0;
          v += scratch[bin % bins];
        }
      }
      data[i] = 255;
      data[i + 1] = (Math.min(1, v) * 255) | 0; // three đọc roughness ở kênh G
      data[i + 2] = 0;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(canvas, false);
}

function buildAnisotropy() {
  // R,G = hướng tiếp tuyến (-y, x)/r, B = cường độ.
  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let py = 0; py < size; py++) {
    const y = 1 - ((py + 0.5) / size) * 2;
    for (let px = 0; px < size; px++) {
      const x = ((px + 0.5) / size) * 2 - 1;
      const r = Math.sqrt(x * x + y * y) || 1e-5;
      const i = (py * size + px) * 4;
      data[i] = ((-y / r) * 0.5 + 0.5) * 255;
      data[i + 1] = ((x / r) * 0.5 + 0.5) * 255;
      data[i + 2] = 255;
      data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Vân gỗ (walnut / sàn): tông + thớ. `planks > 1` vẽ ván ghép. */
export function getWoodTexture(opts: {
  key: string;
  base: [number, number, number];
  planks?: number;
  size?: [number, number];
  repeat?: [number, number];
}): CanvasTexture {
  return memo(`wood:${opts.key}:${opts.base.join(',')}:${opts.planks ?? 1}:${(opts.size ?? [1024, 1024]).join('x')}:${(opts.repeat ?? []).join('x')}`, () => timed(`wood ${opts.key}`, () => {
    const [w, h] = opts.size ?? [1024, 1024];
    const planks = opts.planks ?? 1;
    const { canvas, ctx } = makeCanvas(w, h);
    const [br, bg, bb] = opts.base;
    const plankW = w / planks;
    for (let p = 0; p < planks; p++) {
      const tone = 0.78 + hash(p * 3.7 + opts.key.length) * 0.4;
      ctx.fillStyle = `rgb(${Math.round(br * tone)},${Math.round(bg * tone)},${Math.round(bb * tone)})`;
      ctx.fillRect(p * plankW, 0, plankW + 1, h);
      // Thớ gỗ: nhiều đường dọc lượn nhẹ, độ đậm ngẫu nhiên.
      const lines = 38;
      for (let l = 0; l < lines; l++) {
        const seed = p * 100 + l;
        const x0 = p * plankW + hash(seed) * plankW;
        const dark = hash(seed + 0.5) > 0.5;
        ctx.strokeStyle = dark
          ? `rgba(20,8,2,${0.05 + hash(seed + 2) * 0.12})`
          : `rgba(255,200,140,${0.03 + hash(seed + 3) * 0.06})`;
        ctx.lineWidth = 0.6 + hash(seed + 4) * 2.2;
        ctx.beginPath();
        const amp = 2 + hash(seed + 5) * 7;
        const freq = 0.004 + hash(seed + 6) * 0.01;
        for (let y = 0; y <= h; y += 16) {
          const x = x0 + Math.sin(y * freq + seed) * amp;
          if (y === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Mắt gỗ / đốm
      for (let k = 0; k < 3; k++) {
        const cx = p * plankW + hash(p * 9 + k) * plankW;
        const cy = hash(p * 17 + k * 5) * h;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 24 + hash(k + p) * 30);
        g.addColorStop(0, 'rgba(20,8,2,0.22)');
        g.addColorStop(1, 'rgba(20,8,2,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - 80, cy - 80, 160, 160);
      }
      if (planks > 1) {
        // khe ghép giữa các ván
        ctx.fillStyle = 'rgba(8,3,0,0.7)';
        ctx.fillRect(p * plankW, 0, 2, h);
        // mối nối đầu ván (ngắt ngang)
        const cut = hash(p * 5.3) * h;
        ctx.fillRect(p * plankW, cut, plankW, 2);
      }
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = tex.wrapT = RepeatWrapping;
    if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  }));
}

/** Kim loại xước tròn (mâm quay): vân đồng tâm mịn, nhìn từ trên xuống. */
export function getBrushedMetalTexture(): CanvasTexture {
  return memo('brushed', () => {
    const size = 512;
    const { canvas, ctx } = makeCanvas(size, size);
    ctx.fillStyle = '#b9b4aa';
    ctx.fillRect(0, 0, size, size);
    const c = size / 2;
    for (let i = 0; i < 260; i++) {
      const r = hash(i) * c;
      ctx.strokeStyle = `rgba(${hash(i + 1) > 0.5 ? '255,255,255' : '40,36,30'},${0.04 + hash(i + 2) * 0.1})`;
      ctx.lineWidth = 0.5 + hash(i + 3) * 1.2;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  });
}
