'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/store/auth';
import { useOrders } from '@/store/orders';
import { useWishlist } from '@/store/wishlist';
import { useHydrated } from '@/hooks/useHydrated';
import { useActiveLocale, useL } from '@/hooks/useLocale';
import { formatVnd } from '@/lib/format';
import { getOrderStatusMeta } from '@/lib/order-status';

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('vi-VN');
};

export default function AccountView() {
  const hydrated = useHydrated();
  const locale = useActiveLocale();
  const l = useL();
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const orders = useOrders((s) => s.orders);
  const cancelOrder = useOrders((s) => s.cancel);
  const wishCount = useWishlist((s) => s.slugs.length);
  const [confirmCode, setConfirmCode] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && !user) router.replace('/dang-nhap');
  }, [hydrated, user, router]);

  if (!hydrated) return <p className="text-cream/80">Đang tải tài khoản…</p>;
  if (!user) return <p className="text-cream/80">Đang chuyển đến trang đăng nhập…</p>;

  return (
    <div className="grid gap-10 lg:grid-cols-[18rem_1fr]">
      <section aria-labelledby="profile-heading" className="h-fit rounded-md border border-amber/40 bg-umber/60 p-5">
        <h2 id="profile-heading" className="font-serif text-xs tracking-[0.3em] text-gold uppercase">
          {l('Thông tin', 'Profile')}
        </h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="text-cream/70">{l('Họ và tên', 'Full name')}</dt>
            <dd data-testid="account-name" className="text-cream">{user.name}</dd>
          </div>
          <div>
            <dt className="text-cream/70">Email</dt>
            <dd className="break-all text-cream">{user.email}</dd>
          </div>
          <div>
            <dt className="text-cream/70">{l('Đĩa yêu thích', 'Wishlist')}</dt>
            <dd>
              <Link href="/yeu-thich" className="text-gold underline underline-offset-4 hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold">
                {l(`Xem ${wishCount} đĩa đã lưu`, `View ${wishCount} saved records`)}
              </Link>
            </dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={logout}
          className="mt-6 rounded-sm border border-gold/70 px-4 py-2 text-sm font-medium text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          {l('Đăng xuất', 'Sign out')}
        </button>
        <div className="mt-5 border-t border-amber/30 pt-4">
          <p className="text-xs text-cream/70">{l('Muốn ký gửi / bán lại đĩa than?', 'Want to sell or consign vinyl?')}</p>
          <Link
            href="/ban-dia"
            className="mt-2 inline-block text-xs font-medium text-gold underline underline-offset-4 hover:text-cream"
          >
            {l('Mở Kênh người bán →', 'Open Seller Portal →')}
          </Link>
        </div>
      </section>

      <section aria-labelledby="orders-heading">
        <h2 id="orders-heading" className="border-b border-amber/30 pb-3 font-serif text-xs tracking-[0.3em] text-gold uppercase">
          {l('Lịch sử đơn hàng', 'Order history')}
        </h2>
        {orders.length === 0 ? (
          <div className="mt-6 rounded-md border border-amber/40 bg-umber/50 px-6 py-12 text-center">
            <p className="font-serif text-xl text-cream">{l('Bạn chưa có đơn hàng nào', 'No orders yet')}</p>
            <p className="mt-2 text-sm text-cream/75">{l('Đơn hàng đặt trên trình duyệt này sẽ hiện ở đây.', 'Orders placed in this browser will appear here.')}</p>
            <Link href="/cua-hang" className="mt-5 inline-block rounded-sm bg-gold px-5 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream">
              {l('Về cửa hàng', 'Go to shop')}
            </Link>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-amber/20">
            {orders.map((o) => {
              const status = o.status ?? 'processing';
              const statusMeta = getOrderStatusMeta(status, locale);
              const canCancel = status === 'processing' || status === 'confirmed';
              const confirming = confirmCode === o.code;
              return (
                <li key={o.code} data-testid="order-row" className="grid gap-x-6 gap-y-2 py-4 text-sm sm:grid-cols-[1fr_auto]">
                  <div>
                    <p className="font-mono text-base tracking-wider text-gold">{o.code}</p>
                    <p className="mt-1 text-cream/75">
                      {fmtDate(o.createdAt)} · {o.lines.reduce((n, l) => n + l.qty, 0)} đĩa
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-4">
                      <Link
                        href={`/dat-hang-thanh-cong?ma=${encodeURIComponent(o.code)}`}
                        className="text-cream underline underline-offset-4 hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                      >
                        Xem chi tiết<span className="sr-only"> đơn {o.code}</span>
                      </Link>
                      {canCancel && !confirming && (
                        <button
                          type="button"
                          onClick={() => setConfirmCode(o.code)}
                          className="text-xs text-cream/65 underline underline-offset-4 hover:text-[#ff9a8a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                        >
                          Hủy đơn
                        </button>
                      )}
                      {confirming && (
                        <span className="inline-flex items-center gap-2" role="group" aria-label={`Xác nhận hủy đơn ${o.code}`}>
                          <button
                            type="button"
                            onClick={() => {
                              cancelOrder(o.code);
                              setConfirmCode(null);
                            }}
                            className="rounded-sm bg-velvet px-2.5 py-1 text-xs font-medium text-cream hover:bg-[#7d1f1f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                          >
                            Xác nhận hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCode(null)}
                            className="text-xs text-cream/75 underline underline-offset-4 hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                          >
                            Giữ lại
                          </button>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <p className="font-serif text-lg text-cream">{formatVnd(o.totals.total)}</p>
                    <p
                      className={`mt-1 inline-block rounded-full border px-3 py-0.5 text-xs ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
