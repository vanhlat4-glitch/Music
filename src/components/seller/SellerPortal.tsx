'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { getCatalog } from '@/lib/catalog';
import { PROVINCES, PHONE_RE } from '@/lib/checkout';
import { formatVnd } from '@/lib/format';
import { getOrderStatusMeta } from '@/lib/order-status';
import type { Format, GenreSlug } from '@/lib/types';
import { useHydrated } from '@/hooks/useHydrated';
import { useActiveLocale, useL } from '@/hooks/useLocale';
import { localizeGenre } from '@/store/locale';
import { useAuth } from '@/store/auth';
import { useOrders } from '@/store/orders';
import {
  SELLER_COVER_PRESETS,
  useSeller,
  type ListingStatus,
} from '@/store/seller';

type SellerTab = 'listings' | 'create' | 'orders' | 'profile';

const GENRES = getCatalog().genres;

const STATUS_META: Record<ListingStatus, { vi: string; en: string; cls: string }> = {
  approved: { vi: 'Đang bán trên cửa hàng', en: 'Live on storefront', cls: 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200' },
  pending: { vi: 'Chờ Admin kiểm duyệt', en: 'Pending review', cls: 'border-gold/60 bg-gold/10 text-gold' },
  rejected: { vi: 'Bị từ chối', en: 'Rejected', cls: 'border-rose-400/60 bg-velvet/70 text-rose-200' },
  paused: { vi: 'Đang tạm ẩn', en: 'Paused', cls: 'border-amber/40 bg-ink text-cream/70' },
};

const CONDITIONS = [
  'Mới · Nguyên seal',
  'Like New (NM) · Rất mới',
  'VG+ · Nghe sạch, bìa đẹp',
  'VG · Có dấu thời gian',
];

const inputCls =
  'mt-1.5 w-full rounded-sm border border-amber/50 bg-ink px-3.5 py-2.5 text-sm text-cream placeholder:text-cream/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';

export default function SellerPortal() {
  const uid = useId();
  const hydrated = useHydrated();
  const locale = useActiveLocale();
  const l = useL();

  const user = useAuth((s) => s.user);
  const profile = useSeller((s) => s.profile);
  const listings = useSeller((s) => s.listings);
  const saveProfile = useSeller((s) => s.saveProfile);
  const createListing = useSeller((s) => s.createListing);
  const updateListing = useSeller((s) => s.updateListing);
  const togglePause = useSeller((s) => s.togglePause);
  const deleteListing = useSeller((s) => s.deleteListing);
  const orders = useOrders((s) => s.orders);

  const [tab, setTab] = useState<SellerTab>('listings');
  const [filter, setFilter] = useState<'all' | ListingStatus>('all');

  // Form đăng bán đĩa mới
  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [genre, setGenre] = useState<GenreSlug>('jazz');
  const [format, setFormat] = useState<Format>('LP12');
  const [rpm, setRpm] = useState<33 | 45>(33);
  const [year, setYear] = useState('2022');
  const [condition, setCondition] = useState(CONDITIONS[1]);
  const [priceVnd, setPriceVnd] = useState('950000');
  const [stock, setStock] = useState('1');
  const [coverSrc, setCoverSrc] = useState<string>(SELLER_COVER_PRESETS[0].src);
  const [description, setDescription] = useState('');
  const [shopNameOverride, setShopNameOverride] = useState('');
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState('');

  // Form hồ sơ gian hàng
  const [profDraft, setProfDraft] = useState<typeof profile | null>(null);
  const [profNotice, setProfNotice] = useState('');
  const [profError, setProfError] = useState('');
  const activeProfile = profDraft ?? (hydrated ? profile : { shopName: '', phone: '', city: 'Hà Nội', bio: '' });

  const safeListings = useMemo(() => (hydrated ? listings : []), [hydrated, listings]);
  const sellerSlugs = useMemo(() => new Set(safeListings.map((x) => x.slug)), [safeListings]);

  const sellerOrders = useMemo(() => {
    if (!hydrated) return [];
    return orders.filter((o) => o.lines.some((line) => sellerSlugs.has(line.slug)));
  }, [hydrated, orders, sellerSlugs]);

  const stats = useMemo(() => {
    const live = safeListings.filter((x) => x.status === 'approved').length;
    const pending = safeListings.filter((x) => x.status === 'pending').length;
    const revenue = sellerOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce(
        (sum, o) =>
          sum +
          o.lines
            .filter((line) => sellerSlugs.has(line.slug))
            .reduce((s, line) => s + line.price * line.qty, 0),
        0,
      );
    return { live, pending, orderCount: sellerOrders.length, revenue };
  }, [safeListings, sellerOrders, sellerSlugs]);

  const filteredListings =
    filter === 'all' ? safeListings : safeListings.filter((x) => x.status === filter);

  function onCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setFormNotice('');

    const priceNum = Number(priceVnd.replace(/[^\d]/g, ''));
    const stockNum = Number(stock);
    const yearNum = Number(year);

    if (!title.trim() || !artistName.trim()) {
      setFormError(l('Vui lòng nhập tên đĩa và tên nghệ sĩ.', 'Please enter both album title and artist name.'));
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 50_000) {
      setFormError(l('Giá bán tối thiểu là 50.000 ₫.', 'Minimum price is 50,000 ₫.'));
      return;
    }
    if (!Number.isFinite(stockNum) || stockNum < 1) {
      setFormError(l('Số lượng tồn kho cần tối thiểu 1 đĩa.', 'Stock must be at least 1 record.'));
      return;
    }
    if (description.trim().length < 15) {
      setFormError(l('Vui lòng mô tả tình trạng đĩa ít nhất 15 ký tự.', 'Please describe the record condition in at least 15 characters.'));
      return;
    }

    const sellerName =
      shopNameOverride.trim() || profile.shopName || user?.name || l('Người bán cộng đồng', 'Community Seller');

    const created = createListing({
      title,
      artistName,
      genre,
      format,
      rpm,
      year: Number.isFinite(yearNum) ? yearNum : 2024,
      condition,
      priceVnd: priceNum,
      stock: stockNum,
      coverSrc,
      description,
      sellerName,
    });

    setTitle('');
    setArtistName('');
    setDescription('');
    setFormNotice(
      l(
        `Đã gửi "${created.title}" vào hàng chờ kiểm duyệt Admin! Sau khi duyệt, đĩa sẽ hiện ngay trên trang Cửa hàng.`,
        `Submitted "${created.title}" for Admin moderation! Once approved, it will appear live on the Shop page.`,
      ),
    );
    setTab('listings');
  }

  function onProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    setProfError('');
    setProfNotice('');
    if (!activeProfile.shopName.trim()) {
      setProfError(l('Vui lòng nhập tên gian hàng hoặc tên người bán.', 'Please enter your shop or seller name.'));
      return;
    }
    if (activeProfile.phone.trim() && !PHONE_RE.test(activeProfile.phone.trim().replace(/[\s.-]/g, ''))) {
      setProfError(l('Số điện thoại không đúng định dạng Việt Nam.', 'Invalid Vietnam phone number format.'));
      return;
    }
    saveProfile(activeProfile);
    setProfDraft(null);
    setProfNotice(l('Đã lưu hồ sơ người bán.', 'Seller profile saved.'));
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-6 pb-20 pt-8 md:px-12">
      {/* Thống kê nhanh của người bán */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border border-amber/35 bg-umber/60 p-5">
          <p className="text-xs tracking-[0.2em] text-cream/70 uppercase">{l('Đĩa đang lên kệ', 'Live listings')}</p>
          <p className="mt-2 font-serif text-3xl text-emerald-300">{stats.live}</p>
        </div>
        <div className="rounded-md border border-amber/35 bg-umber/60 p-5">
          <p className="text-xs tracking-[0.2em] text-cream/70 uppercase">{l('Chờ Admin duyệt', 'Pending approval')}</p>
          <p className="mt-2 font-serif text-3xl text-gold">{stats.pending}</p>
        </div>
        <div className="rounded-md border border-amber/35 bg-umber/60 p-5">
          <p className="text-xs tracking-[0.2em] text-cream/70 uppercase">{l('Đơn mua đĩa ký gửi', 'Consignment orders')}</p>
          <p className="mt-2 font-serif text-3xl text-cream">{stats.orderCount}</p>
        </div>
        <div className="rounded-md border border-amber/35 bg-umber/60 p-5">
          <p className="text-xs tracking-[0.2em] text-cream/70 uppercase">{l('Doanh thu ký gửi', 'Consignment revenue')}</p>
          <p className="mt-2 font-serif text-2xl text-gold">{formatVnd(stats.revenue)}</p>
        </div>
      </div>

      {/* Thanh điều hướng tab */}
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-b border-amber/30 pb-4">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: 'listings', label: l('Kho đĩa của tôi', 'My listings'), count: safeListings.length },
              { key: 'create', label: l('+ Đăng bán đĩa mới', '+ List a record') },
              { key: 'orders', label: l('Đơn bán hàng', 'Sales orders'), count: sellerOrders.length },
              { key: 'profile', label: l('Hồ sơ gian hàng', 'Seller profile') },
            ] as const
          ).map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-2 rounded-sm border px-4 py-2 text-xs font-medium tracking-[0.06em] transition-colors ${
                  active
                    ? 'border-gold bg-gold text-ink'
                    : 'border-amber/40 bg-umber/40 text-cream/85 hover:border-gold hover:text-gold'
                }`}
              >
                <span>{t.label}</span>
                {'count' in t && typeof t.count === 'number' && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      active ? 'bg-ink text-gold' : 'bg-gold/15 text-gold'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <Link
          href="/cua-hang#ky-gui"
          className="text-xs text-gold underline underline-offset-4 hover:text-cream"
        >
          {l('Xem kệ ký gửi trên Cửa hàng →', 'View community shelf on Shop →')}
        </Link>
      </div>

      {formNotice && (
        <p role="status" className="mt-5 rounded-sm border border-gold/50 bg-gold/10 px-4 py-3 text-sm text-gold">
          {formNotice}
        </p>
      )}

      {/* TAB 1: KHO ĐĨA CỦA NGƯỜI BÁN */}
      {tab === 'listings' && (
        <div className="mt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(['all', 'approved', 'pending', 'rejected', 'paused'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilter(st)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    filter === st
                      ? 'border-gold bg-gold font-medium text-ink'
                      : 'border-amber/40 text-cream/80 hover:border-gold hover:text-gold'
                  }`}
                >
                  {st === 'all' ? l('Tất cả', 'All') : locale === 'en' ? STATUS_META[st].en : STATUS_META[st].vi}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setTab('create')}
              className="rounded-sm bg-gold px-4 py-2 text-xs font-semibold text-ink hover:bg-cream"
            >
              {l('+ Đăng bán đĩa than', '+ List a vinyl record')}
            </button>
          </div>

          {!hydrated ? (
            <p className="text-sm text-cream/75">{l('Đang tải danh sách đĩa…', 'Loading listings…')}</p>
          ) : filteredListings.length === 0 ? (
            <div className="rounded-md border border-amber/35 bg-umber/40 px-6 py-12 text-center">
              <p className="font-serif text-lg text-cream">{l('Chưa có đĩa nào trong mục này', 'No listings in this category')}</p>
              <p className="mt-1 text-xs text-cream/70">
                {l('Hãy đăng bán tấm đĩa đầu tiên để gửi Admin kiểm duyệt lên kệ.', 'Create your first listing to submit it for Admin approval.')}
              </p>
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {filteredListings.map((item) => {
                const stMeta = STATUS_META[item.status];
                return (
                  <li key={item.id} className="flex flex-col gap-4 rounded-md border border-amber/35 bg-umber/55 p-5 sm:flex-row">
                    <div className="relative size-24 shrink-0 overflow-hidden rounded-sm border border-amber/40 bg-ink">
                      <Image src={item.coverSrc} alt={item.title} fill sizes="96px" className="object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] ${stMeta.cls}`}>
                          {locale === 'en' ? stMeta.en : stMeta.vi}
                        </span>
                        <span className="text-xs text-cream/65">{item.sellerName}</span>
                      </div>
                      <h2 className="mt-1.5 font-serif text-lg text-cream">{item.title}</h2>
                      <p className="text-xs text-cream/75">
                        {item.artistName} · {item.format} · {item.rpm} RPM · {item.year}
                      </p>
                      <p className="mt-1 text-xs text-cream/70">{item.condition}</p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-serif text-lg text-gold">{formatVnd(item.priceVnd)}</span>
                        <div className="inline-flex items-center gap-1.5 text-xs">
                          <span className="text-cream/65">{l('Kho:', 'Stock:')}</span>
                          <button
                            type="button"
                            aria-label={`Giảm kho ${item.title}`}
                            onClick={() => updateListing(item.id, { stock: Math.max(0, item.stock - 1) })}
                            className="size-6 rounded-sm border border-amber/45 text-cream hover:border-gold hover:text-gold"
                          >
                            −
                          </button>
                          <span className="min-w-6 text-center font-mono text-cream">{item.stock}</span>
                          <button
                            type="button"
                            aria-label={`Tăng kho ${item.title}`}
                            onClick={() => updateListing(item.id, { stock: item.stock + 1 })}
                            className="size-6 rounded-sm border border-amber/45 text-cream hover:border-gold hover:text-gold"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {item.adminNote && (
                        <p className="mt-2.5 rounded-sm border border-amber/30 bg-ink/60 px-3 py-1.5 text-xs text-gold/90">
                          {l('Phản hồi kiểm duyệt:', 'Moderator note:')} {item.adminNote}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-2">
                        {(item.status === 'approved' || item.status === 'paused') && (
                          <button
                            type="button"
                            onClick={() => togglePause(item.id)}
                            className="rounded-sm border border-gold/55 px-3 py-1 text-xs text-gold hover:bg-gold hover:text-ink"
                          >
                            {item.status === 'approved' ? l('Tạm ẩn', 'Pause') : l('Mở bán lại', 'Resume')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteListing(item.id)}
                          className="rounded-sm border border-[#ff9a8a]/40 px-3 py-1 text-xs text-[#ff9a8a] hover:bg-velvet hover:text-cream"
                        >
                          {l('Rút tin', 'Remove')}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* TAB 2: FORM ĐĂNG BÁN ĐĨA MỚI */}
      {tab === 'create' && (
        <form onSubmit={onCreateSubmit} noValidate className="mt-6 max-w-3xl space-y-5 rounded-md border border-amber/40 bg-umber/55 p-6">
          <div>
            <h2 className="font-serif text-xl text-gold">{l('Đăng bán / Ký gửi đĩa than', 'List a Vinyl Record for Sale')}</h2>
            <p className="mt-1 text-xs text-cream/75">
              {l(
                'Mọi đĩa đăng bán sẽ qua kiểm duyệt của quản trị viên Mặt B trước khi hiển thị cho khách đặt mua.',
                'Every listing is reviewed by Mặt B moderators before going live for buyers.',
              )}
            </p>
          </div>

          {formError && (
            <p role="alert" className="rounded-sm border border-[#ff9a8a]/60 bg-velvet/50 px-4 py-2.5 text-sm text-[#ffcfc6]">
              {formError}
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${uid}-title`} className="block text-sm text-cream/85">
                {l('Tên album / đĩa', 'Album title')} *
              </label>
              <input
                id={`${uid}-title`}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={l('Ví dụ: Trịnh Công Sơn — Đêm Thấy Ta Là Thác Đổ', 'e.g. Rumours (1977 Pressing)')}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor={`${uid}-artist`} className="block text-sm text-cream/85">
                {l('Nghệ sĩ', 'Artist')} *
              </label>
              <input
                id={`${uid}-artist`}
                type="text"
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                placeholder={l('Ví dụ: Khánh Ly', 'e.g. Fleetwood Mac')}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor={`${uid}-genre`} className="block text-sm text-cream/85">
                {l('Thể loại', 'Genre')}
              </label>
              <select id={`${uid}-genre`} value={genre} onChange={(e) => setGenre(e.target.value as GenreSlug)} className={inputCls}>
                {GENRES.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {localizeGenre(g.slug, g.name, g.tagline, locale).name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${uid}-condition`} className="block text-sm text-cream/85">
                {l('Tình trạng đĩa & bìa', 'Record & sleeve condition')}
              </label>
              <select id={`${uid}-condition`} value={condition} onChange={(e) => setCondition(e.target.value)} className={inputCls}>
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${uid}-price`} className="block text-sm text-cream/85">
                {l('Giá bán (VNĐ)', 'Price (VND)')} *
              </label>
              <input
                id={`${uid}-price`}
                type="number"
                min={50000}
                step={10000}
                value={priceVnd}
                onChange={(e) => setPriceVnd(e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor={`${uid}-stock`} className="block text-sm text-cream/85">
                  {l('Số lượng', 'Qty')}
                </label>
                <input
                  id={`${uid}-stock`}
                  type="number"
                  min={1}
                  max={50}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor={`${uid}-format`} className="block text-sm text-cream/85">
                  {l('Cỡ đĩa', 'Format')}
                </label>
                <select id={`${uid}-format`} value={format} onChange={(e) => setFormat(e.target.value as Format)} className={inputCls}>
                  <option value="LP12">LP 12″</option>
                  <option value="SINGLE7">7″</option>
                </select>
              </div>
              <div>
                <label htmlFor={`${uid}-rpm`} className="block text-sm text-cream/85">
                  RPM
                </label>
                <select id={`${uid}-rpm`} value={rpm} onChange={(e) => setRpm(Number(e.target.value) as 33 | 45)} className={inputCls}>
                  <option value={33}>33</option>
                  <option value={45}>45</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor={`${uid}-year`} className="block text-sm text-cream/85">
                {l('Năm phát hành / ép đĩa', 'Pressing year')}
              </label>
              <input
                id={`${uid}-year`}
                type="number"
                min={1950}
                max={2030}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor={`${uid}-shop`} className="block text-sm text-cream/85">
                {l('Tên gian hàng / người bán', 'Seller / shop name')}
              </label>
              <input
                id={`${uid}-shop`}
                type="text"
                value={shopNameOverride}
                onChange={(e) => setShopNameOverride(e.target.value)}
                placeholder={profile.shopName || user?.name || l('Ví dụ: Tủ Đĩa Phố Cổ', 'e.g. Hanoi Crate Diggers')}
                className={inputCls}
              />
            </div>
          </div>

          <fieldset>
            <legend className="text-sm text-cream/85">{l('Ảnh bìa minh họa', 'Cover artwork')}</legend>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SELLER_COVER_PRESETS.map((p) => {
                const picked = coverSrc === p.src;
                return (
                  <button
                    key={p.src}
                    type="button"
                    onClick={() => setCoverSrc(p.src)}
                    aria-pressed={picked}
                    className={`rounded-sm border p-2 text-left transition-colors ${
                      picked ? 'border-gold bg-gold/10' : 'border-amber/35 bg-ink hover:border-gold/60'
                    }`}
                  >
                    <div className="relative aspect-square w-full overflow-hidden rounded-sm">
                      <Image src={p.src} alt={p.label} fill sizes="120px" className="object-cover" />
                    </div>
                    <p className="mt-1.5 truncate text-[11px] text-cream/80">{p.label}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor={`${uid}-desc`} className="block text-sm text-cream/85">
              {l('Mô tả chi tiết tình trạng mặt A/B, phụ kiện đi kèm', 'Condition details (Side A/B, inserts, OBI...)')} *
            </label>
            <textarea
              id={`${uid}-desc`}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={l(
                'Ghi rõ bản ép nước nào, có trầy xước hay nổ nhẹ không, kèm túi lót chống tĩnh điện hoặc OBI...',
                'Mention pressing origin, playback clarity, sleeve corners, inner sleeves or OBI strip...',
              )}
              className={inputCls}
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className="rounded-sm bg-gold px-6 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-cream"
            >
              {l('Gửi kiểm duyệt & Đăng bán', 'Submit for Approval')}
            </button>
            <button
              type="button"
              onClick={() => setTab('listings')}
              className="rounded-sm border border-amber/45 px-5 py-2.5 text-sm text-cream hover:border-gold hover:text-gold"
            >
              {l('Hủy', 'Cancel')}
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: ĐƠN BÁN HÀNG */}
      {tab === 'orders' && (
        <div className="mt-6 space-y-4">
          {sellerOrders.length === 0 ? (
            <div className="rounded-md border border-amber/35 bg-umber/40 px-6 py-12 text-center">
              <p className="font-serif text-lg text-cream">{l('Chưa có đơn hàng nào cho đĩa ký gửi', 'No consignment orders yet')}</p>
              <p className="mt-1 text-xs text-cream/70">
                {l(
                  'Khi khách thêm đĩa ký gửi vào giỏ và hoàn tất thanh toán ở /thanh-toan, đơn sẽ tự hiển thị tại đây.',
                  'When buyers check out an approved consignment record, the order will appear here automatically.',
                )}
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {sellerOrders.map((o) => {
                const stMeta = getOrderStatusMeta(o.status, locale);
                const myLines = o.lines.filter((line) => sellerSlugs.has(line.slug));
                const myTotal = myLines.reduce((s, line) => s + line.price * line.qty, 0);
                return (
                  <li key={o.code} className="rounded-md border border-amber/35 bg-umber/55 p-5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber/25 pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-base text-gold">{o.code}</span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs ${stMeta.badgeClass}`}>
                          {stMeta.label}
                        </span>
                      </div>
                      <span className="font-serif text-lg text-gold">{formatVnd(myTotal)}</span>
                    </div>
                    <p className="mt-3 text-xs text-cream/85">
                      {l('Người nhận:', 'Recipient:')} <strong>{o.customer.fullName}</strong> · {o.customer.phone}
                    </p>
                    <p className="mt-1 text-xs text-cream/70">
                      {l('Địa chỉ giao:', 'Shipping address:')} {o.customer.address}, {o.customer.district}, {o.customer.province}
                    </p>
                    <ul className="mt-3 space-y-1 text-xs text-cream/85">
                      {myLines.map((line) => {
                        const rec = safeListings.find((x) => x.slug === line.slug);
                        return (
                          <li key={line.slug} className="flex justify-between">
                            <span>
                              {rec?.title ?? line.slug} × {line.qty}
                            </span>
                            <span className="font-mono">{formatVnd(line.price * line.qty)}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* TAB 4: HỒ SƠ GIAN HÀNG */}
      {tab === 'profile' && (
        <form onSubmit={onProfileSubmit} noValidate className="mt-6 max-w-xl space-y-4 rounded-md border border-amber/40 bg-umber/55 p-6">
          <h2 className="font-serif text-xl text-gold">{l('Thông tin gian hàng người bán', 'Seller Shop Profile')}</h2>
          {profNotice && (
            <p role="status" className="rounded-sm border border-emerald-400/50 bg-emerald-950/40 px-4 py-2 text-sm text-emerald-200">
              {profNotice}
            </p>
          )}
          {profError && (
            <p role="alert" className="rounded-sm border border-[#ff9a8a]/60 bg-velvet/50 px-4 py-2 text-sm text-[#ffcfc6]">
              {profError}
            </p>
          )}
          <div>
            <label htmlFor={`${uid}-pname`} className="block text-sm text-cream/85">
              {l('Tên gian hàng / Người bán', 'Shop / Seller name')} *
            </label>
            <input
              id={`${uid}-pname`}
              type="text"
              value={activeProfile.shopName}
              onChange={(e) => setProfDraft({ ...activeProfile, shopName: e.target.value })}
              placeholder={l('Ví dụ: Tủ Đĩa Phố Cổ', 'e.g. Old Quarter Vinyl')}
              className={inputCls}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${uid}-pphone`} className="block text-sm text-cream/85">
                {l('Số điện thoại liên hệ', 'Contact phone')}
              </label>
              <input
                id={`${uid}-pphone`}
                type="tel"
                value={activeProfile.phone}
                onChange={(e) => setProfDraft({ ...activeProfile, phone: e.target.value })}
                placeholder="0912345678"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor={`${uid}-pcity`} className="block text-sm text-cream/85">
                {l('Tỉnh / Thành phố', 'City / Province')}
              </label>
              <select
                id={`${uid}-pcity`}
                value={activeProfile.city}
                onChange={(e) => setProfDraft({ ...activeProfile, city: e.target.value })}
                className={inputCls}
              >
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor={`${uid}-pbio`} className="block text-sm text-cream/85">
              {l('Giới thiệu ngắn về bộ sưu tập của bạn', 'Short seller bio')}
            </label>
            <textarea
              id={`${uid}-pbio`}
              rows={3}
              value={activeProfile.bio}
              onChange={(e) => setProfDraft({ ...activeProfile, bio: e.target.value })}
              className={inputCls}
            />
          </div>
          <button type="submit" className="rounded-sm bg-gold px-5 py-2.5 text-sm font-semibold text-ink hover:bg-cream">
            {l('Lưu hồ sơ gian hàng', 'Save shop profile')}
          </button>
        </form>
      )}
    </div>
  );
}
