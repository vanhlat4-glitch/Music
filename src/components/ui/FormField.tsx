import type { ReactNode } from 'react';

const base =
  'w-full rounded-sm border bg-ink px-3 py-2.5 text-cream placeholder:text-cream/60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-gold';

/** Thuộc tính chung cho ô nhập: id, aria-invalid, aria-describedby trỏ tới lỗi `${id}-err`. */
export function fieldProps(id: string, error?: string) {
  return {
    id,
    'aria-invalid': error ? (true as const) : undefined,
    'aria-describedby': error ? `${id}-err` : undefined,
    className: `${base} ${error ? 'border-[#ff9a8a]' : 'border-amber/50'}`,
  };
}

export default function FormField({
  id, label, error, children,
}: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-cream/90">{label}</label>
      {children}
      {error && <p id={`${id}-err`} className="text-sm text-[#ff9a8a]">{error}</p>}
    </div>
  );
}

export function ErrorSummary({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-sm border border-[#ff9a8a] px-3 py-2 text-sm text-[#ff9a8a]">
      {children}
    </p>
  );
}

export const primaryButton =
  'rounded-sm bg-gold px-6 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream';
