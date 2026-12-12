'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useLayoutEffect, useState } from 'react';
import { useAuth } from '@/store/auth';
import { useHydrated } from '@/hooks/useHydrated';
import { useL } from '@/hooks/useLocale';
import { isRouteActive } from '@/components/layout/HeaderNavLink';

function AccountActiveSync({ onMatch }: { onMatch: (active: boolean) => void }) {
  const pathname = usePathname();
  useLayoutEffect(() => {
    onMatch(isRouteActive(pathname, '/tai-khoan'));
  }, [pathname, onMatch]);
  return null;
}

/** Server và lần hydrate đầu luôn ra "ĐĂNG NHẬP"; sau khi mount mới đổi sang tên người dùng. */
export default function HeaderAccountLink({
  className,
  activeClassName = '',
}: {
  className?: string;
  activeClassName?: string;
}) {
  const hydrated = useHydrated();
  const l = useL();
  const name = useAuth((s) => s.user?.name);
  const [active, setActive] = useState(false);
  const activeCls = active ? activeClassName : '';

  if (hydrated && name) {
    return (
      <>
        <Suspense fallback={null}>
          <AccountActiveSync onMatch={setActive} />
        </Suspense>
        <Link
          href="/tai-khoan"
          aria-current={active ? 'page' : undefined}
          className={`${className ?? ''} ${activeCls} inline-block max-w-[14ch] truncate align-bottom uppercase`.trim()}
          title={name}
          aria-label={`${l('Tài khoản', 'Account')}: ${name}`}
        >
          {name}
        </Link>
      </>
    );
  }
  return (
    <>
      <Suspense fallback={null}>
        <AccountActiveSync onMatch={setActive} />
      </Suspense>
      <Link
        href="/dang-nhap"
        aria-current={active ? 'page' : undefined}
        className={`${className ?? ''} ${activeCls}`.trim()}
      >
        {l('ĐĂNG NHẬP', 'SIGN IN')}
      </Link>
    </>
  );
}
