import type { ReactElement } from 'react';

const N = 25;

/** Hash chuỗi → hạt giống 32 bit (FNV-1a). */
function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function grid(code: string): boolean[][] {
  let x = seedOf(code) || 1;
  const next = () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    return x;
  };
  const g = Array.from({ length: N }, () => Array.from({ length: N }, () => next() % 100 < 48));
  // ba ô định vị ở góc, như QR thật (7×7 + viền trắng 1 ô)
  const finder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        g[rr][cc] = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (edge || core);
      }
    }
  };
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
  return g;
}

/** Mã QR giả (chỉ để minh họa), sinh xác định từ mã đơn. */
export default function FakeQr({ code }: { code: string }) {
  const g = grid(code);
  const cells: ReactElement[] = [];
  g.forEach((row, r) => row.forEach((on, c) => {
    if (on) cells.push(<rect key={`${r}-${c}`} x={c + 2} y={r + 2} width="1" height="1" />);
  }));
  return (
    <svg
      data-testid="fake-qr"
      data-code={code}
      role="img"
      aria-label={`Mã QR chuyển khoản minh họa, nội dung ${code}`}
      viewBox={`0 0 ${N + 4} ${N + 4}`}
      className="h-48 w-48 rounded-sm bg-white"
      shapeRendering="crispEdges"
    >
      <rect width={N + 4} height={N + 4} fill="#fff" />
      <g fill="#050403">{cells}</g>
    </svg>
  );
}
