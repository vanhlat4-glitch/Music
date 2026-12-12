'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { computeBandLevels } from '@/lib/audio-levels';
import { getAnalyser, usePlayer } from '@/store/player';

/**
 * Mức nhạc thật (0..1) theo `bands` dải, cập nhật bằng requestAnimationFrame CHỈ khi status === 'playing'.
 * Trả về ref tới một Float32Array được ghi đè tại chỗ (không gây render lại); dùng `onFrame` để vẽ
 * (đặt transform/scaleY…) mỗi khung. Khi dừng, mảng về 0 và `onFrame` còn được gọi thêm ~3s (để thanh hạ xuống mượt).
 * Không có Web Audio (analyser = null) thì các mức luôn 0.
 */
export function usePlayerLevels(bands = 24, onFrame?: (levels: Float32Array) => void): RefObject<Float32Array> {
  const levels = useRef<Float32Array>(new Float32Array(bands));
  const frameCb = useRef(onFrame);
  const playing = usePlayer((s) => s.status === 'playing');

  useEffect(() => {
    frameCb.current = onFrame;
  });
  useEffect(() => {
    if (levels.current.length !== bands) levels.current = new Float32Array(bands);
  }, [bands]);

  useEffect(() => {
    const out = levels.current;
    if (!playing) {
      // Dừng: mức về 0 và `onFrame` còn được gọi thêm ~3s để phần vẽ kịp thả xuống (làm mượt xuống) rồi nằm yên.
      out.fill(0);
      const t0 = performance.now();
      let id = 0;
      const settle = () => {
        frameCb.current?.(out);
        if (performance.now() - t0 < 3000) id = requestAnimationFrame(settle);
      };
      settle();
      return () => cancelAnimationFrame(id);
    }
    let raf = 0;
    let bytes: Uint8Array<ArrayBuffer> | null = null;
    const tick = () => {
      const an = getAnalyser();
      if (an) {
        if (!bytes || bytes.length !== an.frequencyBinCount) bytes = new Uint8Array(an.frequencyBinCount);
        computeBandLevels(an, bytes, out);
      } else {
        out.fill(0);
      }
      frameCb.current?.(out);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, bands]);

  return levels;
}
