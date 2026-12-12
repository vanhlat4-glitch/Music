'use client';

import Link from 'next/link';
import { useToast, type ToastTone } from '@/store/toast';

function ToneIcon({ tone }: { tone: ToastTone }) {
  if (tone === 'wish') {
    return (
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="shrink-0 text-gold">
        <path
          d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3 5 6.4 5c2 0 3.6 1.1 5.6 3.2C14 6.1 15.6 5 17.6 5 21 5 22.8 8.6 21.5 11.8 19.5 16.4 12 21 12 21z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="shrink-0 text-gold">
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.2 2.4 2.4 4.8-4.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function ToastRegion() {
  const items = useToast((s) => s.items);
  const dismiss = useToast((s) => s.dismiss);

  if (items.length === 0) return null;

  return (
    <div
      aria-label="Thông báo nhanh"
      className="pointer-events-none fixed bottom-4 right-4 z-40 flex flex-col gap-2.5 max-sm:inset-x-4 sm:bottom-5 sm:right-5 sm:w-88"
    >
      {items.map((t) => (
        <div
          key={t.id}
          role="status"
          aria-live="polite"
          className="animate-toast-in pointer-events-auto flex items-center gap-3 rounded-md border border-gold/55 bg-umber/95 px-4 py-3 text-sm text-cream shadow-[0_12px_32px_rgba(0,0,0,0.65)] backdrop-blur-md"
        >
          <ToneIcon tone={t.tone} />
          <p className="min-w-0 flex-1 leading-snug">{t.message}</p>
          {t.href && t.actionLabel && (
            <Link
              href={t.href}
              onClick={() => dismiss(t.id)}
              className="shrink-0 text-xs font-medium tracking-wide text-gold underline underline-offset-4 transition-colors hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              {t.actionLabel}
            </Link>
          )}
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            aria-label="Đóng thông báo"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-cream/70 transition-colors hover:bg-cream/10 hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
