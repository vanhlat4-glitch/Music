'use client';

import {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { formatDuration } from '@/lib/format';
import { maybeStartFpsMeter } from '@/lib/fpsMeter';
import { playableTracks, stepTrack } from '@/lib/listening';
import type { Album, Track } from '@/lib/types';
import { subscribePlayerTime, usePlayer, type PlayerTime } from '@/store/player';
import CloseOnRoute from '@/components/layout/CloseOnRoute';
import BeatBars from './BeatBars';
import {
  ctrl,
  IconClose,
  IconHiRes,
  IconNext,
  IconPause,
  IconPlay,
  IconPrev,
  IconVolume,
  OverlayTracklist,
} from './ListeningParts';
import ListeningStage from './ListeningStage';

function PreviewTimeBadge({ active, hasPreview }: { active: boolean; hasPreview: boolean }) {
  const [time, setTime] = useState<PlayerTime>({ currentTime: 0, duration: 0 });
  useEffect(() => subscribePlayerTime(setTime), []);
  if (!hasPreview) return null;
  const hasDur = active && time.duration > 0;
  return (
    <p data-testid="preview-time" className="mt-0.5 text-[0.7rem] tabular-nums tracking-[0.06em] text-cream/60">
      {hasDur
        ? `${formatDuration(time.currentTime * 1000)} / ${formatDuration(time.duration * 1000)} · Bản nghe thử 30s`
        : 'Bản nghe thử 30s'}
    </p>
  );
}

export interface ListeningOverlayProps {
  album: Album;
  /** Người dùng đóng (✕ / Esc): chủ sở hữu cho nhạc giảm dần rồi chạy hoạt cảnh đóng. */
  onClose: () => void;
  /** Đổi route: đóng ngay, không trả focus. */
  onRouteClose: () => void;
  /** Đang chạy hoạt cảnh đóng. */
  closing: boolean;
}

export default function ListeningOverlay({ album, onClose, onRouteClose, closing }: ListeningOverlayProps) {
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  const status = usePlayer((s) => s.status);
  const current = usePlayer((s) => s.current);
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const play = usePlayer((s) => s.play);
  const pause = usePlayer((s) => s.pause);
  const setVolume = usePlayer((s) => s.setVolume);
  const toggleMute = usePlayer((s) => s.toggleMute);

  useEffect(() => maybeStartFpsMeter(), []); // chỉ chạy khi URL có ?fps=1

  const ours = current?.albumSlug === album.slug;
  const active = ours && (status === 'loading' || status === 'playing' || status === 'paused');
  const playing = ours && status === 'playing';
  const loading = ours && status === 'loading';
  const failed = ours && status === 'error';
  const activeNo = ours && current ? current.trackNo : null;
  const activeTrack = activeNo != null ? album.tracks.find((t) => t.no === activeNo) : undefined;
  const list = playableTracks(album.tracks);
  const first = list[0] ?? null;

  const closingRef = useRef(closing);
  useLayoutEffect(() => {
    closingRef.current = closing;
  }, [closing]);

  const previewOf = useCallback((no: number) => album.tracks.find((t) => t.no === no)?.previewSrc ?? null, [album.tracks]);
  const startTrack = useCallback(
    (no: number) => {
      if (closingRef.current) return;
      void play(album.slug, no, previewOf(no));
    },
    [play, album.slug, previewOf],
  );

  // Mở phòng nghe là phát ngay bài đầu tiên nếu chưa đang phát chính album này.
  const startedRef = useRef(active);
  useEffect(() => {
    if (startedRef.current || closingRef.current || !first) return;
    startedRef.current = true;
    startTrack(first.no);
  }, [first, startTrack]);

  const select = useCallback(
    (t: Track) => {
      if (!t.previewSrc) return;
      startedRef.current = true;
      startTrack(t.no);
    },
    [startTrack],
  );
  const step = useCallback(
    (dir: 1 | -1) => {
      const t = stepTrack(album.tracks, activeNo, dir);
      if (t) select(t);
    },
    [album.tracks, activeNo, select],
  );
  const toggle = useCallback(() => {
    if (playing || loading) pause();
    else if (ours && status === 'paused' && activeNo != null) startTrack(activeNo);
    else if (first) select(activeTrack?.previewSrc ? activeTrack : first);
  }, [playing, loading, pause, ours, status, activeNo, startTrack, first, select, activeTrack]);

  // Khóa cuộn nền, làm phần còn lại của trang `inert`, Esc đóng, Tab xoay vòng trong hộp thoại.
  const trapTab = useFocusTrap(root, true);
  useEffect(() => {
    closeBtn.current?.focus();
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    const prevGutter = html.style.scrollbarGutter;
    html.style.scrollbarGutter = 'stable';
    html.style.overflow = 'hidden';
    const behind = Array.from(document.body.children).filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement &&
        el !== root.current &&
        !el.hasAttribute('inert') &&
        !['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE'].includes(el.tagName) &&
        !el.tagName.includes('-'),
    );
    behind.forEach((el) => el.setAttribute('inert', ''));
    const onKey = (e: KeyboardEvent) => {
      if (closingRef.current) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'Tab') trapTab(e as unknown as ReactKeyboardEvent<HTMLElement>);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      html.style.overflow = prevOverflow;
      html.style.scrollbarGutter = prevGutter;
      behind.forEach((el) => el.removeAttribute('inert'));
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, trapTab]);

  const noPreview = !first;
  const nowTitle = activeTrack?.title ?? (noPreview ? 'Chưa có bản nghe thử' : 'Sẵn sàng');
  const statusText = failed
    ? ''
    : loading
      ? 'Đang tải…'
      : playing
        ? 'Đang phát'
        : ours && status === 'paused'
          ? 'Tạm dừng'
          : '';

  const badge =
    'inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-umber/75 px-3 py-0.5 text-[0.65rem] font-medium uppercase tracking-[0.16em] text-cream/85';

  const node = (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="listening-overlay"
      data-player-status={status}
      data-leaving={closing ? '' : undefined}
      data-lenis-prevent
      className="listening-overlay fixed inset-0 z-[80] overflow-y-auto overscroll-contain bg-[#050403] md:overflow-hidden"
    >
      <div aria-hidden="true" className="listening-backdrop fixed inset-0" />
      <Suspense fallback={null}>
        <CloseOnRoute onRoute={onRouteClose} />
      </Suspense>

      {/* Nền sân khấu máy hát loa kèn + giá đỡ bìa (tràn toàn màn hình trên desktop, xếp trên ở mobile) */}
      <div className="pointer-events-none hidden md:fixed md:inset-0 md:block">
        <ListeningStage
          coverSrc={album.coverSrc}
          albumTitle={album.title}
          artistName={album.artistName}
          rpm={album.rpm}
          playing={playing}
          variant="fullscreen"
        />
        {/* Lớp tối nhẹ cạnh trái, đỉnh và đáy giúp chữ danh sách bài & thanh điều khiển luôn rõ */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(5,4,3,0.9)_0%,rgba(5,4,3,0.62)_24%,transparent_44%),linear-gradient(0deg,rgba(5,4,3,0.92)_0%,rgba(5,4,3,0.55)_20%,transparent_40%),linear-gradient(180deg,rgba(5,4,3,0.72)_0%,transparent_24%)]"
        />
      </div>

      <button
        ref={closeBtn}
        type="button"
        onClick={onClose}
        aria-label="Đóng phòng nghe"
        className={`${ctrl} fixed right-4 top-4 z-30 size-10 border-gold/40 bg-ink/70 backdrop-blur-sm md:right-7 md:top-6`}
      >
        <IconClose />
      </button>

      <div className="listening-content relative z-10 flex min-h-full w-full flex-col md:block md:h-dvh">
        {/* ---- Giữa trên: Tiêu đề phòng nghe (căn đúng tâm màn hình trên desktop) */}
        <header className="px-4 pt-5 pr-14 text-center md:pointer-events-none md:fixed md:inset-x-0 md:top-0 md:z-20 md:px-8 md:pt-6">
          <p className="flex items-center justify-center gap-3 font-serif text-[0.68rem] uppercase tracking-[0.36em] text-gold/80">
            <span aria-hidden="true" className="h-px w-8 bg-gold/45 md:w-16" />
            Phòng nghe
            <span aria-hidden="true" className="h-px w-8 bg-gold/45 md:w-16" />
          </p>
          <h2 id={titleId} className="mt-1.5 font-serif text-2xl leading-tight text-cream md:text-3xl">
            {album.title}
          </h2>
          <p className="mt-0.5 text-sm text-cream/75">{album.artistName}</p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
            <span data-testid="rpm-badge" className={badge}>
              {album.rpm} RPM
            </span>
            <span className={badge}>
              <IconHiRes />
              HI-RES LOSSLESS
            </span>
          </div>
        </header>

        {/* Khung sân khấu riêng cho mobile (< md) */}
        <div className="my-3 aspect-[16/9] w-full px-3 md:hidden">
          <ListeningStage
            coverSrc={album.coverSrc}
            albumTitle={album.title}
            artistName={album.artistName}
            rpm={album.rpm}
            playing={playing}
            variant="inline"
          />
        </div>

        <p className="sr-only">{`Bìa đĩa ${album.title} — ${album.artistName}`}</p>

        {/* ---- Trái: Danh sách bài (Mặt A / Mặt B) */}
        <aside
          data-lenis-prevent
          className="relative order-3 border-t border-gold/20 px-4 pb-10 pt-6 md:fixed md:inset-y-20 md:left-0 md:z-20 md:flex md:w-[19rem] md:flex-col md:justify-center md:overflow-y-auto md:border-t-0 md:px-7 md:py-4 lg:w-[22rem]"
        >
          <p className="mb-5 flex items-center gap-3 font-serif text-[0.7rem] uppercase tracking-[0.34em] text-gold/85">
            Danh sách bài
            <span aria-hidden="true" className="h-px flex-1 bg-gold/30" />
          </p>
          <OverlayTracklist album={album} activeNo={activeNo} playing={playing} onSelect={select} />
        </aside>

        {/* ---- Cụm dưới: 48 thanh nhịp + tên bài đang phát + 3 nút chính + âm lượng (căn đúng tâm màn hình) */}
        <div className="order-2 mx-auto flex w-full max-w-xl flex-col items-center px-4 pb-6 md:fixed md:inset-x-0 md:bottom-0 md:z-20 md:pb-6">
          <BeatBars className="h-10 w-full max-w-md sm:h-12 md:h-14" />

          <div className="mt-2.5 min-h-[3.5rem] text-center" aria-live="polite">
            <p data-testid="now-playing" className="font-serif text-lg leading-tight text-cream md:text-xl">
              {nowTitle}
            </p>
            <p className="mt-0.5 text-xs text-cream/70 sm:text-sm">
              {album.artistName}
              {statusText && <span className="text-gold"> · {statusText}</span>}
            </p>
            <PreviewTimeBadge active={ours && (playing || loading || status === 'paused')} hasPreview={!noPreview} />
          </div>

          {failed && (
            <p role="alert" className="mt-1 text-center text-sm text-gold">
              Không phát được bản nghe thử. Kiểm tra mạng rồi thử lại.
            </p>
          )}

          <div className="mt-3.5 flex w-full flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                aria-label="Bài trước"
                onClick={() => step(-1)}
                disabled={noPreview}
                className={`${ctrl} size-10 border-gold/40 bg-ink/50`}
              >
                <IconPrev />
              </button>
              <button
                type="button"
                aria-label={playing || loading ? 'Tạm dừng' : 'Phát'}
                onClick={toggle}
                disabled={noPreview}
                className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gold text-ink shadow-[0_0_24px_rgba(255,207,134,0.38)] transition-transform hover:scale-105 hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:bg-cream/15 disabled:text-cream/40 disabled:shadow-none"
              >
                {playing || loading ? <IconPause size={22} /> : <IconPlay size={22} />}
              </button>
              <button
                type="button"
                aria-label="Bài tiếp theo"
                onClick={() => step(1)}
                disabled={noPreview}
                className={`${ctrl} size-10 border-gold/40 bg-ink/50`}
              >
                <IconNext />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
                aria-pressed={muted}
                onClick={toggleMute}
                className={`${ctrl} size-9 border-gold/35 bg-ink/50`}
              >
                <IconVolume muted={muted} />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Âm lượng"
                aria-valuetext={`${Math.round(volume * 100)}%`}
                className="h-9 w-28 accent-gold sm:w-36"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}
