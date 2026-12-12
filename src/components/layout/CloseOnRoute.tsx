'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * Gọi `onRoute` khi `pathname` thực sự thay đổi.
 * So sánh `prev.current === pathname` thay vì cờ `first = useRef(true)` để an toàn với React StrictMode.
 */
export default function CloseOnRoute({ onRoute }: { onRoute: () => void }) {
  const pathname = usePathname();
  const prev = useRef(pathname);

  useEffect(() => {
    if (prev.current === pathname) return;
    prev.current = pathname;
    onRoute();
  }, [pathname, onRoute]);

  return null;
}
