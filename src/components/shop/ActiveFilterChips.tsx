'use client';

import type { Genre } from '@/lib/types';
import {
  FORMAT_OPTIONS,
  PRICE_PRESETS,
  REGION_OPTIONS,
  customPriceLabel,
  type ShopState,
} from '@/lib/shop-query';

interface Chip {
  key: string;
  label: string;
  ariaLabel: string;
  onRemove: () => void;
}

export default function ActiveFilterChips({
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
  const chips: Chip[] = [];
  const q = state.q.trim();

  if (q) {
    chips.push({
      key: 'q',
      label: `Từ khóa: "${q}"`,
      ariaLabel: `Bỏ tìm kiếm ${q}`,
      onRemove: () => onChange({ q: '' }),
    });
  }

  for (const slug of state.genres) {
    const label = genres.find((g) => g.slug === slug)?.name ?? slug;
    chips.push({
      key: `genre-${slug}`,
      label,
      ariaLabel: `Bỏ lọc thể loại ${label}`,
      onRemove: () => onChange({ genres: state.genres.filter((g) => g !== slug) }),
    });
  }

  for (const fmt of state.formats) {
    const label = FORMAT_OPTIONS.find((f) => f.value === fmt)?.label ?? fmt;
    chips.push({
      key: `format-${fmt}`,
      label,
      ariaLabel: `Bỏ lọc định dạng ${label}`,
      onRemove: () => onChange({ formats: state.formats.filter((f) => f !== fmt) }),
    });
  }

  if (state.price) {
    const label =
      PRICE_PRESETS.find((p) => p.value === state.price)?.label ??
      customPriceLabel(state.price) ??
      state.price;
    chips.push({
      key: 'price',
      label: `Giá: ${label}`,
      ariaLabel: `Bỏ lọc khoảng giá ${label}`,
      onRemove: () => onChange({ price: '' }),
    });
  }

  if (state.region) {
    const label = REGION_OPTIONS.find((r) => r.value === state.region)?.label ?? state.region;
    chips.push({
      key: 'region',
      label: `Khu vực: ${label}`,
      ariaLabel: `Bỏ lọc khu vực ${label}`,
      onRemove: () => onChange({ region: '' }),
    });
  }

  if (chips.length === 0) return null;

  return (
    <div
      data-testid="active-filter-chips"
      role="region"
      aria-label="Bộ lọc đang áp dụng"
      className="mt-3 flex flex-wrap items-center gap-2"
    >
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={c.onRemove}
          aria-label={c.ariaLabel}
          className="inline-flex items-center gap-1.5 rounded-full border border-gold/45 bg-umber/80 px-3 py-1 text-xs text-cream transition-colors hover:border-gold hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          <span>{c.label}</span>
          <span aria-hidden="true" className="text-gold">×</span>
        </button>
      ))}
      <button
        type="button"
        onClick={onClear}
        className="ml-1 text-xs font-medium text-gold underline underline-offset-4 transition-colors hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        Xóa hết
      </button>
    </div>
  );
}
