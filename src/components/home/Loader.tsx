'use client';

import { useProgress } from '@react-three/drei';
import { useEffect, useState } from 'react';

/** Màn "Đang lên đèn sân khấu… NN%": tắt khi tải xong (hoặc `skip`), tối đa MAX_MS. */
const MAX_MS = 8000;

export default function Loader({ ready, skip }: { ready: boolean; skip: boolean }) {
  const { progress, active } = useProgress();
  const [timedOut, setTimedOut] = useState(false);
  const [gone, setGone] = useState(false);
  const done = skip || timedOut || (ready && !active);

  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), MAX_MS);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setGone(true), 900);
    return () => clearTimeout(t);
  }, [done]);

  if (gone) return null;
  const pct = ready && !active ? 100 : Math.round(progress);
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={!done}
      className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-ink transition-opacity duration-700"
      style={{ opacity: done ? 0 : 1 }}
    >
      <p className="font-script text-6xl text-gold">Mặt B</p>
      <p className="sr-only">{done ? 'Sân khấu đã sẵn sàng' : 'Đang lên đèn sân khấu…'}</p>
      <p aria-hidden="true" className="font-serif text-xs tracking-[0.3em] text-cream/80">
        Đang lên đèn sân khấu… {pct}%
      </p>
      <div className="h-px w-48 bg-amber/30">
        <div className="h-full bg-gold transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
