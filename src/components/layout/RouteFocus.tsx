'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * 1. Đồng bộ thuộc tính `html[data-home-route]` theo `pathname` hiện tại (Next.js `<Activity>` giữ DOM
 *    trang chủ ẩn khi rời đi nên không thể dựa vào `:has([data-home-hero])`).
 * 2. Sau khi điều hướng phía client, đưa focus vào vùng nội dung chính (`#main`) để không mất vị trí
 *    và không làm lệch thuộc tính DOM trên `<h1>` khi React hydrate/stream.
 */
export default function RouteFocus() {
  const pathname = usePathname();
  const first = useRef(true);

  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-home-route', pathname === '/');
  }, [pathname]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const focusMain = () => {
      const a = document.activeElement;
      if (a && a !== document.body) return;
      document.getElementById('main')?.focus({ preventScroll: true });
    };
    const timers = [0, 150, 500].map((ms) => setTimeout(focusMain, ms));
    return () => timers.forEach(clearTimeout);
  }, [pathname]);
  return null;
}
