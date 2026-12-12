'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ADMIN_IDLE_TIMEOUT_MS, type SecuritySnapshot } from '@/lib/admin-security';
import { formatVnd } from '@/lib/format';
import { useHydrated } from '@/hooks/useHydrated';
import { useL } from '@/hooks/useLocale';
import LocaleToggle from '@/components/layout/LocaleToggle';
import { useOrders } from '@/store/orders';
import { useModeration } from '@/store/moderation';
import { useSeller } from '@/store/seller';
import AdminSecurityPanel from './AdminSecurityPanel';
import {
  CatalogModerationPanel,
  InboxModerationPanel,
  OrdersModerationPanel,
  ReviewsModerationPanel,
  SellerModerationPanel,
} from './AdminModerationTabs';

type TabKey = 'overview' | 'orders' | 'seller' | 'reviews' | 'inbox' | 'catalog' | 'security';

export interface AdminSessionView {
  email: string;
  issuedAt: string;
  expiresAt: string;
}

export default function AdminDashboard({
  initialSession,
  initialSecurity,
  initialIp,
}: {
  initialSession: AdminSessionView;
  initialSecurity: SecuritySnapshot;
  initialIp: string;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const l = useL();
  const orders = useOrders((s) => s.orders);
  const reviews = useModeration((s) => s.reviews);
  const contacts = useModeration((s) => s.contacts);
  const actionLogs = useModeration((s) => s.actionLogs);
  const sellerListings = useSeller((s) => s.listings);

  const [tab, setTab] = useState<TabKey>('overview');
  const [security, setSecurity] = useState<SecuritySnapshot>(initialSecurity);
  const [currentIp, setCurrentIp] = useState(initialIp);
  const [loggingOut, setLoggingOut] = useState(false);

  const lastActivityRef = useRef(0);

  const refreshSecurity = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/security', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        router.replace('/admin/login?reason=expired');
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        currentIp?: string;
        snapshot?: SecuritySnapshot;
      };
      if (data.ok && data.snapshot) {
        setSecurity(data.snapshot);
        if (data.currentIp) setCurrentIp(data.currentIp);
      }
    } catch {
      /* giữ snapshot hiện tại */
    }
  }, [router]);

  const logout = useCallback(
    async (reason?: string) => {
      if (loggingOut) return;
      setLoggingOut(true);
      try {
        await fetch('/api/admin/logout', { method: 'POST' });
      } finally {
        router.replace(reason ? `/admin/login?reason=${reason}` : '/admin/login');
        router.refresh();
      }
    },
    [loggingOut, router],
  );

  const panicLock = useCallback(async () => {
    await fetch('/api/admin/security', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'revoke_all_sessions' }),
    });
    router.replace('/admin/login?reason=expired');
    router.refresh();
  }, [router]);

  // Tự động khóa phiên nếu không thao tác sau 30 phút.
  useEffect(() => {
    lastActivityRef.current = Date.now();
    const touch = () => {
      lastActivityRef.current = Date.now();
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll'] as const;
    events.forEach((ev) => window.addEventListener(ev, touch, { passive: true }));
    const timer = setInterval(() => {
      if (Date.now() - lastActivityRef.current >= ADMIN_IDLE_TIMEOUT_MS) {
        void logout('idle');
      }
    }, 30_000);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touch));
      clearInterval(timer);
    };
  }, [logout]);

  const metrics = useMemo(() => {
    const safeOrders = hydrated ? orders : [];
    const safeReviews = hydrated ? reviews : [];
    const safeContacts = hydrated ? contacts : [];
    const safeSeller = hydrated ? sellerListings : [];
    const revenue = safeOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.totals.total, 0);
    const pendingOrders = safeOrders.filter((o) => (o.status ?? 'processing') === 'processing').length;
    const pendingSeller = safeSeller.filter((x) => x.status === 'pending').length;
    const pendingReviews = safeReviews.filter((r) => r.status === 'pending' || r.status === 'flagged').length;
    const unreadContacts = safeContacts.filter((c) => c.status === 'new').length;
    return { revenue, pendingOrders, pendingSeller, pendingReviews, unreadContacts };
  }, [hydrated, orders, reviews, contacts, sellerListings]);

  const tabs: { key: TabKey; label: string; badge?: number; alert?: boolean }[] = [
    { key: 'overview', label: l('Tổng quan', 'Overview') },
    { key: 'orders', label: l('Đơn hàng', 'Orders'), badge: metrics.pendingOrders },
    { key: 'seller', label: l('Kênh người bán (Ký gửi)', 'Seller Listings'), badge: metrics.pendingSeller },
    { key: 'reviews', label: l('Kiểm duyệt đánh giá', 'Review Moderation'), badge: metrics.pendingReviews },
    { key: 'inbox', label: l('Liên hệ & Bản tin', 'Inbox & Newsletter'), badge: metrics.unreadContacts },
    { key: 'catalog', label: l('Kho đĩa & Hiển thị', 'Catalog & Stock') },
    {
      key: 'security',
      label: l('An ninh & Chống xâm nhập', 'Security & IDS'),
      badge: security.stats.blockedAttempts,
      alert: security.stats.blockedAttempts > 0 || security.usingDefaultCredentials,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl px-6 pb-20 pt-8 md:px-12">
      {/* Thanh tiêu đề quản trị */}
      <div className="flex flex-col gap-4 rounded-md border border-amber/45 bg-umber/70 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full border border-emerald-400/50 bg-emerald-950/50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
              {l('Phiên bảo vệ HMAC', 'HMAC Protected Session')}
            </span>
            <span className="font-mono text-xs text-cream/75">{initialSession.email}</span>
            <span className="text-xs text-cream/55">· IP: {currentIp}</span>
          </div>
          <h1 className="mt-2 font-serif text-2xl tracking-[0.06em] text-gold md:text-3xl">
            {l('Trung tâm Kiểm duyệt & Bảo mật Mặt B', 'Mặt B Moderation & Security Console')}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <LocaleToggle />
          <Link
            href="/cua-hang"
            className="rounded-sm border border-amber/50 px-3.5 py-2 text-xs text-cream transition-colors hover:border-gold hover:text-gold"
          >
            {l('Xem cửa hàng', 'View storefront')}
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            disabled={loggingOut}
            className="rounded-sm border border-gold/70 px-4 py-2 text-xs font-medium text-gold transition-colors hover:bg-gold hover:text-ink disabled:opacity-50"
          >
            {loggingOut ? l('Đang khóa phiên…', 'Locking session…') : l('Đăng xuất an toàn', 'Secure sign out')}
          </button>
        </div>
      </div>

      {/* Điều hướng tab */}
      <nav aria-label={l('Danh mục quản trị', 'Admin navigation')} className="mt-6 flex flex-wrap gap-2 border-b border-amber/30 pb-4">
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                if (t.key === 'security') void refreshSecurity();
              }}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex items-center gap-2 rounded-sm border px-4 py-2 text-xs font-medium tracking-[0.06em] transition-colors ${
                active
                  ? 'border-gold bg-gold text-ink'
                  : 'border-amber/35 bg-umber/40 text-cream/85 hover:border-gold/70 hover:text-gold'
              }`}
            >
              <span>{t.label}</span>
              {typeof t.badge === 'number' && t.badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                    active
                      ? 'bg-ink text-gold'
                      : t.alert
                        ? 'bg-velvet text-rose-200'
                        : 'bg-gold/20 text-gold'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Nội dung từng tab */}
      <div className="mt-8">
        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-md border border-amber/35 bg-umber/60 p-5">
                <p className="text-xs tracking-[0.2em] text-cream/70 uppercase">{l('Doanh thu hợp lệ', 'Valid revenue')}</p>
                <p className="mt-2 font-serif text-2xl text-gold">{formatVnd(metrics.revenue)}</p>
                <p className="mt-1 text-xs text-cream/60">
                  {hydrated ? orders.length : 0} {l('đơn ghi nhận', 'orders recorded')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className="rounded-md border border-amber/35 bg-umber/60 p-5 text-left transition-colors hover:border-gold"
              >
                <p className="text-xs tracking-[0.2em] text-cream/70 uppercase">{l('Đơn chờ duyệt', 'Pending orders')}</p>
                <p className="mt-2 font-serif text-3xl text-cream">{metrics.pendingOrders}</p>
                <p className="mt-1 text-xs text-gold">{l('Mở hàng chờ đơn hàng →', 'Open order queue →')}</p>
              </button>
              <button
                type="button"
                onClick={() => setTab('reviews')}
                className="rounded-md border border-amber/35 bg-umber/60 p-5 text-left transition-colors hover:border-gold"
              >
                <p className="text-xs tracking-[0.2em] text-cream/70 uppercase">{l('Đánh giá cần duyệt', 'Pending reviews')}</p>
                <p className="mt-2 font-serif text-3xl text-cream">{metrics.pendingReviews}</p>
                <p className="mt-1 text-xs text-gold">{l('Mở kiểm duyệt nội dung →', 'Open review queue →')}</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('security');
                  void refreshSecurity();
                }}
                className="rounded-md border border-amber/35 bg-umber/60 p-5 text-left transition-colors hover:border-gold"
              >
                <p className="text-xs tracking-[0.2em] text-cream/70 uppercase">{l('Xâm nhập bị chặn', 'Blocked intrusions')}</p>
                <p className="mt-2 font-serif text-3xl text-[#ff9a8a]">{security.stats.blockedAttempts}</p>
                <p className="mt-1 text-xs text-gold">{l('Xem trung tâm an ninh →', 'Open security center →')}</p>
              </button>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-md border border-amber/35 bg-umber/50 p-5">
                <h2 className="font-serif text-xs tracking-[0.28em] text-gold uppercase">
                  {l('Hàng chờ cần xử lý ngay', 'Immediate moderation queue')}
                </h2>
                <ul className="mt-4 space-y-2.5 text-sm">
                  <li className="flex items-center justify-between rounded-sm bg-ink/50 px-3.5 py-2.5">
                    <span>{l('Đơn hàng mới chờ xác nhận', 'New orders awaiting confirmation')}</span>
                    <button type="button" onClick={() => setTab('orders')} className="font-mono text-gold hover:underline">
                      {metrics.pendingOrders} {l('đơn', 'orders')}
                    </button>
                  </li>
                  <li className="flex items-center justify-between rounded-sm bg-ink/50 px-3.5 py-2.5">
                    <span>{l('Đĩa ký gửi từ người bán chờ duyệt', 'Seller consignment listings pending')}</span>
                    <button type="button" onClick={() => setTab('seller')} className="font-mono text-gold hover:underline">
                      {metrics.pendingSeller} {l('đĩa', 'items')}
                    </button>
                  </li>
                  <li className="flex items-center justify-between rounded-sm bg-ink/50 px-3.5 py-2.5">
                    <span>{l('Đánh giá người nghe chờ duyệt / bị gắn cờ', 'Listener reviews pending / flagged')}</span>
                    <button type="button" onClick={() => setTab('reviews')} className="font-mono text-gold hover:underline">
                      {metrics.pendingReviews} {l('mục', 'items')}
                    </button>
                  </li>
                  <li className="flex items-center justify-between rounded-sm bg-ink/50 px-3.5 py-2.5">
                    <span>{l('Tin nhắn liên hệ chưa phản hồi', 'Unanswered contact messages')}</span>
                    <button type="button" onClick={() => setTab('inbox')} className="font-mono text-gold hover:underline">
                      {metrics.unreadContacts} {l('tin', 'msgs')}
                    </button>
                  </li>
                </ul>
              </section>

              <section className="rounded-md border border-amber/35 bg-umber/50 p-5">
                <h2 className="font-serif text-xs tracking-[0.28em] text-gold uppercase">
                  {l('Nhật ký kiểm duyệt gần đây', 'Recent moderation activity')}
                </h2>
                {!hydrated || actionLogs.length === 0 ? (
                  <p className="mt-4 text-sm text-cream/70">
                    {l(
                      'Chưa có thao tác kiểm duyệt nào trong phiên này. Mọi thay đổi đơn hàng, đánh giá, tồn kho sẽ được ghi lại tại đây.',
                      'No moderation actions yet in this session. Order, review, and inventory updates will be logged here.',
                    )}
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2 text-xs">
                    {actionLogs.slice(0, 6).map((log) => (
                      <li key={log.id} className="flex items-baseline justify-between gap-3 border-b border-amber/15 pb-2">
                        <div>
                          <span className="font-medium text-gold">{log.target}</span>
                          <span className="text-cream/85"> — {log.action}</span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-cream/55">
                          {new Date(log.at).toLocaleTimeString('vi-VN', { hour12: false })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}

        {tab === 'orders' && <OrdersModerationPanel />}
        {tab === 'seller' && <SellerModerationPanel />}
        {tab === 'reviews' && <ReviewsModerationPanel />}
        {tab === 'inbox' && <InboxModerationPanel />}
        {tab === 'catalog' && <CatalogModerationPanel />}
        {tab === 'security' && (
          <AdminSecurityPanel
            snapshot={security}
            currentIp={currentIp}
            onRefresh={refreshSecurity}
            onPanicLock={panicLock}
          />
        )}
      </div>
    </div>
  );
}
