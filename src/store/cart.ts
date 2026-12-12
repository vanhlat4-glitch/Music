import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getAlbum } from '@/lib/catalog';
import type { Album } from '@/lib/types';
import { resolveApprovedSellerAlbum } from './seller';

function resolveAlbum(slug: string): Album | undefined {
  return getAlbum(slug) ?? resolveApprovedSellerAlbum(slug);
}

export interface CartItem { slug: string; qty: number }

interface CartState {
  items: CartItem[];
  addItem: (slug: string, qty?: number) => void;
  setQty: (slug: string, qty: number) => void;
  removeItem: (slug: string) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (slug, qty = 1) => {
        const album = resolveAlbum(slug);
        if (!album || album.stock <= 0 || qty <= 0) return;
        const cur = get().items.find((i) => i.slug === slug)?.qty ?? 0;
        const next = Math.min(cur + qty, album.stock);
        get().setQty(slug, next);
      },
      setQty: (slug, qty) => {
        const album = resolveAlbum(slug);
        if (!album) return;
        const q = Math.min(Math.floor(qty), album.stock);
        if (!(q > 0)) {
          set({ items: get().items.filter((i) => i.slug !== slug) });
          return;
        }
        const exists = get().items.some((i) => i.slug === slug);
        set({
          items: exists
            ? get().items.map((i) => (i.slug === slug ? { ...i, qty: q } : i))
            : [...get().items, { slug, qty: q }],
        });
      },
      removeItem: (slug) => set({ items: get().items.filter((i) => i.slug !== slug) }),
      clear: () => set({ items: [] }),
    }),
    { name: 'matb-cart', skipHydration: true, partialize: (s) => ({ items: s.items }) },
  ),
);

export function cartCount(items: CartItem[]): number {
  return items.reduce((n, i) => n + i.qty, 0);
}

export function cartLines(
  items: CartItem[],
  get: (slug: string) => Album | undefined,
): { album: Album; qty: number; lineTotal: number }[] {
  const out: { album: Album; qty: number; lineTotal: number }[] = [];
  for (const i of items) {
    const album = get(i.slug);
    if (album) out.push({ album, qty: i.qty, lineTotal: album.priceVnd * i.qty });
  }
  return out;
}
