'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useL } from '@/hooks/useLocale';
import { formatVnd } from '@/lib/format';
import { useCartLines } from '@/components/checkout/useCartLines';
import CartLineItem from '@/components/checkout/CartLineItem';

export default function CartDrawer({
  open, onClose, triggerRef,
}: { open: boolean; onClose: () => void; triggerRef: RefObject<HTMLElement | null> }) {
  const l = useL();
  const { lines, subtotal } = useCartLines();
  const asideRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const skipRestore = useRef(false);
  // `mounted` giữ ngăn kéo trong DOM thêm ~200ms để chạy hiệu ứng trượt ra (giảm chuyển động: gỡ ngay).
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open || !mounted) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => setMounted(false), reduced ? 0 : 200);
    return () => clearTimeout(t);
  }, [open, mounted]);

  // cùng cách làm với ngăn kéo bộ lọc: focus vào nút đóng, Esc đóng, trả focus về nút GIỎ
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      closeRef.current?.focus();
      const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      // điều hướng qua liên kết trong ngăn kéo thì không kéo focus về nút GIỎ
      if (!skipRestore.current) triggerRef.current?.focus();
      skipRestore.current = false;
    }
  }, [open, onClose, triggerRef]);

  // khóa cuộn nền khi mở (Lenis ở trang chủ chặn wheel trừ node có data-lenis-prevent)
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prev;
    };
  }, [open]);

  const trapTab = useFocusTrap(asideRef, open);
  const navigate = useCallback(() => {
    skipRestore.current = true;
    onClose();
  }, [onClose]);

  // đóng xong thì gỡ khỏi DOM (không để nội dung ẩn lẫn vào trang / cây truy cập)
  if (!mounted) return null;
  const leaving = !open;

  const act =
    'rounded-sm px-4 py-2.5 text-center text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream';

  return createPortal(
    <>
      <div
        className="drawer-backdrop fixed inset-0 z-40 bg-ink/70"
        data-leaving={leaving || undefined}
        data-lenis-prevent
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={asideRef}
        id="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Giỏ hàng"
        aria-hidden={leaving || undefined}
        inert={leaving}
        data-lenis-prevent
        data-leaving={leaving || undefined}
        onKeyDown={trapTab}
        className="drawer-panel fixed inset-y-0 right-0 z-50 flex w-96 max-w-[92vw] flex-col border-l border-amber/40 bg-umber p-5"
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="font-serif text-lg text-gold">{l('Giỏ hàng', 'Cart')}</span>
          <button
            type="button"
            ref={closeRef}
            data-focus-fallback
            onClick={onClose}
            aria-label={l('Đóng giỏ hàng', 'Close cart')}
            className="rounded-sm px-2 py-1 text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            ✕
          </button>
        </div>
        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-start gap-3 py-6">
            <p className="text-cream/85">{l('Giỏ hàng đang trống', 'Your cart is empty')}</p>
            <Link href="/cua-hang" onClick={navigate} className="text-sm text-gold underline underline-offset-4">
              {l('Tiếp tục mua sắm', 'Continue shopping')}
            </Link>
          </div>
        ) : (
          <>
            <ul className="-mt-1 flex-1 overflow-y-auto">
              {lines.map((line) => (
                <CartLineItem key={line.album.slug} {...line} onNavigate={navigate} />
              ))}
            </ul>
            <div className="mt-4 flex items-center justify-between border-t border-amber/40 pt-4">
              <span className="text-cream/85">{l('Tạm tính', 'Subtotal')}</span>
              <span data-testid="drawer-subtotal" className="font-serif text-lg text-gold">{formatVnd(subtotal)}</span>
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <Link href="/thanh-toan" onClick={navigate} className={`${act} bg-gold text-ink`}>
                {l('Thanh toán', 'Checkout')}
              </Link>
              <Link href="/gio-hang" onClick={navigate} className={`${act} border border-gold/70 text-gold`}>
                {l('Xem giỏ hàng', 'View cart')}
              </Link>
            </div>
          </>
        )}
      </aside>
    </>,
    document.body,
  );
}
