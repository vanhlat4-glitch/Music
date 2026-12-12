'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { formatVnd } from '@/lib/format';
import { getAlbum } from '@/lib/catalog';
import { getOrderStatusMeta } from '@/lib/order-status';
import { useHydrated } from '@/hooks/useHydrated';
import { useOrders } from '@/store/orders';
import { useSeller } from '@/store/seller';

export default function OrderSuccess() {
  const hydrated = useHydrated();
  const code = useSearchParams().get('ma') ?? '';
  const order = useOrders((s) => s.orders.find((o) => o.code === code));
  const sellerListings = useSeller((s) => s.listings);
  const titleOf = (slug: string) =>
    getAlbum(slug)?.title ?? sellerListings.find((x) => x.slug === slug)?.title ?? slug;

  if (!hydrated) return <p className="text-cream/80">Đang tải đơn hàng…</p>;

  if (!order) {
    return (
      <div className="rounded-md border border-amber/40 bg-umber/50 px-6 py-14 text-center">
        <h1 className="font-serif text-xl text-cream">Không tìm thấy đơn hàng</h1>
        <p className="mt-2 text-sm text-cream/75">Đơn hàng này không có trên trình duyệt hiện tại.</p>
        <Link href="/cua-hang" className="mt-5 inline-block rounded-sm bg-gold px-5 py-2.5 text-sm font-medium text-ink">
          Về cửa hàng
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-serif text-3xl text-gold">Đặt hàng thành công</h1>
      <p className="mt-2 text-cream/85">Cảm ơn bạn đã chọn Mặt B. Mã đơn hàng của bạn:</p>
      <p data-testid="order-code" className="mt-2 font-mono text-2xl tracking-wider text-gold">{order.code}</p>
      <p className="mt-2 text-sm text-cream/75">
        {order.payment === 'qr'
          ? 'Thanh toán: chuyển khoản QR — chúng tôi sẽ xác nhận khi nhận được tiền.'
          : 'Thanh toán: khi nhận hàng (COD).'}
      </p>
      <p className="mt-1 text-sm text-cream/75">
        Vận chuyển: {order.shipping === 'express' ? 'Giao nhanh' : 'Giao tiêu chuẩn'}
      </p>
      {order.status && order.status !== 'processing' && (
        <p className="mt-1 text-sm text-gold">
          Trạng thái: {getOrderStatusMeta(order.status).label}
        </p>
      )}
      <ul className="mt-6 divide-y divide-amber/20 rounded-md border border-amber/40 bg-umber/60 px-5 text-sm">
        {order.lines.map((l) => (
          <li key={l.slug} className="flex justify-between gap-3 py-3">
            <span>{titleOf(l.slug)} <span className="text-cream/70">× {l.qty}</span></span>
            <span>{formatVnd(l.price * l.qty)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1 text-sm">
        <div className="flex justify-between"><dt>Tạm tính</dt><dd>{formatVnd(order.totals.subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Phí giao hàng</dt><dd>{order.totals.shipping === 0 ? 'Miễn phí' : formatVnd(order.totals.shipping)}</dd></div>
        <div className="flex justify-between font-serif text-lg text-gold"><dt>Tổng cộng</dt><dd>{formatVnd(order.totals.total)}</dd></div>
      </dl>
      <p className="mt-4 text-sm text-cream/75">
        Giao đến: {order.customer.fullName}, {order.customer.address}, {order.customer.district}, {order.customer.province}.
      </p>
      <Link href="/cua-hang" className="mt-6 inline-block rounded-sm bg-gold px-5 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream">
        Tiếp tục mua sắm
      </Link>
    </div>
  );
}
