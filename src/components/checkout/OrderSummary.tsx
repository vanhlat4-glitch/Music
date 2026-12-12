'use client';

import { formatVnd } from '@/lib/format';
import type { Album } from '@/lib/types';
import { useL } from '@/hooks/useLocale';

export default function OrderSummary({
  lines, totals,
}: {
  lines: { album: Album; qty: number; lineTotal: number }[];
  totals: { subtotal: number; shipping: number; total: number };
}) {
  const l = useL();
  return (
    <aside data-testid="order-summary" aria-label={l('Tóm tắt đơn hàng', 'Order summary')} className="h-fit rounded-md border border-amber/40 bg-umber/60 p-5">
      <h2 className="font-serif text-lg text-gold">{l('Đơn hàng của bạn', 'Your order')}</h2>
      <ul className="mt-3 divide-y divide-amber/20 text-sm">
        {lines.map((line) => (
          <li key={line.album.slug} className="flex justify-between gap-3 py-2">
            <span className="min-w-0 truncate">{line.album.title} <span className="text-cream/70">× {line.qty}</span></span>
            <span className="shrink-0">{formatVnd(line.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1 border-t border-amber/40 pt-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-cream/85">{l('Tạm tính', 'Subtotal')}</dt>
          <dd data-testid="summary-subtotal">{formatVnd(totals.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-cream/85">{l('Phí giao hàng', 'Shipping')}</dt>
          <dd data-testid="summary-shipping">{totals.shipping === 0 ? l('Miễn phí', 'Free') : formatVnd(totals.shipping)}</dd>
        </div>
        <div className="flex justify-between pt-1 font-serif text-lg text-gold">
          <dt>{l('Tổng cộng', 'Total')}</dt>
          <dd data-testid="summary-total">{formatVnd(totals.total)}</dd>
        </div>
      </dl>
    </aside>
  );
}
