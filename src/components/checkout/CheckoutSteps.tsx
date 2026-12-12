'use client';

import { useL } from '@/hooks/useLocale';

const STEPS = [
  { vi: 'Thông tin & Địa chỉ', en: 'Contact & Address' },
  { vi: 'Vận chuyển', en: 'Shipping' },
  { vi: 'Thanh toán', en: 'Payment' },
];

export default function CheckoutSteps({ step }: { step: 1 | 2 | 3 }) {
  const l = useL();
  return (
    <ol aria-label={l('Các bước thanh toán', 'Checkout steps')} className="mb-8 flex items-center gap-2 text-sm">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const state = n === step ? 'current' : n < step ? 'done' : 'todo';
        return (
          <li
            key={s.vi}
            aria-current={state === 'current' ? 'step' : undefined}
            className={`flex flex-1 flex-col gap-2 ${state === 'todo' ? 'text-cream/70' : 'text-cream'}`}
          >
            <span
              className={`h-1 rounded-full ${state === 'todo' ? 'bg-amber/30' : state === 'done' ? 'bg-amber' : 'bg-gold'}`}
              aria-hidden="true"
            />
            <span className={state === 'current' ? 'text-gold' : undefined}>
              {n}. {l(s.vi, s.en)}
              {state === 'done' && <span className="sr-only"> {l('(đã xong)', '(completed)')}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
