import type { Metadata } from 'next';
import CheckoutFlow from '@/components/checkout/CheckoutFlow';
import LocaleText from '@/components/layout/LocaleText';

export const metadata: Metadata = { title: 'Thanh toán — Mặt B' };

export default function CheckoutPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-6 pb-16 pt-8 md:px-12">
      <h1 className="mb-6 font-serif text-3xl tracking-[0.12em] text-gold md:text-4xl">
        <LocaleText vi="THANH TOÁN" en="CHECKOUT" />
      </h1>
      <CheckoutFlow />
    </div>
  );
}
