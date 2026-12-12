'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, type MouseEventHandler, type ReactNode, type Ref } from 'react';

export function isRouteActive(pathname: string | null | undefined, href: string): boolean {
  if (!pathname) return false;
  if (href === '/nghe-si') return pathname === '/nghe-si' || pathname.startsWith('/nghe-si/');
  if (href === '/gio-hang') return pathname === '/gio-hang' || pathname === '/thanh-toan';
  if (href === '/tai-khoan' || href === '/dang-nhap') {
    return pathname === '/tai-khoan' || pathname === '/dang-nhap';
  }
  return pathname === href;
}

interface Props {
  href: string;
  className?: string;
  activeClassName?: string;
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  linkRef?: Ref<HTMLAnchorElement>;
}

function ActiveLinkInner({ href, className, activeClassName = '', children, onClick, linkRef }: Props) {
  const pathname = usePathname();
  const active = isRouteActive(pathname, href);
  return (
    <Link
      ref={linkRef}
      href={href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`${className ?? ''} ${active ? activeClassName : ''}`.trim()}
    >
      {children}
    </Link>
  );
}

export default function HeaderNavLink({ href, className, activeClassName, children, onClick, linkRef }: Props) {
  return (
    <Suspense
      fallback={
        <Link ref={linkRef} href={href} onClick={onClick} className={className}>
          {children}
        </Link>
      }
    >
      <ActiveLinkInner
        href={href}
        className={className}
        activeClassName={activeClassName}
        onClick={onClick}
        linkRef={linkRef}
      >
        {children}
      </ActiveLinkInner>
    </Suspense>
  );
}
