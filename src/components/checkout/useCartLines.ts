'use client';

import { useMemo } from 'react';
import { useCart, cartLines } from '@/store/cart';
import { useSeller, listingToAlbum } from '@/store/seller';
import { getAlbum } from '@/lib/catalog';
import { useHydrated } from '@/hooks/useHydrated';

/** Dòng giỏ (rỗng cho tới khi store đã đọc localStorage để không lệch hydration). */
export function useCartLines() {
  const hydrated = useHydrated();
  const items = useCart((s) => s.items);
  const sellerListings = useSeller((s) => s.listings);
  const lines = useMemo(() => {
    if (!hydrated) return [];
    const lookup = (slug: string) => {
      const cat = getAlbum(slug);
      if (cat) return cat;
      const found = sellerListings.find((l) => l.slug === slug && l.status === 'approved');
      return found ? listingToAlbum(found) : undefined;
    };
    return cartLines(items, lookup);
  }, [hydrated, items, sellerListings]);
  const subtotal = lines.reduce((n, l) => n + l.lineTotal, 0);
  return { hydrated, lines, subtotal };
}
