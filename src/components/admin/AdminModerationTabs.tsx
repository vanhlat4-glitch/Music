'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { getAlbum, getCatalog } from '@/lib/catalog';
import { formatVnd } from '@/lib/format';
import { getOrderStatusMeta } from '@/lib/order-status';
import { useActiveLocale, useL } from '@/hooks/useLocale';
import type { OrderStatus } from '@/lib/types';
import { useOrders } from '@/store/orders';
import { useAuth } from '@/store/auth';
import { useSeller, type ListingStatus } from '@/store/seller';
import {
  useModeration,
  type ContactStatus,
  type ReviewStatus,
} from '@/store/moderation';

const fmtDateTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('vi-VN', { hour12: false });
};

/* ---------- 1. Kiểm duyệt đơn hàng ---------- */
export function OrdersModerationPanel() {
  const locale = useActiveLocale();
  const l = useL();
  const orders = useOrders((s) => s.orders);
  const sellerListings = useSeller((s) => s.listings);
  const titleOf = (slug: string) =>
    getAlbum(slug)?.title ?? sellerListings.find((x) => x.slug === slug)?.title ?? slug;
  const setStatus = useOrders((s) => s.setStatus);
  const setNote = useOrders((s) => s.setNote);
  const logAction = useModeration((s) => s.logAction);

  const [filter, setFilter] = useState<'all' | OrderStatus>('all');
  const [query, setQuery] = useState('');
  const [editingNote, setEditingNote] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      const st = o.status ?? 'processing';
      if (filter !== 'all' && st !== filter) return false;
      if (!q) return true;
      return (
        o.code.toLowerCase().includes(q) ||
        o.customer.fullName.toLowerCase().includes(q) ||
        o.customer.phone.toLowerCase().includes(q)
      );
    });
  }, [orders, filter, query]);

  function changeStatus(code: string, next: OrderStatus) {
    setStatus(code, next);
    logAction(`Đơn ${code}`, `Chuyển trạng thái sang "${getOrderStatusMeta(next).label}"`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {(['all', 'processing', 'confirmed', 'shipping', 'completed', 'cancelled'] as const).map((st) => (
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
              {st === 'all' ? `${l('Tất cả', 'All')} (${orders.length})` : getOrderStatusMeta(st, locale).label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={l('Tìm mã đơn, tên khách, SĐT…', 'Search order code, customer, phone…')}
          aria-label={l('Tìm đơn hàng', 'Search orders')}
          className="w-full rounded-sm border border-amber/50 bg-ink px-3.5 py-2 text-sm text-cream placeholder:text-cream/45 sm:w-64"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-md border border-amber/35 bg-umber/40 px-6 py-12 text-center">
          <p className="font-serif text-lg text-cream">{l('Chưa có đơn hàng phù hợp', 'No matching orders')}</p>
          <p className="mt-1 text-xs text-cream/70">
            {l(
              'Các đơn đặt từ trang thanh toán trên trình duyệt này sẽ hiện ngay tại đây để kiểm duyệt.',
              'Orders placed via checkout in this browser will appear here for moderation.',
            )}
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {filtered.map((o) => {
            const st = o.status ?? 'processing';
            const meta = getOrderStatusMeta(st, locale);
            const noteVal = editingNote[o.code] ?? o.adminNote ?? '';
            return (
              <li key={o.code} className="rounded-md border border-amber/35 bg-umber/55 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-amber/25 pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-base font-semibold text-gold">{o.code}</span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span className="text-xs text-cream/65">
                        {o.payment === 'qr' ? 'Chuyển khoản QR' : 'COD'} ·{' '}
                        {o.shipping === 'express' ? 'Giao nhanh' : 'Tiêu chuẩn'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-cream/70">Đặt lúc: {fmtDateTime(o.createdAt)}</p>
                  </div>
                  <p className="font-serif text-xl text-gold">{formatVnd(o.totals.total)}</p>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="text-sm text-cream/85">
                    <p className="font-medium text-cream">{o.customer.fullName}</p>
                    <p className="text-xs text-cream/75">
                      {o.customer.phone}
                      {o.customer.email ? ` · ${o.customer.email}` : ''}
                    </p>
                    <p className="mt-1 text-xs text-cream/75">
                      {o.customer.address}, {o.customer.district}, {o.customer.province}
                    </p>
                    {o.customer.note && (
                      <p className="mt-1.5 rounded-sm bg-ink/50 px-2.5 py-1.5 text-xs text-gold/90">
                        Ghi chú khách: {o.customer.note}
                      </p>
                    )}
                  </div>

                  <ul className="space-y-1 text-xs text-cream/85">
                    {o.lines.map((line) => (
                      <li key={line.slug} className="flex justify-between gap-2">
                        <span>
                          {titleOf(line.slug)} <span className="text-cream/60">× {line.qty}</span>
                        </span>
                        <span className="font-mono">{formatVnd(line.price * line.qty)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex flex-col gap-3 border-t border-amber/20 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-2">
                    {st === 'processing' && (
                      <button
                        type="button"
                        onClick={() => changeStatus(o.code, 'confirmed')}
                        className="rounded-sm bg-gold px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-cream"
                      >
                        Duyệt xác nhận
                      </button>
                    )}
                    {st === 'confirmed' && (
                      <button
                        type="button"
                        onClick={() => changeStatus(o.code, 'shipping')}
                        className="rounded-sm bg-gold px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-cream"
                      >
                        Chuyển giao hàng
                      </button>
                    )}
                    {st === 'shipping' && (
                      <button
                        type="button"
                        onClick={() => changeStatus(o.code, 'completed')}
                        className="rounded-sm bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-emerald-300"
                      >
                        Xác nhận hoàn tất
                      </button>
                    )}
                    {st !== 'cancelled' && st !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => changeStatus(o.code, 'cancelled')}
                        className="rounded-sm border border-[#ff9a8a]/50 px-3 py-1.5 text-xs text-[#ff9a8a] hover:bg-velvet hover:text-cream"
                      >
                        Hủy đơn
                      </button>
                    )}
                    {st === 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => changeStatus(o.code, 'processing')}
                        className="rounded-sm border border-gold/50 px-3 py-1.5 text-xs text-gold hover:bg-gold hover:text-ink"
                      >
                        Mở lại đơn
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) => setEditingNote((prev) => ({ ...prev, [o.code]: e.target.value }))}
                      placeholder="Ghi chú nội bộ quản trị…"
                      aria-label={`Ghi chú nội bộ cho đơn ${o.code}`}
                      className="w-full rounded-sm border border-amber/40 bg-ink px-2.5 py-1.5 text-xs text-cream placeholder:text-cream/40 sm:w-56"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setNote(o.code, noteVal.trim());
                        logAction(`Đơn ${o.code}`, 'Cập nhật ghi chú nội bộ');
                      }}
                      className="shrink-0 rounded-sm border border-amber/50 px-3 py-1.5 text-xs text-cream hover:border-gold hover:text-gold"
                    >
                      Lưu
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------- 2. Kiểm duyệt đánh giá & bình luận ---------- */
const REVIEW_BADGE: Record<ReviewStatus, { vi: string; en: string; cls: string }> = {
  pending: { vi: 'Chờ duyệt', en: 'Pending', cls: 'border-gold/60 bg-gold/10 text-gold' },
  flagged: { vi: 'Nghi ngờ spam', en: 'Flagged spam', cls: 'border-rose-400/70 bg-velvet/70 text-rose-200' },
  approved: { vi: 'Đã duyệt', en: 'Approved', cls: 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200' },
  rejected: { vi: 'Đã từ chối', en: 'Rejected', cls: 'border-amber/40 bg-ink text-cream/65' },
};

export function ReviewsModerationPanel() {
  const locale = useActiveLocale();
  const l = useL();
  const reviews = useModeration((s) => s.reviews);
  const moderateReview = useModeration((s) => s.moderateReview);
  const deleteReview = useModeration((s) => s.deleteReview);
  const [filter, setFilter] = useState<'all' | ReviewStatus>('all');

  const filtered = filter === 'all' ? reviews : reviews.filter((r) => r.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {(['all', 'pending', 'flagged', 'approved', 'rejected'] as const).map((st) => {
          const count = st === 'all' ? reviews.length : reviews.filter((r) => r.status === st).length;
          return (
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
              {st === 'all' ? l('Tất cả', 'All') : locale === 'en' ? REVIEW_BADGE[st].en : REVIEW_BADGE[st].vi} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-md border border-amber/35 bg-umber/40 px-6 py-10 text-center text-sm text-cream/75">
          {l('Không có đánh giá nào trong mục này.', 'No reviews in this category.')}
        </p>
      ) : (
        <ul className="space-y-3.5">
          {filtered.map((r) => {
            const badge = REVIEW_BADGE[r.status];
            return (
              <li key={r.id} className="rounded-md border border-amber/35 bg-umber/55 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs ${badge.cls}`}>
                        {locale === 'en' ? badge.en : badge.vi}
                      </span>
                      <Link href={`/dia/${r.albumSlug}`} className="font-serif text-base text-gold hover:underline">
                        {r.albumTitle}
                      </Link>
                      <span className="text-xs text-cream/70">· {l('bởi', 'by')} {r.authorName}</span>
                    </div>
                    <p className="mt-1 text-xs text-gold">
                      {'★'.repeat(r.rating)}
                      <span className="text-cream/30">{'★'.repeat(5 - r.rating)}</span>
                      <span className="ml-2 text-cream/55">{fmtDateTime(r.createdAt)}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {r.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => moderateReview(r.id, 'approved')}
                        className="rounded-sm bg-gold px-3 py-1.5 text-xs font-semibold text-ink hover:bg-cream"
                      >
                        {l('Duyệt hiển thị', 'Approve')}
                      </button>
                    )}
                    {r.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => moderateReview(r.id, 'rejected')}
                        className="rounded-sm border border-amber/50 px-3 py-1.5 text-xs text-cream hover:border-gold hover:text-gold"
                      >
                        {l('Từ chối', 'Reject')}
                      </button>
                    )}
                    {r.status !== 'flagged' && (
                      <button
                        type="button"
                        onClick={() => moderateReview(r.id, 'flagged')}
                        className="rounded-sm border border-orange-400/50 px-3 py-1.5 text-xs text-orange-200 hover:bg-orange-950/60"
                      >
                        {l('Gắn cờ', 'Flag')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteReview(r.id)}
                      className="rounded-sm border border-[#ff9a8a]/40 px-3 py-1.5 text-xs text-[#ff9a8a] hover:bg-velvet hover:text-cream"
                    >
                      {l('Xóa', 'Delete')}
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-cream/90">{r.content}</p>

                {r.autoFlags.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#ff9a8a]">Bộ lọc tự động cảnh báo:</span>
                    {r.autoFlags.map((flag) => (
                      <span key={flag} className="rounded-sm border border-rose-400/50 bg-velvet/60 px-2 py-0.5 text-[11px] text-rose-200">
                        {flag}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------- 3. Liên hệ, Bản tin & Tài khoản khách ---------- */
const CONTACT_BADGE: Record<ContactStatus, { label: string; cls: string }> = {
  new: { label: 'Mới nhận', cls: 'border-gold/60 bg-gold/10 text-gold' },
  read: { label: 'Đã xem', cls: 'border-sky-400/50 text-sky-200' },
  replied: { label: 'Đã phản hồi', cls: 'border-emerald-400/50 text-emerald-200' },
  spam: { label: 'Spam', cls: 'border-rose-400/60 bg-velvet/70 text-rose-200' },
};

export function InboxModerationPanel() {
  const l = useL();
  const contacts = useModeration((s) => s.contacts);
  const updateContactStatus = useModeration((s) => s.updateContactStatus);
  const deleteContactMessage = useModeration((s) => s.deleteContactMessage);
  const subscribers = useModeration((s) => s.subscribers);
  const toggleSubscriber = useModeration((s) => s.toggleSubscriber);
  const removeSubscriber = useModeration((s) => s.removeSubscriber);
  const users = useAuth((s) => s.users);

  const [subTab, setSubTab] = useState<'messages' | 'newsletter' | 'users'>('messages');
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-amber/30 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('messages')}
          className={`rounded-sm px-3.5 py-1.5 text-xs font-medium ${
            subTab === 'messages' ? 'bg-gold text-ink' : 'border border-amber/40 text-cream/85 hover:text-gold'
          }`}
        >
          {l('Tin nhắn liên hệ', 'Contact messages')} ({contacts.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('newsletter')}
          className={`rounded-sm px-3.5 py-1.5 text-xs font-medium ${
            subTab === 'newsletter' ? 'bg-gold text-ink' : 'border border-amber/40 text-cream/85 hover:text-gold'
          }`}
        >
          {l('Đăng ký nhận tin', 'Newsletter')} ({subscribers.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('users')}
          className={`rounded-sm px-3.5 py-1.5 text-xs font-medium ${
            subTab === 'users' ? 'bg-gold text-ink' : 'border border-amber/40 text-cream/85 hover:text-gold'
          }`}
        >
          {l('Tài khoản khách', 'Customer accounts')} ({users.length})
        </button>
      </div>

      {subTab === 'messages' && (
        <ul className="space-y-4">
          {contacts.length === 0 ? (
            <li className="text-sm text-cream/70">Chưa có tin nhắn liên hệ nào.</li>
          ) : (
            contacts.map((m) => {
              const badge = CONTACT_BADGE[m.status];
              const noteVal = notes[m.id] ?? m.adminNote ?? '';
              return (
                <li key={m.id} className="rounded-md border border-amber/35 bg-umber/55 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs ${badge.cls}`}>{badge.label}</span>
                        <span className="font-medium text-cream">{m.name}</span>
                        <span className="text-xs text-gold">{m.email}</span>
                      </div>
                      <p className="mt-1 text-xs text-cream/55">{fmtDateTime(m.createdAt)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {m.status !== 'replied' && (
                        <button
                          type="button"
                          onClick={() => updateContactStatus(m.id, 'replied', noteVal.trim())}
                          className="rounded-sm bg-gold px-3 py-1 text-xs font-semibold text-ink hover:bg-cream"
                        >
                          Đánh dấu đã phản hồi
                        </button>
                      )}
                      {m.status !== 'spam' && (
                        <button
                          type="button"
                          onClick={() => updateContactStatus(m.id, 'spam')}
                          className="rounded-sm border border-orange-400/50 px-3 py-1 text-xs text-orange-200"
                        >
                          Báo spam
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteContactMessage(m.id)}
                        className="rounded-sm border border-[#ff9a8a]/40 px-3 py-1 text-xs text-[#ff9a8a]"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-cream/90">{m.message}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <input
                      type="text"
                      value={noteVal}
                      onChange={(e) => setNotes((p) => ({ ...p, [m.id]: e.target.value }))}
                      placeholder="Ghi chú xử lý / nội dung phản hồi…"
                      aria-label={`Ghi chú xử lý cho ${m.name}`}
                      className="flex-1 rounded-sm border border-amber/40 bg-ink px-3 py-1.5 text-xs text-cream placeholder:text-cream/40"
                    />
                    <button
                      type="button"
                      onClick={() => updateContactStatus(m.id, m.status === 'new' ? 'read' : m.status, noteVal.trim())}
                      className="rounded-sm border border-amber/50 px-3 py-1.5 text-xs text-cream hover:border-gold hover:text-gold"
                    >
                      Lưu ghi chú
                    </button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}

      {subTab === 'newsletter' && (
        <ul className="divide-y divide-amber/20 rounded-md border border-amber/35 bg-umber/50 px-5">
          {subscribers.length === 0 ? (
            <li className="py-6 text-sm text-cream/70">Chưa có email đăng ký nhận tin.</li>
          ) : (
            subscribers.map((s) => (
              <li key={s.email} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                <div>
                  <p className="font-mono text-cream">{s.email}</p>
                  <p className="text-xs text-cream/60">Đăng ký: {fmtDateTime(s.subscribedAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs ${
                      s.status === 'active'
                        ? 'border-emerald-400/50 text-emerald-200'
                        : 'border-amber/40 text-cream/60'
                    }`}
                  >
                    {s.status === 'active' ? 'Đang nhận tin' : 'Tạm dừng'}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleSubscriber(s.email)}
                    className="rounded-sm border border-gold/50 px-2.5 py-1 text-xs text-gold hover:bg-gold hover:text-ink"
                  >
                    {s.status === 'active' ? 'Tạm dừng' : 'Kích hoạt'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSubscriber(s.email)}
                    className="rounded-sm border border-[#ff9a8a]/40 px-2.5 py-1 text-xs text-[#ff9a8a]"
                  >
                    Xóa
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      )}

      {subTab === 'users' && (
        <div className="rounded-md border border-amber/35 bg-umber/50 p-5">
          <p className="text-xs text-cream/70">
            Danh sách tài khoản khách đã đăng ký trên trình duyệt này (mật khẩu luôn bị ẩn khỏi giao diện quản trị).
          </p>
          {users.length === 0 ? (
            <p className="mt-4 text-sm text-cream/70">Chưa có tài khoản khách nào đăng ký.</p>
          ) : (
            <ul className="mt-4 divide-y divide-amber/20 text-sm">
              {users.map((u) => (
                <li key={u.email} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span className="font-medium text-cream">{u.name}</span>
                  <span className="font-mono text-xs text-gold">{u.email}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- 4. Quản lý Kho đĩa & Kiểm duyệt hiển thị ---------- */
const CATALOG_ALBUMS = getCatalog().albums;

export function CatalogModerationPanel() {
  const l = useL();
  const overrides = useModeration((s) => s.catalogOverrides);
  const setOverride = useModeration((s) => s.setAlbumOverride);
  const resetOverride = useModeration((s) => s.resetAlbumOverride);
  const [query, setQuery] = useState('');
  const [onlyOutOrHidden, setOnlyOutOrHidden] = useState(false);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG_ALBUMS.filter((a) => {
      const ov = overrides[a.slug];
      const stock = ov?.stock ?? a.stock;
      const hidden = Boolean(ov?.hidden);
      if (onlyOutOrHidden && stock > 2 && !hidden) return false;
      if (!q) return true;
      return a.title.toLowerCase().includes(q) || a.artistName.toLowerCase().includes(q) || a.catalogNo.toLowerCase().includes(q);
    });
  }, [query, onlyOutOrHidden, overrides]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={l('Tìm tên đĩa, nghệ sĩ, mã catalog…', 'Search title, artist, catalog no…')}
          aria-label={l('Tìm đĩa trong kho', 'Search catalog')}
          className="w-full rounded-sm border border-amber/50 bg-ink px-3.5 py-2 text-sm text-cream placeholder:text-cream/45 sm:w-80"
        />
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-cream/85">
          <input
            type="checkbox"
            checked={onlyOutOrHidden}
            onChange={(e) => setOnlyOutOrHidden(e.target.checked)}
            className="accent-gold"
          />
          {l('Chỉ hiện đĩa sắp hết hàng (≤ 2) hoặc đang ẩn', 'Only show low-stock (≤ 2) or hidden records')}
        </label>
      </div>

      <div className="overflow-x-auto rounded-md border border-amber/35 bg-umber/50">
        <table className="w-full min-w-[46rem] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-amber/30 text-cream/65">
              <th className="px-4 py-3 font-medium">{l('Đĩa & Nghệ sĩ', 'Record & Artist')}</th>
              <th className="px-3 py-3 font-medium">{l('Giá bán', 'Price')}</th>
              <th className="px-3 py-3 font-medium">{l('Tồn kho', 'Stock')}</th>
              <th className="px-3 py-3 font-medium">{l('Hiển thị', 'Visibility')}</th>
              <th className="px-4 py-3 font-medium text-right">{l('Thao tác', 'Actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-amber/20">
            {list.map((a) => {
              const ov = overrides[a.slug];
              const stock = ov?.stock ?? a.stock;
              const price = ov?.priceVnd ?? a.priceVnd;
              const hidden = Boolean(ov?.hidden);
              const featured = ov?.isFeatured ?? a.isFeatured;
              const modified = Boolean(ov);
              return (
                <tr key={a.slug} className={hidden ? 'bg-ink/40 opacity-75' : ''}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-cream">
                      {a.title} {featured && <span className="ml-1 text-gold">★</span>}
                    </p>
                    <p className="text-[11px] text-cream/65">
                      {a.artistName} · <span className="font-mono">{a.catalogNo}</span>
                    </p>
                  </td>
                  <td className="px-3 py-3 font-mono text-gold">{formatVnd(price)}</td>
                  <td className="px-3 py-3">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Giảm tồn kho ${a.title}`}
                        onClick={() => setOverride(a.slug, { stock: Math.max(0, stock - 1) })}
                        className="size-6 rounded-sm border border-amber/45 text-cream hover:border-gold hover:text-gold"
                      >
                        −
                      </button>
                      <span
                        className={`min-w-8 text-center font-mono ${
                          stock === 0 ? 'text-[#ff9a8a]' : stock <= 2 ? 'text-gold' : 'text-cream'
                        }`}
                      >
                        {stock}
                      </span>
                      <button
                        type="button"
                        aria-label={`Tăng tồn kho ${a.title}`}
                        onClick={() => setOverride(a.slug, { stock: stock + 1 })}
                        className="size-6 rounded-sm border border-amber/45 text-cream hover:border-gold hover:text-gold"
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] ${
                        hidden
                          ? 'border-rose-400/50 text-[#ff9a8a]'
                          : 'border-emerald-400/50 text-emerald-200'
                      }`}
                    >
                      {hidden ? 'Đang ẩn' : 'Đang bán'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setOverride(a.slug, { isFeatured: !featured })}
                        className="rounded-sm border border-amber/45 px-2.5 py-1 text-[11px] text-cream hover:border-gold hover:text-gold"
                      >
                        {featured ? 'Bỏ nổi bật' : 'Nổi bật'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOverride(a.slug, { hidden: !hidden })}
                        className="rounded-sm border border-gold/50 px-2.5 py-1 text-[11px] text-gold hover:bg-gold hover:text-ink"
                      >
                        {hidden ? 'Hiện lại' : 'Tạm ẩn'}
                      </button>
                      {modified && (
                        <button
                          type="button"
                          onClick={() => resetOverride(a.slug)}
                          className="rounded-sm border border-amber/30 px-2 py-1 text-[11px] text-cream/65 hover:text-cream"
                        >
                          Mặc định
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------- 5. Kiểm duyệt tin đăng Kênh người bán (Ký gửi) ---------- */
const LISTING_BADGE: Record<ListingStatus, { vi: string; en: string; cls: string }> = {
  pending: { vi: 'Chờ duyệt', en: 'Pending', cls: 'border-gold/60 bg-gold/10 text-gold' },
  approved: { vi: 'Đang mở bán', en: 'Approved', cls: 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200' },
  rejected: { vi: 'Đã từ chối', en: 'Rejected', cls: 'border-rose-400/60 bg-velvet/70 text-rose-200' },
  paused: { vi: 'Tạm ẩn', en: 'Paused', cls: 'border-amber/40 bg-ink text-cream/65' },
};

export function SellerModerationPanel() {
  const locale = useActiveLocale();
  const l = useL();
  const listings = useSeller((s) => s.listings);
  const moderateListing = useSeller((s) => s.moderateListing);
  const deleteListing = useSeller((s) => s.deleteListing);
  const logAction = useModeration((s) => s.logAction);
  const [filter, setFilter] = useState<'all' | ListingStatus>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});

  const filtered = filter === 'all' ? listings : listings.filter((x) => x.status === filter);

  function decide(id: string, title: string, next: ListingStatus) {
    const note = (notes[id] ?? '').trim();
    moderateListing(id, next, note || undefined);
    logAction(`Ký gửi: ${title}`, `Chuyển trạng thái sang "${next}"`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', 'pending', 'approved', 'rejected', 'paused'] as const).map((st) => {
            const count = st === 'all' ? listings.length : listings.filter((x) => x.status === st).length;
            return (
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
                {st === 'all' ? l('Tất cả', 'All') : locale === 'en' ? LISTING_BADGE[st].en : LISTING_BADGE[st].vi} ({count})
              </button>
            );
          })}
        </div>
        <Link href="/ban-dia" className="text-xs text-gold underline underline-offset-4 hover:text-cream">
          {l('Mở Kênh người bán →', 'Open Seller Portal →')}
        </Link>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-md border border-amber/35 bg-umber/40 px-6 py-10 text-center text-sm text-cream/75">
          {l('Chưa có tin ký gửi nào trong mục này.', 'No seller listings in this category.')}
        </p>
      ) : (
        <ul className="space-y-4">
          {filtered.map((item) => {
            const badge = LISTING_BADGE[item.status];
            const noteVal = notes[item.id] ?? item.adminNote ?? '';
            return (
              <li key={item.id} className="rounded-md border border-amber/35 bg-umber/55 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs ${badge.cls}`}>
                        {locale === 'en' ? badge.en : badge.vi}
                      </span>
                      <span className="font-serif text-base text-gold">{item.title}</span>
                      <span className="text-xs text-cream/70">· {item.artistName}</span>
                    </div>
                    <p className="mt-1 text-xs text-cream/75">
                      {l('Người bán:', 'Seller:')} <strong>{item.sellerName}</strong> ({item.sellerCity}) · {formatVnd(item.priceVnd)} ·{' '}
                      {l('Kho:', 'Stock:')} {item.stock} · {item.condition}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {item.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => decide(item.id, item.title, 'approved')}
                        className="rounded-sm bg-gold px-3 py-1.5 text-xs font-semibold text-ink hover:bg-cream"
                      >
                        {l('Duyệt lên kệ', 'Approve live')}
                      </button>
                    )}
                    {item.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => decide(item.id, item.title, 'rejected')}
                        className="rounded-sm border border-orange-400/50 px-3 py-1.5 text-xs text-orange-200 hover:bg-orange-950/60"
                      >
                        {l('Từ chối', 'Reject')}
                      </button>
                    )}
                    {item.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => decide(item.id, item.title, 'paused')}
                        className="rounded-sm border border-amber/50 px-3 py-1.5 text-xs text-cream hover:border-gold hover:text-gold"
                      >
                        {l('Tạm gỡ', 'Pause')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        deleteListing(item.id);
                        logAction(`Ký gửi: ${item.title}`, 'Xóa tin đăng bán');
                      }}
                      className="rounded-sm border border-[#ff9a8a]/40 px-3 py-1.5 text-xs text-[#ff9a8a] hover:bg-velvet hover:text-cream"
                    >
                      {l('Xóa', 'Delete')}
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-cream/85">{item.description}</p>

                {item.autoFlags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#ff9a8a]">{l('Cảnh báo tự động:', 'Auto-flags:')}</span>
                    {item.autoFlags.map((flag) => (
                      <span key={flag} className="rounded-sm border border-rose-400/50 bg-velvet/60 px-2 py-0.5 text-[11px] text-rose-200">
                        {flag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) => setNotes((p) => ({ ...p, [item.id]: e.target.value }))}
                    placeholder={l('Lý do từ chối hoặc ghi chú kiểm định gửi người bán…', 'Rejection reason or verification note for seller…')}
                    aria-label={`Ghi chú kiểm duyệt cho ${item.title}`}
                    className="flex-1 rounded-sm border border-amber/40 bg-ink px-3 py-1.5 text-xs text-cream placeholder:text-cream/40"
                  />
                  <button
                    type="button"
                    onClick={() => decide(item.id, item.title, item.status)}
                    className="rounded-sm border border-amber/50 px-3 py-1.5 text-xs text-cream hover:border-gold hover:text-gold"
                  >
                    {l('Lưu ghi chú', 'Save note')}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
