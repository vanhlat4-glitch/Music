'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { usePlayer } from '@/store/player';

/** Đổi route thì dừng bản nghe thử (chỉ một trình phát toàn cục). */
export default function PlayerRouteReset() {
  const pathname = usePathname();
  useEffect(() => {
    usePlayer.getState().stop({ fadeSeconds: 0.25 });
  }, [pathname]);
  return null;
}
