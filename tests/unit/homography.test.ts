import { describe, it, expect } from 'vitest';
import { computeHomography, computeMatrix3d, type Point2D } from '@/lib/homography';

function project(h: readonly number[], p: Point2D): Point2D {
  const w = h[6] * p.x + h[7] * p.y + 1;
  return {
    x: (h[0] * p.x + h[1] * p.y + h[2]) / w,
    y: (h[3] * p.x + h[4] * p.y + h[5]) / w,
  };
}

describe('homography', () => {
  it('ánh xạ chính xác 4 góc hình vuông sang tứ giác phối cảnh bất kỳ', () => {
    const src: [Point2D, Point2D, Point2D, Point2D] = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 200 },
      { x: 0, y: 200 },
    ];
    const dst: [Point2D, Point2D, Point2D, Point2D] = [
      { x: 334, y: 186 },
      { x: 547, y: 170 },
      { x: 562, y: 365 },
      { x: 350, y: 392 },
    ];
    const h = computeHomography(src, dst);
    expect(h).not.toBeNull();
    for (let i = 0; i < 4; i++) {
      const p = project(h!, src[i]);
      expect(p.x).toBeCloseTo(dst[i].x, 5);
      expect(p.y).toBeCloseTo(dst[i].y, 5);
    }
  });

  it('computeMatrix3d trả về chuỗi matrix3d hợp lệ và trả "none" khi kích thước <= 0', () => {
    expect(
      computeMatrix3d(0, 100, [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ]),
    ).toBe('none');

    const m = computeMatrix3d(100, 100, [
      { x: 10, y: 20 },
      { x: 110, y: 25 },
      { x: 115, y: 125 },
      { x: 12, y: 120 },
    ]);
    expect(m.startsWith('matrix3d(')).toBe(true);
    expect(m.split(',')).toHaveLength(16);
  });
});
