'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { Album } from '@/lib/types';
import { formatVnd } from '@/lib/format';
import { useRef } from 'react';
import { useCart } from '@/store/cart';
import QtyStepper from './QtyStepper';

export default function CartLineItem({
  album, qty, lineTotal, onNavigate,
}: { album: Album; qty: number; lineTotal: number; onNavigate?: () => void }) {
  const removeItem = useCart((s) => s.removeItem);
  const liRef = useRef<HTMLLIElement>(null);

  function remove() {
    const li = liRef.current;
    const sib = (li?.nextElementSibling ?? li?.previousElementSibling) as HTMLElement | null;
    const nextBtn = sib?.querySelector<HTMLElement>('[data-remove]') ?? null;
    const scope = li?.closest('[role="dialog"]') ?? document;
    const nextId = sib?.dataset.slug;
    removeItem(album.slug);
    // nút Xóa đang focus sẽ bị gỡ: chuyển focus sang dòng kế, hoặc nút dự phòng khi hết dòng
    setTimeout(() => {
      const target =
        (nextId && scope.querySelector<HTMLElement>(`[data-slug="${nextId}"] [data-remove]`)) ||
        (nextBtn?.isConnected ? nextBtn : null) ||
        scope.querySelector<HTMLElement>('[data-focus-fallback]');
      target?.focus();
    }, 0);
  }
  return (
    <li ref={liRef} data-slug={album.slug} data-testid="cart-line" className="flex gap-3 border-b border-amber/30 py-4">
      <Link href={`/dia/${album.slug}`} onClick={onNavigate} tabIndex={-1} aria-hidden="true" className="relative h-20 w-20 shrink-0 overflow-hidden rounded-sm bg-ink">
        <Image src={album.coverSrc} alt="" fill sizes="80px" className="object-cover" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link href={`/dia/${album.slug}`} onClick={onNavigate} className="truncate font-serif text-cream hover:text-gold">
          {album.title}
        </Link>
        <p className="truncate text-xs text-cream/75">{album.artistName} · {formatVnd(album.priceVnd)}</p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <QtyStepper album={album} qty={qty} onRemove={remove} />
          <span className="text-sm text-gold">{formatVnd(lineTotal)}</span>
        </div>
        <button
          type="button"
          onClick={remove}
          data-remove
          aria-label={`Xóa ${album.title} khỏi giỏ`}
          className="self-start text-xs text-cream/70 underline underline-offset-4 hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          Xóa
        </button>
      </div>
    </li>
  );
}
