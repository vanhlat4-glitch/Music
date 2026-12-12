'use client';

import { useFrame } from '@react-three/fiber';

/** Móc kiểm thử (chỉ đọc): đếm số khung hình đã render ở `window.__MATB_FRAMES` để e2e kiểm vòng lặp có dừng không. */
export default function FrameCounter() {
  useFrame(() => {
    window.__MATB_FRAMES = (window.__MATB_FRAMES ?? 0) + 1;
  });
  return null;
}
