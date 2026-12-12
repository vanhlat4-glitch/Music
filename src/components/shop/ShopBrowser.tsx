'use client';

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useHydrated } from '@/hooks/useHydrated';
import { useL } from '@/hooks/useLocale';
import { useModeration } from '@/store/moderation';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { getCatalog, filterAlbums, sortAlbums } from '@/lib/catalog';
import {
  EMPTY_STATE,
  hasActiveFilters,
  parseShopState,
  serializeShopState,
  toAlbumFilter,
  type ShopState,
} from '@/lib/shop-query';
import ActiveFilterChips from './ActiveFilterChips';
import AlbumCard from './AlbumCard';
import FilterPanel from './FilterPanel';
import SearchBox from './SearchBox';
import SortSelect from './SortSelect';
import CommunityListingsShelf from './CommunityListingsShelf';

const { genres, albums } = getCatalog();
const genreSlugs = genres.map((g) => g.slug);

/**
 * Đọc query của URL mà không biến cả lưới đĩa thành "client-only": `useSearchParams` bị cô lập trong thành phần
 * nhỏ này (bọc Suspense) nên trang vẫn được dựng sẵn ở server với trạng thái mặc định (bìa đĩa có ngay trong HTML,
 * LCP không phải chờ hydrate). Query thật được đồng bộ vào state bằng layout effect (trước khi vẽ).
 * Khi tải thẳng URL có query, script nội tuyến ở page đặt `html[data-shop-q]` để ẩn khung (visibility, giữ chỗ nên
 * không CLS) tới khi state đã khớp URL: không bao giờ hiện danh sách mặc định / số đếm sai cho URL đã lọc.
 */
function UrlParamsBridge({ onChange }: { onChange: (key: string) => void }) {
  const key = useSearchParams().toString();
  useLayoutEffect(() => onChange(key), [key, onChange]);
  return null;
}

