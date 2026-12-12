'use client';

import { Suspense, useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { useL } from '@/hooks/useLocale';
import HeaderAccountLink from '@/components/account/HeaderAccountLink';
import HeaderNavLink from './HeaderNavLink';
import CloseOnRoute from './CloseOnRoute';

const LINKS = [
  { href: '/cua-hang', vi: 'CỬA HÀNG', en: 'SHOP' },
  { href: '/nghe-si', vi: 'NGHỆ SĨ', en: 'ARTISTS' },
];

const row =
  'block border-b border-amber/30 py-5 font-serif text-lg tracking-[0.2em] text-cream transition-colors hover:text-gold focus-visible:text-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold';

/**
 * Menu di động (< lg): nút mở/đóng + tấm phủ toàn màn hình (role=dialog) nằm TRONG <header> (cùng ngữ cảnh xếp chồng
 * với logo, nút GIỎ và nút menu, nên ba thứ đó vẫn nằm trên tấm phủ). Khi mở: focus được giữ trong header (logo, GIỎ,
 * nút menu, liên kết trong tấm phủ), phần nội dung phía sau (main, footer) là `inert`.
 */
export default function MobileMenu() {
  const l = useL();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);
  const restoreFocus = useRef(true);
  const wasOpen = useRef(false);

  const closeByNavigation = useCallback(() => {
    restoreFocus.current = false;
    setOpen(false);
  }, []);

  // Giữ Tab xoay vòng trong header khi đang mở (nghe keydown trên window, vì GIỎ/logo nằm ngoài cụm này).
  const trapTab = useFocusTrap(headerRef, open);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      restoreFocus.current = true;
      firstLinkRef.current?.focus();
      const html = document.documentElement;
      const prev = html.style.overflow;
      html.style.overflow = 'hidden'; // khóa cuộn nền (kể cả khi Lenis đang chạy ở trang chủ)
      const header = rootRef.current?.closest('header') ?? null;
      headerRef.current = header;
      const behind = [document.getElementById('main'), document.querySelector<HTMLElement>('body > footer')].filter(
        (el): el is HTMLElement => !!el,
      );
      behind.forEach((el) => el.setAttribute('inert', ''));
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setOpen(false);
        else if (e.key === 'Tab') trapTab(e as unknown as ReactKeyboardEvent<HTMLElement>);
      };
      const onResize = () => window.matchMedia('(min-width: 1024px)').matches && setOpen(false);
      window.addEventListener('keydown', onKey);
      window.addEventListener('resize', onResize);
      return () => {
        html.style.overflow = prev;
        behind.forEach((el) => el.removeAttribute('inert'));
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', onResize);
      };
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      if (restoreFocus.current) buttonRef.current?.focus();
    }
  }, [open, trapTab]);


  return (
    <div ref={rootRef} className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={open ? 'mobile-menu' : undefined}
        aria-label={open ? 'Đóng menu' : 'Mở menu'}
        className="relative z-10 flex size-11 items-center justify-center rounded-sm text-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
      >
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false">
          {open ? <path d="M5 5l14 14M19 5L5 19" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <Suspense fallback={null}>
        <CloseOnRoute onRoute={closeByNavigation} />
      </Suspense>
      {open && (
        <div
          id="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          data-lenis-prevent
          className="mobile-menu-sheet fixed inset-0 z-0 overflow-y-auto bg-ink px-6 pb-10"
          style={{ paddingTop: 'calc(var(--header-h) + 1rem)' }}
        >
          <nav aria-label="Menu di động">
            <ul className="border-t border-amber/30">
              {LINKS.map((it, i) => (
                <li key={it.href}>
                  <HeaderNavLink
                    linkRef={i === 0 ? firstLinkRef : undefined}
                    href={it.href}
                    onClick={closeByNavigation}
                    className={row}
                    activeClassName="text-gold!"
                  >
                    {l(it.vi, it.en)}
                  </HeaderNavLink>
                </li>
              ))}
              <li onClick={closeByNavigation}>
                <HeaderAccountLink className={`${row} max-w-none! block!`} activeClassName="text-gold!" />
              </li>
            </ul>
          </nav>
        </div>
      )}
    </div>
  );
}
