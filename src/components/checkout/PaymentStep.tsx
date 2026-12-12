'use client';

import { useEffect, useRef, useState } from 'react';
import type { CustomerInfo } from '@/lib/types';
import { formatVnd } from '@/lib/format';
import { useL } from '@/hooks/useLocale';
import FakeQr from './FakeQr';

export const BANK = { name: 'Vietcombank', account: '0123 456 789', owner: 'CONG TY MAT B' };

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  async function onCopy() {
    try {
      await navigator.clipboard?.writeText(value);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      /* trình duyệt không cho phép clipboard */
    }
  }

  return (
    <button
      type="button"
      onClick={() => void onCopy()}
      aria-label={`Sao chép ${label}`}
      className="ml-2 rounded-sm border border-gold/40 px-2 py-0.5 text-xs text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
    >
      {copied ? 'Đã chép' : 'Sao chép'}
    </button>
  );
}

export default function PaymentStep({
  payment, code, total, customer, onEditAddress, onChange, onBack, onPlace,
}: {
  payment: 'cod' | 'qr'; code: string; total: number;
  customer?: CustomerInfo; onEditAddress?: () => void;
  onChange: (p: 'cod' | 'qr') => void; onBack: () => void; onPlace: () => void;
}) {
  const l = useL();
  const opts: { id: 'cod' | 'qr'; label: string }[] = [
    { id: 'cod', label: l('Thanh toán khi nhận hàng (COD)', 'Cash on delivery (COD)') },
    { id: 'qr', label: l('Chuyển khoản QR', 'QR Bank Transfer') },
  ];
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 font-serif text-lg text-gold">{l('Phương thức thanh toán', 'Payment method')}</legend>

      {customer && (
        <div className="mb-2 rounded-sm border border-amber/35 bg-umber/45 px-4 py-3 text-xs text-cream/85">
          <div className="flex items-center justify-between gap-2">
            <span className="font-serif tracking-[0.18em] text-gold uppercase">{l('Giao tới địa chỉ', 'Delivering to')}</span>
            {onEditAddress && (
              <button type="button" onClick={onEditAddress} className="text-gold underline underline-offset-4 hover:text-cream">
                {l('Sửa địa chỉ', 'Edit address')}
              </button>
            )}
          </div>
          <p className="mt-1.5 font-medium text-cream">
            {customer.fullName} · {customer.phone}
          </p>
          <p className="mt-0.5 text-cream/75">
            {customer.address}, {customer.district}, {customer.province}
          </p>
        </div>
      )}

      {opts.map((o) => (
        <label
          key={o.id}
          className={`flex cursor-pointer items-center gap-3 rounded-sm border px-4 py-3 ${payment === o.id ? 'border-gold bg-umber' : 'border-amber/40'}`}
        >
          <input type="radio" name="payment" checked={payment === o.id} onChange={() => onChange(o.id)} className="accent-[#ffcf86]" />
          <span>{o.label}</span>
        </label>
      ))}

      {payment === 'qr' && (
        <div className="mt-2 flex flex-col items-center gap-4 rounded-md border border-amber/40 bg-umber/60 p-5 sm:flex-row sm:items-start">
          <FakeQr code={code} />
          <div className="space-y-1.5 text-sm">
            <p>{l('Ngân hàng:', 'Bank:')} {BANK.name}</p>
            <p className="flex flex-wrap items-center">
              <span>{l('STK:', 'Account:')} {BANK.account}</span>
              <CopyButton value={BANK.account.replace(/\s+/g, '')} label="số tài khoản" />
            </p>
            <p>{l('Chủ TK:', 'Account holder:')} {BANK.owner}</p>
            <p>{l('Số tiền:', 'Amount:')} <span className="text-gold">{formatVnd(total)}</span></p>
            <p className="flex flex-wrap items-center">
              <span>{l('Nội dung:', 'Reference:')} <span className="font-mono text-gold">{code}</span></span>
              <CopyButton value={code} label="mã đơn hàng" />
            </p>
            <p className="pt-1 text-xs text-cream/65">
              {l(
                'Mã QR chỉ mang tính minh họa — đây là cửa hàng mô phỏng, không có giao dịch thật.',
                'Demo QR code only — this is a simulated storefront with no real money transfer.',
              )}
            </p>
          </div>
        </div>
      )}

      <div className="mt-3 flex gap-3">
        <button type="button" onClick={onBack} className="rounded-sm border border-gold/70 px-5 py-2.5 text-sm text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold">
          {l('Quay lại', 'Back')}
        </button>
        <button type="button" onClick={onPlace} className="rounded-sm bg-gold px-6 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream">
          {payment === 'qr' ? l('Tôi đã chuyển khoản', 'I have transferred') : l('Đặt hàng', 'Place order')}
        </button>
      </div>
    </fieldset>
  );
}
