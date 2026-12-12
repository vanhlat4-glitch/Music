'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';
import { useOrders } from '@/store/orders';
import { useL } from '@/hooks/useLocale';
import { computeTotals, EMPTY_CUSTOMER, makeOrderCode, validateCustomer } from '@/lib/checkout';
import type { CustomerInfo, Order, ShippingMethod } from '@/lib/types';
import CheckoutSteps from './CheckoutSteps';
import CustomerForm from './CustomerForm';
import ShippingForm from './ShippingForm';
import PaymentStep from './PaymentStep';
import OrderSummary from './OrderSummary';
import { useCartLines } from './useCartLines';

const FIELD_ORDER: (keyof CustomerInfo)[] = ['fullName', 'phone', 'email', 'province', 'district', 'address'];
const SAVED_ADDR_KEY = 'matb-saved-address';

export default function CheckoutFlow() {
  const l = useL();
  const router = useRouter();
  const { hydrated, lines, subtotal } = useCartLines();
  const user = useAuth((s) => s.user);
  const clear = useCart((s) => s.clear);
  const addOrder = useOrders((s) => s.add);
  // dữ liệu nằm ở component này nên "Quay lại"/"Tiếp tục" không làm mất gì
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [customer, setCustomer] = useState<CustomerInfo>(EMPTY_CUSTOMER);
  const [saveAddress, setSaveAddress] = useState(true);
  const prefilled = useRef(false);
  const [errors, setErrors] = useState<Partial<Record<keyof CustomerInfo, string>>>({});
  const [shipping, setShipping] = useState<ShippingMethod>('standard');
  const [payment, setPayment] = useState<'cod' | 'qr'>('qr');
  const [code, setCode] = useState('');
  const placed = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!hydrated || prefilled.current) return;
    prefilled.current = true;
    let saved: Partial<CustomerInfo> = {};
    try {
      const raw = localStorage.getItem(SAVED_ADDR_KEY);
      if (raw) saved = JSON.parse(raw) as Partial<CustomerInfo>;
    } catch {
      /* bỏ qua lỗi storage */
    }
    setCustomer((c) => ({
      ...c,
      fullName: c.fullName || saved.fullName || user?.name || '',
      phone: c.phone || saved.phone || '',
      email: c.email || saved.email || user?.email || '',
      province: c.province || saved.province || '',
      district: c.district || saved.district || '',
      address: c.address || saved.address || '',
    }));
  }, [hydrated, user]);

  useEffect(() => {
    if (hydrated && lines.length === 0 && !placed.current) router.replace('/gio-hang');
  }, [hydrated, lines.length, router]);

  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  if (!hydrated || lines.length === 0) return <p className="text-cream/80">Đang tải…</p>;

  const totals = computeTotals(subtotal, shipping);

  function patch(p: Partial<CustomerInfo>) {
    setCustomer((c) => ({ ...c, ...p }));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(p) as (keyof CustomerInfo)[]) delete next[k];
      return next;
    });
  }

  function toStep2() {
    const e = validateCustomer(customer);
    setErrors(e);
    const keys = Object.keys(e) as (keyof CustomerInfo)[];
    if (keys.length === 0) {
      try {
        if (saveAddress) {
          localStorage.setItem(
            SAVED_ADDR_KEY,
            JSON.stringify({
              fullName: customer.fullName,
              phone: customer.phone,
              email: customer.email,
              province: customer.province,
              district: customer.district,
              address: customer.address,
            }),
          );
        } else {
          localStorage.removeItem(SAVED_ADDR_KEY);
        }
      } catch {
        /* bỏ qua lỗi storage */
      }
      setStep(2);
      return;
    }
    const first = FIELD_ORDER.find((k) => e[k]);
    if (first) setTimeout(() => document.getElementById(`f-${first}`)?.focus(), 0);
  }

  function toStep3() {
    if (!code) setCode(makeOrderCode(new Date(), Math.random)); // tạo một lần, giữ ổn định
    setStep(3);
  }

  function place() {
    if (placed.current) return; // chống bấm đúp
    const order: Order = {
      code,
      createdAt: new Date().toISOString(),
      lines: lines.map((l) => ({ slug: l.album.slug, qty: l.qty, price: l.album.priceVnd })),
      customer,
      shipping,
      payment,
      totals,
    };
    placed.current = true;
    addOrder(order);
    clear();
    router.push(`/dat-hang-thanh-cong?ma=${encodeURIComponent(code)}`);
  }

  const titles = [
    l('Thông tin giao hàng', 'Shipping details'),
    l('Vận chuyển', 'Shipping method'),
    l('Thanh toán', 'Payment'),
  ];
  return (
    <>
      <CheckoutSteps step={step} />
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="step-title">
          <h2 id="step-title" ref={headingRef} tabIndex={-1} className="mb-4 font-serif text-xl text-cream outline-none">
            {titles[step - 1]}
          </h2>
          {step === 1 && (
            <CustomerForm
              value={customer}
              errors={errors}
              onChange={patch}
              onNext={toStep2}
              saveAddress={saveAddress}
              onToggleSaveAddress={setSaveAddress}
            />
          )}
          {step === 2 && (
            <ShippingForm value={shipping} subtotal={subtotal} onChange={setShipping} onBack={() => setStep(1)} onNext={toStep3} />
          )}
          {step === 3 && (
            <PaymentStep
              payment={payment}
              code={code}
              total={totals.total}
              customer={customer}
              onEditAddress={() => setStep(1)}
              onChange={setPayment}
              onBack={() => setStep(2)}
              onPlace={place}
            />
          )}
        </section>
        <OrderSummary lines={lines} totals={totals} />
      </div>
    </>
  );
}
