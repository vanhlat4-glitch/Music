'use client';

import Link from 'next/link';
import { formatVnd } from '@/lib/format';
import { FREE_SHIPPING_FROM } from '@/lib/checkout';
import { useL } from '@/hooks/useLocale';
import CartLineItem from './CartLineItem';
import { useCartLines } from './useCartLines';

export default function CartView() {
  const l = useL();
  const { hydrated, lines, subtotal } = useCartLines();

  if (!hydrated) return <p className="text-cream/80">{l('Đang tải giỏ hàng…', 'Loading cart…')}</p>;

  if (lines.length === 0) {
    return (
      <div className="rounded-md border border-amber/40 bg-umber/50 px-6 py-14 text-center">
        <p className="font-serif text-xl text-cream">{l('Giỏ hàng đang trống', 'Your cart is empty')}</p>
        <p className="mt-2 text-sm text-cream/75">{l('Chọn vài tấm đĩa để bắt đầu nhé.', 'Pick a few records to get started.')}</p>
        <Link
          href="/cua-hang"
          data-focus-fallback
          className="mt-5 inline-block rounded-sm bg-gold px-5 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
        >
          {l('Tiếp tục mua sắm', 'Continue shopping')}
        </Link>
      </div>
    );
  }

  const remain = FREE_SHIPPING_FROM - subtotal;
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
      <ul>
        {lines.map((line) => (
          <CartLineItem key={line.album.slug} {...line} />
        ))}
      </ul>
      <aside className="h-fit rounded-md border border-amber/40 bg-umber/60 p-5" aria-label={l('Tóm tắt giỏ hàng', 'Cart summary')}>
        <div className="flex items-center justify-between">
          <span className="text-cream/85">{l('Tạm tính', 'Subtotal')}</span>
          <span data-testid="cart-subtotal" className="font-serif text-xl text-gold">{formatVnd(subtotal)}</span>
        </div>
        <p className="mt-2 text-xs text-cream/70">
          {remain > 0
            ? l(
                `Mua thêm ${formatVnd(remain)} để được miễn phí giao hàng tiêu chuẩn.`,
                `Add ${formatVnd(remain)} more for complimentary standard shipping.`,
              )
            : l('Bạn được miễn phí giao hàng tiêu chuẩn.', 'You qualify for free standard shipping.')}
        </p>
        <Link
          href="/thanh-toan"
          className="mt-5 block rounded-sm bg-gold px-4 py-2.5 text-center text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
        >
          {l('Thanh toán', 'Checkout')}
        </Link>
        <Link href="/cua-hang" className="mt-3 block text-center text-sm text-gold underline underline-offset-4">
          {l('Tiếp tục mua sắm', 'Continue shopping')}
        </Link>
      </aside>
    </div>
  );
}
