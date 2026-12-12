'use client';

import type { ShippingMethod } from '@/lib/types';
import { formatVnd } from '@/lib/format';
import { shippingFee } from '@/lib/checkout';
import { useL } from '@/hooks/useLocale';

export default function ShippingForm({
  value, subtotal, onChange, onBack, onNext,
}: {
  value: ShippingMethod; subtotal: number;
  onChange: (m: ShippingMethod) => void; onBack: () => void; onNext: () => void;
}) {
  const l = useL();
  const opts: { id: ShippingMethod; label: string; eta: string }[] = [
    { id: 'standard', label: l('Giao tiêu chuẩn', 'Standard delivery'), eta: l('3–5 ngày', '3–5 days') },
    { id: 'express', label: l('Giao nhanh', 'Express delivery'), eta: l('1–2 ngày', '1–2 days') },
  ];
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-serif text-lg text-gold">{l('Phương thức vận chuyển', 'Shipping method')}</legend>
      {opts.map((o) => {
        const fee = shippingFee(subtotal, o.id);
        return (
          <label
            key={o.id}
            className={`flex cursor-pointer items-center gap-3 rounded-sm border px-4 py-3 ${value === o.id ? 'border-gold bg-umber' : 'border-amber/40'}`}
          >
            <input type="radio" name="shipping" checked={value === o.id} onChange={() => onChange(o.id)} className="accent-[#ffcf86]" />
            <span className="flex-1">{o.label} <span className="text-cream/70">· {o.eta}</span></span>
            <span className="text-gold">{fee === 0 ? l('Miễn phí', 'Free') : formatVnd(fee)}</span>
          </label>
        );
      })}
      <div className="mt-3 flex gap-3">
        <button type="button" onClick={onBack} className="rounded-sm border border-gold/70 px-5 py-2.5 text-sm text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold">
          {l('Quay lại', 'Back')}
        </button>
        <button type="button" onClick={onNext} className="rounded-sm bg-gold px-6 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream">
          {l('Tiếp tục', 'Continue')}
        </button>
      </div>
    </fieldset>
  );
}
