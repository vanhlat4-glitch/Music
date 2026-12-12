import type { Album, Track } from '@/lib/types';
import { formatDuration } from '@/lib/format';

function Side({ side, tracks }: { side: 'A' | 'B'; tracks: Track[] }) {
  const headingId = `side-${side}`;
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="mb-2 font-serif text-lg tracking-[0.12em] text-gold">
        Mặt {side}
      </h3>
      <ol className="divide-y divide-amber/25 border-y border-amber/25">
        {tracks.map((t) => (
          <li key={t.no} className="flex items-center gap-3 py-2.5">
            <span className="w-6 shrink-0 text-right text-sm tabular-nums text-cream/60">{t.no}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-cream">{t.title}</span>
            <span className="shrink-0 text-sm tabular-nums text-cream/60">{formatDuration(t.durationMs)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Danh sách bài hát tĩnh (Mặt A / Mặt B + thời lượng). Nghe thử nằm trong phòng nghe (nút "Nghe thử"). */
export default function Tracklist({ album }: { album: Album }) {
  const a = album.tracks.filter((t) => t.side === 'A');
  const b = album.tracks.filter((t) => t.side === 'B');
  return (
    <div data-testid="tracklist" className="flex flex-col gap-6">
      <h2 className="font-serif text-2xl text-cream">Danh sách bài hát</h2>
      {a.length > 0 && <Side side="A" tracks={a} />}
      {b.length > 0 && <Side side="B" tracks={b} />}
    </div>
  );
}
