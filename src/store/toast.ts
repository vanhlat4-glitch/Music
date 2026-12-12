import { create } from 'zustand';

export type ToastTone = 'cart' | 'wish' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  href?: string;
  actionLabel?: string;
}

export interface PushToastInput {
  message: string;
  tone?: ToastTone;
  href?: string;
  actionLabel?: string;
  durationMs?: number;
}

interface ToastState {
  items: ToastItem[];
  push: (input: PushToastInput) => number;
  dismiss: (id: number) => void;
  clear: () => void;
}

let nextId = 1;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function clearTimer(id: number) {
  const t = timers.get(id);
  if (t) {
    clearTimeout(t);
    timers.delete(id);
  }
}

export const useToast = create<ToastState>((set, get) => ({
  items: [],
  push: ({ message, tone = 'info', href, actionLabel, durationMs = 2800 }) => {
    const id = nextId++;
    set((state) => {
      const kept = state.items.slice(-1);
      for (const item of state.items) {
        if (!kept.includes(item)) clearTimer(item.id);
      }
      return {
        items: [...kept, { id, message, tone, href, actionLabel }],
      };
    });
    if (durationMs > 0) {
      const t = setTimeout(() => get().dismiss(id), durationMs);
      timers.set(id, t);
    }
    return id;
  },
  dismiss: (id) => {
    clearTimer(id);
    set((state) => ({ items: state.items.filter((x) => x.id !== id) }));
  },
  clear: () => {
    for (const id of Array.from(timers.keys())) clearTimer(id);
    set({ items: [] });
  },
}));

export function pushToast(input: PushToastInput): number {
  return useToast.getState().push(input);
}

export function notifyCartAdd(title: string) {
  pushToast({
    message: `Đã thêm "${title}" vào giỏ`,
    tone: 'cart',
    href: '/gio-hang',
    actionLabel: 'Xem giỏ',
  });
}

export function notifyWishlistToggle(title: string, saved: boolean) {
  pushToast({
    message: saved ? `Đã lưu "${title}" vào Yêu thích` : `Đã bỏ "${title}" khỏi Yêu thích`,
    tone: 'wish',
    href: saved ? '/yeu-thich' : undefined,
    actionLabel: saved ? 'Xem' : undefined,
  });
}
