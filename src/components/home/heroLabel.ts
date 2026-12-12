const TEXT = 'MẶT B · TIỆM ĐĨA THAN';

/** Họ phông serif thật do next/font sinh (biến CSS --font-serif; tên có thể được băm), kèm dự phòng. */
function serifFamily(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-serif').trim();
  return v ? `${v}, Georgia, serif` : '"Playfair Display", Georgia, serif';
}

const fontSpec = (size: number) => `600 ${size * 0.092}px ${serifFamily()}`;

/**
 * Chờ phông serif (kể cả subset tiếng Việt) tải xong. Trả về data URL vẽ lại nếu lần vẽ đầu có thể
 * đã dùng phông dự phòng, hoặc null nếu phông đã sẵn sàng từ đầu. Không chặn khung hình đầu.
 */
export async function redrawHeroLabelWhenFontReady(size = 1024): Promise<string | null> {
  const f = fontSpec(size);
  if (document.fonts.check(f, TEXT)) return null;
  try {
    await document.fonts.load(f, TEXT);
  } catch {
    return null;
  }
  return document.fonts.check(f, TEXT) ? drawHeroLabel(size) : null;
}

/** Vẽ nhãn đỏ "MẶT B · TIỆM ĐĨA THAN" của đĩa hero bằng canvas, trả về data URL (client-only). */
export function drawHeroLabel(size = 1024): string {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = size / 2;
  const grad = g.createRadialGradient(r * 0.85, r * 0.8, r * 0.1, r, r, r);
  grad.addColorStop(0, '#8a1c1c');
  grad.addColorStop(0.7, '#6e1414');
  grad.addColorStop(1, '#4a0d0d');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  g.strokeStyle = 'rgba(255,207,134,0.75)';
  g.lineWidth = size * 0.006;
  for (const k of [0.93, 0.5]) {
    g.beginPath();
    g.arc(r, r, r * k, 0, Math.PI * 2);
    g.stroke();
  }
  g.lineWidth = size * 0.003;
  g.beginPath();
  g.arc(r, r, r * 0.3, 0, Math.PI * 2);
  g.stroke();

  // Chữ vàng chạy quanh vành nhãn (phần trên), mỗi ký tự xoay theo cung.
  const text = TEXT;
  g.fillStyle = '#ffcf86';
  g.font = fontSpec(size);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const radius = r * 0.72;
  const step = (Math.PI * 1.55) / (text.length - 1);
  const start = -Math.PI / 2 - (step * (text.length - 1)) / 2;
  [...text].forEach((ch, i) => {
    const a = start + step * i;
    g.save();
    g.translate(r + Math.cos(a) * radius, r + Math.sin(a) * radius);
    g.rotate(a + Math.PI / 2);
    g.fillText(ch, 0, 0);
    g.restore();
  });
  // Lỗ giữa
  g.fillStyle = '#d9b36a';
  g.beginPath();
  g.arc(r, r, r * 0.045, 0, Math.PI * 2);
  g.fill();
  return c.toDataURL('image/png');
}

// ---------------------------------------------------------------------------------------------------------------------
// Nhãn MẶT SAU của đĩa hero (cảnh ② "Lật sang Mặt B"): nền nhung/mực sẫm, chữ "MẶT B" vàng Playfair + chữ chạy vòng.
// Cùng mẫu với nhãn trước: vẽ ngay bằng canvas (không chặn khung đầu); nếu phông Vietnamese chưa tải thì vẽ lại khi xong.
// ---------------------------------------------------------------------------------------------------------------------

const BACK_RING = 'MẶT B · TIỆM ĐĨA THAN · SIDE B · ';
const BACK_BIG = 'MẶT B';
const BACK_SMALL = 'SIDE B · 33⅓ RPM';
const backFont = (px: number, weight = 700) => `${weight} ${px}px ${serifFamily()}`;

/** Chờ phông serif (700 + subset tiếng Việt) tải xong. Trả về data URL vẽ lại nếu lần vẽ đầu có thể dùng phông dự phòng, hoặc null. */
export async function redrawBackLabelWhenFontReady(size = 1024): Promise<string | null> {
  const spec = backFont(size * 0.2);
  const sample = BACK_RING + BACK_BIG;
  if (document.fonts.check(spec, sample) && document.fonts.check(backFont(size * 0.06, 600), sample)) return null;
  try {
    await Promise.all([document.fonts.load(spec, sample), document.fonts.load(backFont(size * 0.06, 600), sample)]);
  } catch {
    return null;
  }
  return document.fonts.check(spec, sample) ? drawBackLabel(size) : null;
}

/** Vẽ nhãn mặt sau "MẶT B" (vàng trên nhung sẫm), trả về data URL (client-only). */
export function drawBackLabel(size = 1024): string {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const r = size / 2;
  const bg = g.createRadialGradient(r * 0.8, r * 0.75, r * 0.05, r, r, r * 1.05);
  bg.addColorStop(0, '#7a1c24');
  bg.addColorStop(0.55, '#4a0f16');
  bg.addColorStop(1, '#240609');
  g.fillStyle = bg;
  g.fillRect(0, 0, size, size);

  // Vòng vàng mảnh
  g.strokeStyle = 'rgba(255,207,134,0.8)';
  for (const [k, w] of [[0.95, 0.007], [0.62, 0.004], [0.2, 0.003]] as const) {
    g.lineWidth = size * w;
    g.beginPath();
    g.arc(r, r, r * k, 0, Math.PI * 2);
    g.stroke();
  }

  const gold = g.createLinearGradient(0, r * 0.4, 0, r * 0.95);
  gold.addColorStop(0, '#fff0c4');
  gold.addColorStop(0.5, '#e8b866');
  gold.addColorStop(1, '#b27a30');

  // Chữ chạy vòng giữa hai vòng vàng (cả vòng tròn).
  g.fillStyle = '#ffcf86';
  g.font = backFont(size * 0.052, 600);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const chars = [...BACK_RING];
  const rr = r * 0.8;
  chars.forEach((ch, i) => {
    const a = -Math.PI / 2 + (i / chars.length) * Math.PI * 2;
    g.save();
    g.translate(r + Math.cos(a) * rr, r + Math.sin(a) * rr);
    g.rotate(a + Math.PI / 2);
    g.fillText(ch, 0, 0);
    g.restore();
  });

  // "MẶT B" lớn phía trên lỗ trục, dòng nhỏ phía dưới (lỗ trục nằm đúng tâm nhãn).
  g.fillStyle = gold;
  g.font = backFont(size * 0.145);
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = size * 0.012;
  g.fillText(BACK_BIG, r, r * 0.52);
  g.shadowBlur = 0;
  g.fillStyle = '#e9cf9d';
  g.font = backFont(size * 0.045, 600);
  g.fillText(BACK_SMALL, r, r * 1.42);

  g.fillStyle = '#d9b36a';
  g.beginPath();
  g.arc(r, r, r * 0.045, 0, Math.PI * 2);
  g.fill();
  return c.toDataURL('image/png');
}
