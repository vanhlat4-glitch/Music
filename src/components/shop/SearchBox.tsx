'use client';

import { useEffect, useRef } from 'react';
import { useL } from '@/hooks/useLocale';

export default function SearchBox({
  value,
  onChange,
  autoFocus = false,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  const l = useL();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  return (
    <div className="w-full">
      <label htmlFor="shop-search" className="sr-only">
        {l('Tìm kiếm', 'Search')}
      </label>
      <input
        id="shop-search"
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={l('Tìm tên đĩa, nghệ sĩ, bài hát…', 'Search records, artists, tracks…')}
        autoComplete="off"
        className="w-full rounded-sm border border-amber/60 bg-ink px-3 py-2.5 text-cream placeholder:text-cream/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      />
    </div>
  );
}
