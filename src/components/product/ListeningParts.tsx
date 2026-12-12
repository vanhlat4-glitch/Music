'use client';

import type { ReactNode } from 'react';
import { formatDuration } from '@/lib/format';
import type { Album, Track } from '@/lib/types';

// ---------------------------------------------------------------- biểu tượng
function Svg({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" fill="currentColor">
      {children}
    </svg>
  );
}
export const IconPlay = ({ size }: { size?: number }) => (
  <Svg size={size}>
    <path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z" />
  </Svg>
);
export const IconPause = ({ size }: { size?: number }) => (
  <Svg size={size}>
    <rect x="6" y="5" width="4.2" height="14" rx="1" />
    <rect x="13.8" y="5" width="4.2" height="14" rx="1" />
  </Svg>
);
export const IconPrev = () => (
  <Svg>
    <rect x="5" y="5" width="2.4" height="14" rx="1" />
    <path d="M19 5.6v12.8a.7.7 0 0 1-1.1.6L9.4 12.6a.7.7 0 0 1 0-1.2L17.9 5a.7.7 0 0 1 1.1.6z" />
  </Svg>
);
export const IconNext = () => (
  <Svg>
    <rect x="16.6" y="5" width="2.4" height="14" rx="1" />
    <path d="M5 5.6v12.8a.7.7 0 0 0 1.1.6l8.5-6.4a.7.7 0 0 0 0-1.2L6.1 5A.7.7 0 0 0 5 5.6z" />
  </Svg>
);
export const IconVolume = ({ muted }: { muted: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke="none" />
    {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.6 9a4.2 4.2 0 0 1 0 6M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />}
  </svg>
);
export const IconClose = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
export const IconHiRes = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" />
  </svg>
);

/** Biểu tượng cân bằng âm (equalizer) nhỏ: nhảy khi đang phát, đứng yên khi tạm dừng / giảm chuyển động. */
export function MiniEq({ playing }: { playing: boolean }) {
  return (
    <span aria-hidden="true" data-testid="mini-eq" data-playing={playing ? '' : undefined} className="mini-eq">
      <i />
      <i />
      <i />
    </span>
  );
}

export const ctrl =
  'flex shrink-0 items-center justify-center rounded-full border border-gold/50 text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:border-cream/20 disabled:text-cream/35 disabled:hover:bg-transparent disabled:hover:text-cream/35';

// ---------------------------------------------------------------- danh sách bài trong phòng nghe
export function OverlayTracklist({
  album,
  activeNo,
  playing,
  onSelect,
}: {
  album: Album;
  activeNo: number | null;
  playing: boolean;
  onSelect: (t: Track) => void;
}) {
  const sides = (['A', 'B'] as const)
    .map((side) => ({ side, tracks: album.tracks.filter((t) => t.side === side) }))
    .filter((s) => s.tracks.length > 0);
  return (
    <nav aria-label="Danh sách bài hát" className="flex flex-col gap-6">
      {sides.map(({ side, tracks }) => (
        <section key={side} aria-labelledby={`ov-side-${side}`}>
          <h3 id={`ov-side-${side}`} className="mb-2 flex items-center gap-3 font-serif text-sm uppercase tracking-[0.28em] text-gold">
            Mặt {side}
            <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-gold/50 to-transparent" />
          </h3>
          <ol className="flex flex-col gap-1">
            {tracks.map((t) => {
              const on = activeNo === t.no;
              const can = !!t.previewSrc;
              return (
                <li key={t.no}>
                  <button
                    type="button"
                    data-testid={`ov-track-${t.no}`}
                    disabled={!can}
                    aria-current={on ? 'true' : undefined}
                    title={can ? undefined : 'Chưa có bản nghe thử'}
                    onClick={() => onSelect(t)}
                    className={`group flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-45 ${
                      on
                        ? 'text-gold'
                        : 'text-cream/85 hover:bg-cream/5 hover:text-gold'
                    }`}
                  >
                    <span
                      className={`w-6 shrink-0 text-sm tabular-nums ${
                        on ? 'font-medium text-gold' : 'text-cream/55 group-hover:text-gold/80'
                      }`}
                    >
                      {String(t.no).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {on && <span className="sr-only">Đang chọn: </span>}
                      {t.title}
                    </span>
                    {on && <MiniEq playing={playing} />}
                    <span className={`shrink-0 text-xs tabular-nums ${on ? 'text-gold/90' : 'text-cream/55'}`}>
                      {formatDuration(t.durationMs)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </nav>
  );
}

