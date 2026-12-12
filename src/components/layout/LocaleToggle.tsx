'use client';

import { useActiveLocale } from '@/hooks/useLocale';
import { useLocale, type Locale } from '@/store/locale';

export default function LocaleToggle({ compact = false }: { compact?: boolean }) {
  const active = useActiveLocale();
  const setLocale = useLocale((s) => s.setLocale);

  const btn = (lang: Locale, label: string) => {
    const on = active === lang;
    return (
      <button
        type="button"
        onClick={() => setLocale(lang)}
        aria-pressed={on}
        aria-label={lang === 'vi' ? 'Chuyển sang Tiếng Việt' : 'Switch to English'}
        className={`rounded-full px-2 py-0.5 font-sans text-[11px] font-semibold tracking-[0.12em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
          on ? 'bg-gold text-ink' : 'text-cream/80 hover:text-gold'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div
      role="group"
      aria-label={active === 'en' ? 'Language selector' : 'Chọn ngôn ngữ'}
      className={`inline-flex items-center gap-0.5 rounded-full border border-amber/55 bg-ink/60 p-0.5 ${
        compact ? '' : 'shrink-0'
      }`}
    >
      {btn('vi', 'VI')}
      {btn('en', 'EN')}
    </div>
  );
}
