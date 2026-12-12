'use client';

import { useCallback, useEffect, useRef } from 'react';
import { usePlayerLevels } from '@/hooks/usePlayerLevels';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { createBarShaper } from '@/lib/audio-levels';

const BANDS = 24;
const BARS = BANDS * 2; // đối xứng: dải trầm ở giữa, dải cao ra hai bên

/**
 * Thanh nhịp nhảy theo nhạc thật (AnalyserNode). Mỗi khung hình `usePlayerLevels` ghi thẳng
 * `transform: scaleY()` / `opacity` vào DOM, không qua state React. Khi không phát: các thanh nằm thấp (vệt vàng mảnh).
 */
export default function BeatBars({ className = '' }: { className?: string }) {
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  const reduced = useReducedMotion();
  const cap = useRef(1);
  useEffect(() => {
    cap.current = reduced ? 0.4 : 1; // giảm chuyển động: biên độ tối đa 40%, vẫn chạy theo nhạc
  }, [reduced]);
  const shaper = useRef<ReturnType<typeof createBarShaper> | null>(null);
  const shaped = useRef(new Float32Array(BANDS));
  const last = useRef(0);

  const onFrame = useCallback((levels: Float32Array) => {
    const list = bars.current;
    const now = performance.now();
    const dt = last.current ? (now - last.current) / 1000 : 0.016;
    last.current = now;
    const sh = (shaper.current ??= createBarShaper(BANDS));
    const out = sh.update(levels, dt, shaped.current);
    const c = cap.current;
    for (let j = 0; j < BARS; j++) {
      const el = list[j];
      if (!el) continue;
      const band = j < BANDS ? BANDS - 1 - j : j - BANDS;
      const v = out[band] * c;
      el.style.transform = `scaleY(${(0.04 + 0.96 * v).toFixed(3)})`;
      el.style.opacity = (0.4 + 0.6 * out[band]).toFixed(2);
    }
  }, []);
  usePlayerLevels(BANDS, onFrame);

  return (
    <div data-testid="beat-bars" aria-hidden="true" className={`relative flex items-end justify-center gap-[3px] sm:gap-1 ${className}`}>
      {/* quầng sáng vàng tĩnh sau các thanh */}
      {!reduced && <span className="pointer-events-none absolute inset-x-[8%] bottom-0 h-1/2 rounded-full bg-gold/10 blur-2xl" />}
      {Array.from({ length: BARS }, (_, j) => (
        <span
          key={j}
          ref={(el) => {
            bars.current[j] = el;
          }}
          data-bar
          className="h-full w-[3px] origin-bottom rounded-full bg-gradient-to-t from-amber via-gold to-cream will-change-transform max-sm:[&:nth-child(even)]:hidden sm:w-1 md:w-[5px]"
          style={{ transform: 'scaleY(0.04)', opacity: 0.4 }}
        />
      ))}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
    </div>
  );
}