export default function ShopBrowser() {
  const l = useL();
  const router = useRouter();
  const pathname = usePathname();
  const [paramsKey, setParamsKey] = useState('');
  const [reported, setReported] = useState(false);
  const report = useCallback((key: string) => {
    setParamsKey(key);
    setReported(true);
  }, []);
  const params = useMemo(() => new URLSearchParams(paramsKey), [paramsKey]);
  // state cục bộ là nguồn chính (cập nhật tức thì); URL phản chiếu (debounce) để chia sẻ / tải lại
  const [state, setState] = useState<ShopState>(() => parseShopState(params, genreSlugs));
  const stateRef = useRef(state);
  const lastWritten = useRef(serializeShopState(state));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [drawer, setDrawer] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const wasOpen = useRef(false);
  const focusSearch = params.get('focus') === 'search';

  // URL đổi từ bên ngoài (vd. bấm "CỬA HÀNG" ở header) → đồng bộ lại state.
  // Bỏ qua URL do chính mình vừa ghi để không bị vòng lặp / mất ký tự đang gõ.
  useLayoutEffect(() => {
    const parsed = parseShopState(new URLSearchParams(paramsKey), genreSlugs);
    const qs = serializeShopState(parsed);
    if (qs === lastWritten.current) return;
    if (timer.current) clearTimeout(timer.current);
    lastWritten.current = qs;
    stateRef.current = parsed;
    setState(parsed);
  }, [paramsKey]);

  // Bridge đã báo query và state đã đồng bộ (cùng commit, trước khi vẽ): hiện lại khung.
  useLayoutEffect(() => {
    if (reported) document.documentElement.removeAttribute('data-shop-q');
  }, [reported]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Ngăn kéo: focus vào nút đóng khi mở, trả focus về nút "Bộ lọc" khi đóng; Esc đóng
  useEffect(() => {
    if (drawer) {
      wasOpen.current = true;
      closeRef.current?.focus();
      const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      triggerRef.current?.focus();
    }
  }, [drawer]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => mq.matches && setDrawer(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const trapTab = useFocusTrap(asideRef, drawer);

  function update(patch: Partial<ShopState>) {
    const next = { ...stateRef.current, ...patch };
    stateRef.current = next;
    setState(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const qs = serializeShopState(next);
      lastWritten.current = qs;
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, 250);
  }
  function clear() {
    update({ ...EMPTY_STATE, sort: stateRef.current.sort });
  }

  const hydrated = useHydrated();
  const catalogOverrides = useModeration((s) => s.catalogOverrides);
  const liveAlbums = useMemo(() => {
    if (!hydrated || Object.keys(catalogOverrides).length === 0) return albums;
    return albums
      .filter((a) => !catalogOverrides[a.slug]?.hidden)
      .map((a) => {
        const ov = catalogOverrides[a.slug];
        return ov
          ? {
              ...a,
              stock: ov.stock ?? a.stock,
              priceVnd: ov.priceVnd ?? a.priceVnd,
              isFeatured: ov.isFeatured ?? a.isFeatured,
            }
          : a;
      });
  }, [hydrated, catalogOverrides]);

  const results = useMemo(
    () => sortAlbums(filterAlbums(liveAlbums, toAlbumFilter(state)), state.sort),
    [liveAlbums, state],
  );

  return (
    <div data-shop-root className="mx-auto w-full max-w-7xl px-6 pb-16 md:px-12">
      <Suspense fallback={null}>
        <UrlParamsBridge onChange={report} />
      </Suspense>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1">
          <SearchBox value={state.q} onChange={(v) => update({ q: v })} autoFocus={focusSearch} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            ref={triggerRef}
            onClick={() => setDrawer(true)}
            aria-expanded={drawer}
            aria-controls="shop-filters"
            className="rounded-sm border border-gold/70 px-4 py-2 text-sm text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold lg:hidden"
          >
            {l('Bộ lọc', 'Filters')}
          </button>
          <SortSelect value={state.sort} onChange={(sort) => update({ sort })} />
        </div>
      </div>

      <p role="status" aria-live="polite" className="mt-4 text-sm text-cream/80">
        {results.length} {l('đĩa', results.length === 1 ? 'record' : 'records')}
      </p>

      <ActiveFilterChips genres={genres} state={state} onChange={update} onClear={clear} />

      <div className="mt-4 flex gap-8">
        {drawer && (
          <div
            className="fixed inset-0 z-30 bg-ink/70 lg:hidden"
            onClick={() => setDrawer(false)}
            aria-hidden="true"
          />
        )}
        <aside
          id="shop-filters"
          ref={asideRef}
          role={drawer ? 'dialog' : undefined}
          aria-modal={drawer ? true : undefined}
          aria-label="Bộ lọc"
          onKeyDown={trapTab}
          className={`fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] overflow-y-auto border-r border-amber/40 bg-umber p-5 lg:static lg:z-auto lg:w-56 lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 ${
            drawer
              ? 'translate-x-0 transition-transform duration-200'
              : 'max-lg:invisible -translate-x-full transition-[transform,visibility] duration-200'
          }`}
        >
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <span className="font-serif text-lg text-gold">Bộ lọc</span>
            <button
              type="button"
              ref={closeRef}
              onClick={() => setDrawer(false)}
              aria-label="Đóng bộ lọc"
              className="rounded-sm px-2 py-1 text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              ✕
            </button>
          </div>
          <FilterPanel genres={genres} state={state} onChange={update} onClear={clear} />
          <button
            type="button"
            onClick={() => setDrawer(false)}
            className="mt-6 w-full rounded-sm bg-gold px-4 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream lg:hidden"
          >
            Xem kết quả
          </button>
        </aside>

        <div className="min-w-0 flex-1">
          {results.length === 0 ? (
            <div className="rounded-md border border-amber/40 bg-umber/50 px-6 py-14 text-center">
              <p className="font-serif text-xl text-cream">{l('Không tìm thấy đĩa phù hợp', 'No matching records found')}</p>
              <p className="mt-2 text-sm text-cream/75">{l('Thử từ khóa khác hoặc bỏ bớt bộ lọc.', 'Try another keyword or clear some filters.')}</p>
              {hasActiveFilters(state) && (
                <button
                  type="button"
                  onClick={clear}
                  className="mt-5 rounded-sm bg-gold px-5 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
                >
                  {l('Xóa bộ lọc', 'Clear filters')}
                </button>
              )}
            </div>
          ) : (
            // content-visibility: thẻ dưới màn hình bỏ qua layout/paint tới khi cuộn tới (giảm TBT); 4 thẻ đầu luôn dựng.
            <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-5 xl:grid-cols-4">
              {results.map((a, i) => (
                <li key={a.slug} className={i < 4 ? undefined : '[content-visibility:auto] [contain-intrinsic-size:auto_22rem]'}>
                  <AlbumCard album={a} priority={i < 4} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <CommunityListingsShelf />
    </div>
  );
}
