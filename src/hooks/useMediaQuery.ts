'use client';

import { useSyncExternalStore } from 'react';

/** Khớp media query ở client; server và lần hydrate đầu luôn trả `false` (React tự render lại nếu khác). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export default useMediaQuery;
