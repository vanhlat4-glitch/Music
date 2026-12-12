'use client';

import { useCart } from '@/store/cart';
import type { Album } from '@/lib/types';

const btn =
  'flex h-8 w-8 items-center justify-center rounded-sm border border-amber/60 text-cream transition-colors hover:border-gold hover:text-gold disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';

export default function QtyStepper({ album, qty, onRemove }: { album: Album; qty: number; onRemove?: () => void }) {
  const setQty = useCart((s) => s.setQty);
  // "−" ở số lượng 1 xóa dòng: đi qua cùng đường xóa của nút "Xóa" (trả focus), không thả focus về <body>
  const dec = () => (qty <= 1 && onRemove ? onRemove() : setQty(album.slug, qty - 1));
  return (
    <div className="inline-flex items-center gap-2" role="group" aria-label={`Số lượng ${album.title}`}>
      <button type="button" className={btn} aria-label={`Giảm số lượng ${album.title}`} onClick={dec}>
        −
      </button>
      <span className="w-6 text-center text-sm tabular-nums" aria-live="polite" data-testid="qty-value">{qty}</span>
      <button
        type="button"
        className={btn}
        aria-label={`Tăng số lượng ${album.title}`}
        disabled={qty >= album.stock}
        onClick={() => setQty(album.slug, qty + 1)}
      >
        +
      </button>
    </div>
  );
}
