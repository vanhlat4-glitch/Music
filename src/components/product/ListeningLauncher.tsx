'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Album } from '@/lib/types';
import { usePlayer } from '@/store/player';

// Chunk phòng nghe (three / R3F) chỉ tải khi mở (hoặc khi rê chuột / focus vào nút "Nghe thử").
const loadOverlay = () => import('./ListeningOverlay');
const ListeningOverlay = dynamic(loadOverlay, { ssr: false });

const EXIT_MS = 280; // khớp hoạt cảnh đóng (.listening-overlay[data-leaving])

type Phase = 'closed' | 'open' | 'closing';

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="currentColor">
      <path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z" />
    </svg>
  );
}

/**
 * Nút "Nghe thử" nổi bật + phòng nghe toàn màn hình. Phòng nghe (và Canvas 3D) chỉ tồn tại khi đang mở / đang đóng.
 * Mở: `prime()` ngay trong cử chỉ bấm (tạo/resume AudioContext), phát nhạc do phòng nghe làm sau hoạt cảnh.
 * Đóng: nhạc giảm dần (`stop()`), phòng nghe mờ đi rồi mới unmount (kéo theo Canvas); focus trả về nút này.
 */
export default function ListeningLauncher({ album }: { album: Album }) {
  const [phase, setPhaseState] = useState<Phase>('closed');
  const phaseRef = useRef<Phase>('closed');
  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);
  const btn = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoreFocus = useRef(false);
  const prev = useRef<Phase>('closed');
  const noPreview = !album.tracks.some((t) => t.previewSrc);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const open = () => {
    if (phaseRef.current !== 'closed') return;
    usePlayer.getState().prime();
    restoreFocus.current = true;
    setPhase('open');
  };

  const close = useCallback(() => {
    if (phaseRef.current !== 'open') return;
    usePlayer.getState().stop(); // giảm dần 1,5s rồi dừng; status về idle ngay
    clearTimer();
    timer.current = setTimeout(() => setPhase('closed'), EXIT_MS);
    setPhase('closing');
  }, [setPhase]);

  /** Đổi route: đóng ngay, không trả focus (PlayerRouteReset lo việc dừng nhạc). */
  const closeNow = useCallback(() => {
    clearTimer();
    restoreFocus.current = false;
    setPhase('closed');
  }, [setPhase]);

  // Route bị ẩn (Activity) hoặc unmount: đóng hẳn để không còn lớp phủ / Canvas nào bị bỏ lại.
  useEffect(
    () => () => {
      clearTimer();
      restoreFocus.current = false;
      setPhase('closed');
    },
    [setPhase],
  );

  // Trả focus về nút sau khi lớp phủ đã gỡ (inert đã được bỏ ở cleanup của lớp phủ).
  useEffect(() => {
    if (prev.current !== 'closed' && phase === 'closed' && restoreFocus.current) btn.current?.focus();
    prev.current = phase;
  }, [phase]);

  if (noPreview) {
    return (
      <button
        type="button"
        disabled
        data-testid="listen-cta"
        className="flex w-full cursor-not-allowed items-center justify-center rounded-full border border-cream/20 px-8 py-4 font-serif text-base uppercase tracking-[0.2em] text-cream/45 sm:w-auto sm:min-w-72"
      >
        Chưa có bản nghe thử
      </button>
    );
  }

  return (
    <>
      <div className="listen-cta relative isolate w-full sm:w-auto sm:min-w-72">
        <span aria-hidden="true" className="listen-cta-glow pointer-events-none absolute -inset-3 -z-10 rounded-full bg-gold/45 blur-2xl" />
        <span aria-hidden="true" className="listen-cta-ring pointer-events-none absolute inset-0 -z-10 rounded-full border-2 border-gold" />
        <span aria-hidden="true" className="listen-cta-ring listen-cta-ring-2 pointer-events-none absolute inset-0 -z-10 rounded-full border-2 border-gold" />
        <button
          ref={btn}
          type="button"
          data-testid="listen-cta"
          aria-haspopup="dialog"
          onClick={open}
          onPointerEnter={() => void loadOverlay()}
          onFocus={() => void loadOverlay()}
          className="flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-b from-[#ffe6b8] to-gold px-9 py-4 font-serif text-lg font-semibold uppercase tracking-[0.22em] text-ink shadow-[0_10px_34px_rgba(255,207,134,0.32),inset_0_1px_0_rgba(255,255,255,0.65)] transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold active:scale-[0.99]"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-ink text-gold">
            <PlayIcon />
          </span>
          Nghe thử
        </button>
      </div>
      {phase !== 'closed' && (
        <ListeningOverlay album={album} closing={phase === 'closing'} onClose={close} onRouteClose={closeNow} />
      )}
    </>
  );
}
