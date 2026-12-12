'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Album } from '@/lib/types';
import { formatVnd } from '@/lib/format';
import { useCart } from '@/store/cart';
import { notifyCartAdd, notifyWishlistToggle } from '@/store/toast';
import { useWishlist } from '@/store/wishlist';
import { useModeration } from '@/store/moderation';
import { useHydrated } from '@/hooks/useHydrated';
import { useL } from '@/hooks/useLocale';
import ListeningLauncher from '@/components/product/ListeningLauncher';
import WishlistHeart from './WishlistHeart';

export default function ProductInfo({ album }: { album: Album }) {
  const hydrated = useHydrated();
  const l = useL();
  const addItem = useCart((s) => s.addItem);
  const inCart = useCart((s) => s.items.find((i) => i.slug === album.slug)?.qty ?? 0);
  const wished = useWishlist((s) => s.slugs.includes(album.slug));
  const toggle = useWishlist((s) => s.toggle);
  const [added, setAdded] = useState(false);
  const [wishTick, setWishTick] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const override = useModeration((s) => s.catalogOverrides[album.slug]);
  const effectiveStock = hydrated && override?.stock !== undefined ? override.stock : album.stock;
  const effectivePrice = hydrated && override?.priceVnd !== undefined ? override.priceVnd : album.priceVnd;
  const soldOut = effectiveStock <= 0;
  const atMax = hydrated && inCart >= effectiveStock && !soldOut;
  const isWished = hydrated && wished;

  function add() {
    addItem(album.slug, 1);
    setAdded(true);
    notifyCartAdd(album.title);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setAdded(false), 1800);
  }

  function onToggleWishlist() {
    const nextWished = !isWished;
    toggle(album.slug);
    if (nextWished) setWishTick((n) => n + 1);
    notifyWishlistToggle(album.title, nextWished);
  }

  const specs: [string, string][] = [
    [l('Định dạng', 'Format'), album.format === 'LP12' ? 'LP 12″' : 'Single 7″'],
    [l('Tốc độ quay', 'Speed'), `${album.rpm} ${l('vòng/phút', 'RPM')}`],
    [l('Số đĩa', 'Discs'), String(album.discs)],
    [l('Hãng đĩa', 'Label'), album.label],
    [l('Năm phát hành', 'Release year'), String(album.year)],
    [l('Xuất xứ', 'Origin'), album.country],
    [l('Mã đĩa', 'Catalog no.'), album.catalogNo],
    [l('Tình trạng', 'Condition'), album.condition],
  ];

  return (
    // `contents`: hai khối con là phần tử lưới của trang. Mobile: tiêu đề/giá/Nghe thử/giỏ hàng lên TRƯỚC ảnh để nút
    // "Nghe thử" nằm trong màn hình đầu; desktop: ảnh bên trái, hai khối xếp dọc ở cột phải.
    <div data-testid="product-info" className="contents">
      <div className="flex flex-col gap-5 max-lg:order-1 lg:col-start-2 lg:row-start-1">
      <div>
        <h1 className="font-serif text-3xl leading-tight text-cream md:text-4xl">{album.title}</h1>
        <p className="mt-2 text-lg text-cream/85">
          <Link
            href={`/nghe-si/${album.artistSlug}`}
            className="underline-offset-4 transition-colors hover:text-gold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {album.artistName}
          </Link>
        </p>
      </div>

      <p data-testid="product-price" className="font-serif text-3xl text-gold">{formatVnd(effectivePrice)}</p>

      <p className="text-sm text-cream/80">
        {soldOut ? (
          <span className="text-gold">{l('Tạm hết hàng', 'Temporarily out of stock')}</span>
        ) : (
          <>{l(`Còn ${effectiveStock} đĩa trong kho`, `${effectiveStock} in stock`)}</>
        )}
      </p>

      <div className="py-1">
        <ListeningLauncher album={album} />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={add}
          disabled={soldOut || atMax}
          className="min-w-48 rounded-sm bg-gold px-6 py-3 font-medium text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:bg-cream/15 disabled:text-cream/50"
        >
          {soldOut
            ? l('Hết hàng', 'Sold out')
            : atMax
              ? l('Đã đủ số lượng tồn kho', 'Max stock in cart')
              : l('Thêm vào giỏ', 'Add to cart')}
        </button>
        <button
          type="button"
          onClick={onToggleWishlist}
          aria-pressed={isWished}
          className="inline-flex items-center gap-2 rounded-sm border border-gold/70 px-5 py-3 text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <WishlistHeart filled={isWished} popKey={wishTick} size={18} />
          <span>{isWished ? l('Bỏ yêu thích', 'Remove from wishlist') : l('Thêm vào yêu thích', 'Add to wishlist')}</span>
        </button>
      </div>
      <div className="min-h-5 text-sm text-gold">
        {added && <span role="status">{l('Đã thêm vào giỏ', 'Added to cart')}</span>}
      </div>

      </div>

      <div className="flex flex-col gap-5 max-lg:order-3 lg:col-start-2 lg:row-start-2">
      <dl data-testid="product-specs" className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-amber/30 pt-4 text-sm">
        {specs.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-cream/60">{k}</dt>
            <dd className="text-cream">{v}</dd>
          </div>
        ))}
      </dl>

      <p className="border-t border-amber/30 pt-4 text-sm leading-relaxed text-cream/85">{album.description}</p>
      </div>
    </div>
  );
}
