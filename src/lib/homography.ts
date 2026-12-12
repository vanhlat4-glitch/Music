export interface Point2D {
  x: number;
  y: number;
}

/**
 * Giải hệ phương trình tuyến tính 8×8 bằng khử Gauss với partial pivoting.
 */
function solve8x8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    let best = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > best) {
        best = v;
        pivot = r;
      }
    }
    if (best < 1e-10) return null;
    if (pivot !== col) [M[col], M[pivot]] = [M[pivot], M[col]];
    const diag = M[col][col];
    for (let j = col; j <= n; j++) M[col][j] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
    }
  }
  return M.map((row) => row[n]);
}

/**
 * Tính 8 hệ số homography [h0..h7] ánh xạ 4 góc nguồn `src` sang 4 góc đích `dst`
 * (thứ tự: trên-trái, trên-phải, dưới-phải, dưới-trái).
 */
export function computeHomography(
  src: readonly [Point2D, Point2D, Point2D, Point2D],
  dst: readonly [Point2D, Point2D, Point2D, Point2D],
): [number, number, number, number, number, number, number, number] | null {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = solve8x8(A, b);
  if (!h) return null;
  return h as [number, number, number, number, number, number, number, number];
}

/**
 * Trả về chuỗi CSS `matrix3d(...)` (áp dụng với `transform-origin: 0 0`) ánh xạ hình chữ nhật
 * kích thước `width × height` tới 4 góc đích `dst` (trên-trái, trên-phải, dưới-phải, dưới-trái).
 */
export function computeMatrix3d(
  width: number,
  height: number,
  dst: readonly [Point2D, Point2D, Point2D, Point2D],
): string {
  if (width <= 0 || height <= 0) return 'none';
  const h = computeHomography(
    [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: width, y: height },
      { x: 0, y: height },
    ],
    dst,
  );
  if (!h) return 'none';
  const [h0, h1, h2, h3, h4, h5, h6, h7] = h;
  const f = (n: number) => (Math.abs(n) < 1e-12 ? '0' : Number(n.toFixed(8)).toString());
  // CSS matrix3d theo thứ tự cột (column-major)
  return `matrix3d(${[
    f(h0), f(h3), '0', f(h6),
    f(h1), f(h4), '0', f(h7),
    '0', '0', '1', '0',
    f(h2), f(h5), '0', '1',
  ].join(',')})`;
}
