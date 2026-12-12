import { useSyncExternalStore } from 'react';
import { useCart } from '@/store/cart';
import { useWishlist } from '@/store/wishlist';
import { useAuth } from '@/store/auth';
import { useOrders } from '@/store/orders';
import { useModeration } from '@/store/moderation';
import { useLocale } from '@/store/locale';
import { useSeller } from '@/store/seller';

const STORES = {
  'matb-cart': useCart,
  'matb-wishlist': useWishlist,
  'matb-auth': useAuth,
  'matb-orders': useOrders,
  'matb-moderation': useModeration,
  'matb-locale': useLocale,
  'matb-seller': useSeller,
} as const;

/** Đồng bộ giữa các tab: tab khác ghi localStorage -> đọc lại store tương ứng (sự kiện `storage` chỉ bắn ở tab khác). */
export function onStorageEvent(e: StorageEvent) {
  // key === null: localStorage.clear() ở tab khác -> đọc lại tất cả
  const keys = e.key === null ? Object.keys(STORES) : e.key in STORES ? [e.key] : [];
  for (const k of keys) void STORES[k as keyof typeof STORES].persist.rehydrate();
}

let rehydrated = false;
export function rehydrateAll() {
  if (rehydrated) return;
  rehydrated = true;
  window.addEventListener('storage', onStorageEvent);
  void useCart.persist.rehydrate();
  void useWishlist.persist.rehydrate();
  void useAuth.persist.rehydrate();
  void useOrders.persist.rehydrate();
  void useModeration.persist.rehydrate();
  void useLocale.persist.rehydrate();
  void useSeller.persist.rehydrate();
}

function subscribe() {
  rehydrateAll(); // chỉ chạy ở client, sau khi component đã mount
  return () => {};
}

/** false ở server và lần render hydrate đầu; true sau khi mount (store đã đọc localStorage). */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
