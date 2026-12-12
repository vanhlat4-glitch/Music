'use client';

import type { AlbumSort } from '@/lib/catalog';
import { SORT_OPTIONS } from '@/lib/shop-query';
import { useActiveLocale, useL } from '@/hooks/useLocale';

const SORT_EN: Record<AlbumSort, string> = {
  featured: 'Featured',
  newest: 'Newest',
  'price-asc': 'Price: Low to High',
  'price-desc': 'Price: High to Low',
  name: 'Title A–Z',
};

export default function SortSelect({
  value,
  onChange,
}: {
  value: AlbumSort;
  onChange: (v: AlbumSort) => void;
}) {
  const locale = useActiveLocale();
  const l = useL();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="shop-sort" className="text-sm text-cream/80">
        {l('Sắp xếp', 'Sort by')}
      </label>
      <select
        id="shop-sort"
        value={value}
        onChange={(e) => onChange(e.target.value as AlbumSort)}
        className="rounded-sm border border-amber/60 bg-ink px-3 py-2 text-sm text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {locale === 'en' ? SORT_EN[o.value] : o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
