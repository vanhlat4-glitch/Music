'use client';

import type { ReactNode } from 'react';
import type { CustomerInfo } from '@/lib/types';
import { PROVINCES } from '@/lib/checkout';
import { useL } from '@/hooks/useLocale';

type Errors = Partial<Record<keyof CustomerInfo, string>>;

const input =
  'w-full rounded-sm border bg-ink px-3 py-2.5 text-cream placeholder:text-cream/60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-gold';

function Field({
  id, label, error, children,
}: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-cream/90">{label}</label>
      {children}
      {error && (
        <p id={`${id}-err`} className="text-sm text-[#ff9a8a]">{error}</p>
      )}
    </div>
  );
}

export default function CustomerForm({
  value,
  errors,
  onChange,
  onNext,
  saveAddress = true,
  onToggleSaveAddress,
}: {
  value: CustomerInfo;
  errors: Errors;
  onChange: (patch: Partial<CustomerInfo>) => void;
  onNext: () => void;
  saveAddress?: boolean;
  onToggleSaveAddress?: (v: boolean) => void;
}) {
  const l = useL();
  const bind = (k: keyof CustomerInfo) => ({
    id: `f-${k}`,
    value: value[k],
    'aria-invalid': errors[k] ? true : undefined,
    'aria-describedby': errors[k] ? `f-${k}-err` : undefined,
    className: `${input} ${errors[k] ? 'border-[#ff9a8a]' : 'border-amber/50'}`,
    onChange: (e: { target: { value: string } }) => onChange({ [k]: e.target.value }),
  });
  return (
    <form
      noValidate
      onSubmit={(e) => { e.preventDefault(); onNext(); }}
      className="grid gap-4 sm:grid-cols-2"
    >
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="rounded-sm border border-[#ff9a8a] px-3 py-2 text-sm text-[#ff9a8a] sm:col-span-2">
          {l('Vui lòng kiểm tra lại các ô được đánh dấu', 'Please check the highlighted fields')}
        </p>
      )}
      <div className="sm:col-span-2">
        <Field id="f-fullName" label={l('Họ và tên', 'Full name')} error={errors.fullName}>
          <input {...bind('fullName')} autoComplete="name" />
        </Field>
      </div>
      <Field id="f-phone" label={l('Số điện thoại', 'Phone number')} error={errors.phone}>
        <input {...bind('phone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="0912345678" />
      </Field>
      <Field id="f-email" label={l('Email (không bắt buộc)', 'Email (optional)')} error={errors.email}>
        <input {...bind('email')} type="email" autoComplete="email" />
      </Field>
      <Field id="f-province" label={l('Tỉnh / Thành phố', 'Province / City')} error={errors.province}>
        <select {...bind('province')} autoComplete="address-level1">
          <option value="">{l('Chọn tỉnh / thành phố', 'Select province / city')}</option>
          {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </Field>
      <Field id="f-district" label={l('Quận / Huyện', 'District')} error={errors.district}>
        <input {...bind('district')} autoComplete="address-level2" />
      </Field>
      <div className="sm:col-span-2">
        <Field id="f-address" label={l('Địa chỉ', 'Street address')} error={errors.address}>
          <input {...bind('address')} autoComplete="street-address" placeholder={l('Số nhà, tên đường, phường / xã', 'House no., street, ward')} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field id="f-note" label={l('Ghi chú (không bắt buộc)', 'Delivery note (optional)')}>
          <textarea {...bind('note')} rows={2} />
        </Field>
      </div>
      {onToggleSaveAddress && (
        <div className="sm:col-span-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-cream/80">
            <input
              type="checkbox"
              checked={saveAddress}
              onChange={(e) => onToggleSaveAddress(e.target.checked)}
              className="accent-gold"
            />
            {l('Lưu địa chỉ giao hàng này cho lần mua sau', 'Save this shipping address for future orders')}
          </label>
        </div>
      )}
      <div className="sm:col-span-2">
        <button
          type="submit"
          className="rounded-sm bg-gold px-6 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
        >
          {l('Tiếp tục', 'Continue')}
        </button>
      </div>
    </form>
  );
}
