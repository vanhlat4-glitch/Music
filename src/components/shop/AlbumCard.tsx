'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Album } from '@/lib/types';
import { formatVnd } from '@/lib/format';
import { useCart } from '@/store/cart';
import { notifyCartAdd, notifyWishlistToggle } from '@/store/toast';
import { useWishlist } from '@/store/wishlist';
import { useHydrated } from '@/hooks/useHydrated';
import WishlistHeart from './WishlistHeart';

export default function AlbumCard({ album, priority = false }: { album: Album; priority?: boolean }) {
  const hydrated = useHydrated();
  const wished = useWishlist((s) => s.slugs.includes(album.slug));
  const toggle = useWishlist((s) => s.toggle);
  const addItem = useCart((s) => s.addItem);
  const [added, setAdded] = useState(false);
  const [wishTick, setWishTick] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const isWished = hydrated && wished;
  const soldOut = album.stock <= 0;

  function quickAdd() {
    addItem(album.slug, 1);
    setAdded(true);
    notifyCartAdd(album.title);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1600);
  }

  function onToggleWishlist() {
    const nextWished = !isWished;
    toggle(album.slug);
    if (nextWished) setWishTick((n) => n + 1);
    notifyWishlistToggle(album.title, nextWished);
  }

  return (
    <article
      data-testid="album-card"
      className="group relative flex flex-col overflow-hidden rounded-md border border-amber/40 bg-umber/60 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/70 hover:shadow-[0_10px_28px_rgba(0,0,0,0.45)] focus-within:border-gold/60 motion-reduce:hover:translate-y-0"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-ink">
        <Image
          src={album.coverSrc}
          alt={`Bìa đĩa ${album.title} — ${album.artistName}`}
          fill
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 48vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          preload={priority}
          loading={priority ? 'eager' : undefined}
        />
        {album.format === 'SINGLE7' && (
          <span className="absolute left-2 top-2 rounded-sm bg-ink/85 px-2 py-0.5 text-xs font-medium tracking-wide text-gold">
            Single 7″
          </span>
        )}
        {soldOut && (
          <span className="absolute bottom-2 left-2 rounded-sm bg-velvet px-2 py-0.5 text-xs font-medium text-cream">
            Hết hàng
          </span>
        )}
        <button
          type="button"
          onClick={onToggleWishlist}
          aria-pressed={isWished}
          aria-label={`Yêu thích ${album.title}`}
          className="absolute z-10 right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-ink/80 text-gold transition-colors hover:bg-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <WishlistHeart filled={isWished} popKey={wishTick} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="font-serif text-base leading-snug text-cream">
          <Link
            href={`/dia/${album.slug}`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {album.title}
          </Link>
        </h3>
        <p className="text-sm text-cream/75">{album.artistName}</p>
        <p className="mt-auto pt-2 font-medium text-gold">{formatVnd(album.priceVnd)}</p>
        <button
          type="button"
          onClick={quickAdd}
          disabled={soldOut}
          className="relative z-10 mt-2 rounded-sm border border-gold/70 px-3 py-2 text-sm font-medium text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:border-cream/20 disabled:text-cream/50 disabled:hover:bg-transparent disabled:hover:text-cream/50"
        >
          {soldOut ? 'Hết hàng' : 'Thêm vào giỏ'}
        </button>
        <div className="min-h-4 text-xs text-gold">
          {added && <span role="status">Đã thêm vào giỏ</span>}
        </div>
      </div>
    </article>
  );
}
