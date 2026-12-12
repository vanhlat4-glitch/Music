'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { useCart, cartCount } from '@/store/cart';
import { useHydrated } from '@/hooks/useHydrated';
import { useL } from '@/hooks/useLocale';
import { isRouteActive } from './HeaderNavLink';
import CartDrawer from './CartDrawer';

function RouteActiveSync({ onMatch }: { onMatch: (active: boolean) => void }) {
  const pathname = usePathname();
  useLayoutEffect(() => {
    onMatch(isRouteActive(pathname, '/gio-hang'));
  }, [pathname, onMatch]);
  return null;
}

export default function CartCountLink({
  className,
  activeClassName = '',
}: {
  className?: string;
  activeClassName?: string;
}) {
  const hydrated = useHydrated();
  const l = useL();
  const count = useCart((s) => cartCount(s.items));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [popTick, setPopTick] = useState(0);
  const ref = useRef<HTMLAnchorElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    return useCart.subscribe((state, prevState) => {
      if (cartCount(state.items) > cartCount(prevState.items)) {
        setPopTick((t) => t + 1);
      }
    });
  }, []);

  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    // giữ hành vi mặc định (mở /gio-hang) khi bấm giữa / Ctrl / Cmd / Shift
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setOpen(true);
  }

  return (
    <>
      <Suspense fallback={null}>
        <RouteActiveSync onMatch={setActive} />
      </Suspense>
      <Link
        ref={ref}
        href="/gio-hang"
        className={`${className ?? ''} ${active ? activeClassName : ''}`.trim()}
        aria-current={active ? 'page' : undefined}
        onClick={onClick}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? 'cart-drawer' : undefined}
      >
        <span key={popTick} className={popTick > 0 ? 'inline-block animate-badge-pop' : 'inline-block'}>
          {`${l('GIỎ', 'CART')} (${hydrated ? count : 0})`}
        </span>
      </Link>
      <CartDrawer open={open} onClose={close} triggerRef={ref} />
    </>
  );
}
