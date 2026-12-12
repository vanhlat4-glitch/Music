import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Order, OrderStatus } from '@/lib/types';

interface OrdersState {
  orders: Order[];
  add: (o: Order) => void;
  cancel: (code: string) => void;
  setStatus: (code: string, status: OrderStatus) => void;
  setNote: (code: string, adminNote: string) => void;
}

export const useOrders = create<OrdersState>()(
  persist(
    (set, get) => ({
      orders: [],
      add: (o) => {
        if (get().orders.some((x) => x.code === o.code)) return; // chống đặt trùng
        set({ orders: [{ status: 'processing', ...o }, ...get().orders] });
      },
      cancel: (code) =>
        set({
          orders: get().orders.map((o) => (o.code === code ? { ...o, status: 'cancelled' } : o)),
        }),
      setStatus: (code, status) =>
        set({
          orders: get().orders.map((o) => (o.code === code ? { ...o, status } : o)),
        }),
      setNote: (code, adminNote) =>
        set({
          orders: get().orders.map((o) => (o.code === code ? { ...o, adminNote } : o)),
        }),
    }),
    { name: 'matb-orders', skipHydration: true, partialize: (s) => ({ orders: s.orders }) },
  ),
);
