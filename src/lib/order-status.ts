import type { OrderStatus } from './types';
import type { Locale } from '@/store/locale';

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; enLabel: string; badgeClass: string }
> = {
  processing: {
    label: 'Đang xử lý',
    enLabel: 'Processing',
    badgeClass: 'border-gold/50 text-gold',
  },
  confirmed: {
    label: 'Đã xác nhận',
    enLabel: 'Confirmed',
    badgeClass: 'border-sky-400/50 text-sky-300',
  },
  shipping: {
    label: 'Đang giao hàng',
    enLabel: 'Shipping',
    badgeClass: 'border-amber-300/60 text-amber-200',
  },
  completed: {
    label: 'Hoàn tất',
    enLabel: 'Completed',
    badgeClass: 'border-emerald-400/50 text-emerald-300',
  },
  cancelled: {
    label: 'Đã hủy',
    enLabel: 'Cancelled',
    badgeClass: 'border-[#ff9a8a]/50 text-[#ff9a8a]',
  },
};

export function getOrderStatusMeta(status?: OrderStatus, locale: Locale = 'vi') {
  const meta = ORDER_STATUS_META[status ?? 'processing'] ?? ORDER_STATUS_META.processing;
  return {
    ...meta,
    label: locale === 'en' ? meta.enLabel : meta.label,
  };
}
