import type { Metadata } from 'next';
import { Suspense } from 'react';
import OrderSuccess from '@/components/checkout/OrderSuccess';

export const metadata: Metadata = { title: 'Đặt hàng thành công — Mặt B' };

export default function OrderSuccessPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 pb-16 pt-8 md:px-12">
      <Suspense fallback={<p className="text-cream/80">Đang tải đơn hàng…</p>}>
        <OrderSuccess />
      </Suspense>
    </div>
  );
}
