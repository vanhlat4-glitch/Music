'use client';

import type { Format, Genre, GenreSlug } from '@/lib/types';
import { useActiveLocale, useL } from '@/hooks/useLocale';
import { localizeGenre } from '@/store/locale';
import {
  FORMAT_OPTIONS,
  PRICE_PRESETS,
  customPriceLabel,
  REGION_OPTIONS,
  hasActiveFilters,
  type ShopState,
} from '@/lib/shop-query';

const PRICE_EN: Record<string, string> = {
  '0-599999': 'Under 600,000 ₫',
  '600000-1000000': '600,000–1,000,000 ₫',
  '1000001-1300000': '1,000,000–1,300,000 ₫',
  '1300001-': 'Over 1,300,000 ₫',
};
const REGION_EN: Record<'vn' | 'intl', string> = {
  vn: 'Vietnam',
  intl: 'International',
};

const legend = 'mb-2 font-serif text-sm tracking-[0.12em] text-gold';
const row = 'flex min-h-9 cursor-pointer items-center gap-2 text-sm text-cream';
const input = 'h-4 w-4 accent-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export default function FilterPanel({
  genres,
  state,
  onChange,
  onClear,
}: {
  genres: Genre[];
  state: ShopState;
  onChange: (patch: Partial<ShopState>) => void;
  onClear: () => void;
}) {
  const locale = useActiveLocale();
  const l = useL();
  return (
    <div className="flex flex-col gap-5">
      <fieldset>
        <legend className={legend}>{l('Thể loại', 'Genre')}</legend>
        {genres.map((g) => (
          <label key={g.slug} className={row}>
            <input
              type="checkbox"
              className={input}
              checked={state.genres.includes(g.slug as GenreSlug)}
              onChange={() => onChange({ genres: toggle(state.genres, g.slug as GenreSlug) })}
            />
            {localizeGenre(g.slug, g.name, g.tagline, locale).name}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend className={legend}>{l('Định dạng', 'Format')}</legend>
        {FORMAT_OPTIONS.map((o) => (
          <label key={o.value} className={row}>
            <input
              type="checkbox"
              className={input}
              checked={state.formats.includes(o.value as Format)}
              onChange={() => onChange({ formats: toggle(state.formats, o.value as Format) })}
            />
            {o.label}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend className={legend}>{l('Khoảng giá', 'Price range')}</legend>
        {customPriceLabel(state.price) && (
          <button
            type="button"
            onClick={() => onChange({ price: '' })}
            className="mb-2 rounded-full border border-gold/70 px-3 py-1 text-sm text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {l('Khoảng giá tùy chỉnh', 'Custom price')}: {customPriceLabel(state.price)} ✕
          </button>
        )}
        <label className={row}>
          <input type="radio" name="gia" className={input} checked={state.price === ''} onChange={() => onChange({ price: '' })} />
          {l('Tất cả', 'All')}
        </label>
        {PRICE_PRESETS.map((p) => (
          <label key={p.value} className={row}>
            <input
              type="radio"
              name="gia"
              className={input}
              checked={state.price === p.value}
              onChange={() => onChange({ price: p.value })}
            />
            {locale === 'en' ? PRICE_EN[p.value] ?? p.label : p.label}
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend className={legend}>{l('Khu vực', 'Region')}</legend>
        <label className={row}>
          <input type="radio" name="khu-vuc" className={input} checked={state.region === ''} onChange={() => onChange({ region: '' })} />
          {l('Tất cả', 'All')}
        </label>
        {REGION_OPTIONS.map((o) => (
          <label key={o.value} className={row}>
            <input
              type="radio"
              name="khu-vuc"
              className={input}
              checked={state.region === o.value}
              onChange={() => onChange({ region: o.value })}
            />
            {locale === 'en' ? REGION_EN[o.value] : o.label}
          </label>
        ))}
      </fieldset>

      {hasActiveFilters(state) && (
        <button
          type="button"
          onClick={onClear}
          className="self-start text-sm text-gold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          {l('Xóa bộ lọc', 'Clear filters')}
        </button>
      )}
    </div>
  );
}
