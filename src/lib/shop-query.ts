import type { AlbumFilter, AlbumSort } from './catalog';
import type { Format, GenreSlug } from './types';

export const SORT_OPTIONS: { value: AlbumSort; label: string }[] = [
  { value: 'featured', label: 'Nổi bật' },
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price-asc', label: 'Giá tăng dần' },
  { value: 'price-desc', label: 'Giá giảm dần' },
  { value: 'name', label: 'Tên A–Z' },
];

export const FORMAT_OPTIONS: { value: Format; label: string }[] = [
  { value: 'LP12', label: 'Album (LP 12″)' },
  { value: 'SINGLE7', label: 'Single (7″)' },
];

export const REGION_OPTIONS: { value: 'vn' | 'intl'; label: string }[] = [
  { value: 'vn', label: 'Việt Nam' },
  { value: 'intl', label: 'Quốc tế' },
];

export const PRICE_PRESETS: { value: string; label: string }[] = [
  { value: '0-599999', label: 'Dưới 600.000 ₫' },
  { value: '600000-1000000', label: '600.000–1.000.000 ₫' },
  { value: '1000001-1300000', label: '1.000.000–1.300.000 ₫' },
  { value: '1300001-', label: 'Trên 1.300.000 ₫' },
];

export interface ShopState {
  q: string;
  genres: GenreSlug[];
  formats: Format[];
  /** dạng "min-max" (max có thể để trống), hoặc '' nếu không lọc giá */
  price: string;
  region: '' | 'vn' | 'intl';
  sort: AlbumSort;
}

export const EMPTY_STATE: ShopState = {
  q: '',
  genres: [],
  formats: [],
  price: '',
  region: '',
  sort: 'featured',
};

interface ParamReader {
  get(name: string): string | null;
}

const list = (v: string | null) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : []);

/** Đọc query URL; giá trị lạ bị bỏ qua. */
export function parseShopState(sp: ParamReader, validGenres: readonly GenreSlug[]): ShopState {
  const genres = list(sp.get('the-loai')).filter((g): g is GenreSlug =>
    (validGenres as readonly string[]).includes(g),
  );
  const formats = list(sp.get('dinh-dang')).filter((f): f is Format => f === 'LP12' || f === 'SINGLE7');
  const gia = sp.get('gia') ?? '';
  const region = sp.get('khu-vuc');
  const sort = sp.get('sap-xep');
  return {
    q: sp.get('q') ?? '',
    genres: [...new Set(genres)],
    formats: [...new Set(formats)],
    price: parsePrice(gia) ? gia : '',
    region: region === 'vn' || region === 'intl' ? region : '',
    sort: SORT_OPTIONS.some((o) => o.value === sort) ? (sort as AlbumSort) : 'featured',
  };
}

export function parsePrice(v: string): { min?: number; max?: number } | null {
  const m = /^(\d*)-(\d*)$/.exec(v);
  if (!m || (m[1] === '' && m[2] === '')) return null;
  const min = m[1] === '' ? undefined : Number(m[1]);
  const max = m[2] === '' ? undefined : Number(m[2]);
  if (min !== undefined && max !== undefined && min > max) return null;
  return { min, max };
}

export function serializeShopState(s: ShopState): string {
  const p = new URLSearchParams();
  if (s.q.trim()) p.set('q', s.q);
  if (s.genres.length) p.set('the-loai', s.genres.join(','));
  if (s.formats.length) p.set('dinh-dang', s.formats.join(','));
  if (s.price) p.set('gia', s.price);
  if (s.region) p.set('khu-vuc', s.region);
  if (s.sort !== 'featured') p.set('sap-xep', s.sort);
  // giữ dấu phẩy dễ đọc trong URL
  return p.toString().replace(/%2C/g, ',');
}

export function toAlbumFilter(s: ShopState): AlbumFilter {
  const price = parsePrice(s.price);
  return {
    q: s.q,
    genres: s.genres,
    formats: s.formats,
    region: s.region || undefined,
    priceMin: price?.min,
    priceMax: price?.max,
  };
}

export function hasActiveFilters(s: ShopState): boolean {
  return Boolean(s.q.trim() || s.genres.length || s.formats.length || s.price || s.region);
}

/** Nhãn cho khoảng giá tùy chỉnh (không trùng preset nào), '' nếu không có. */
export function customPriceLabel(price: string): string {
  if (!price || PRICE_PRESETS.some((p) => p.value === price)) return '';
  const r = parsePrice(price);
  if (!r) return '';
  const f = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ₫';
  if (r.min !== undefined && r.max !== undefined) return `${f(r.min)} – ${f(r.max)}`;
  if (r.min !== undefined) return `Từ ${f(r.min)}`;
  return `Đến ${f(r.max as number)}`;
}
