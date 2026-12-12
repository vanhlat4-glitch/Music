import type { CustomerInfo, Order, ShippingMethod } from './types';

export type { CustomerInfo, Order, ShippingMethod };

export const FREE_SHIPPING_FROM = 1_500_000;

export function shippingFee(subtotal: number, m: ShippingMethod): number {
  if (m === 'express') return 50_000;
  return subtotal >= FREE_SHIPPING_FROM ? 0 : 30_000;
}

export function computeTotals(subtotal: number, m: ShippingMethod): { subtotal: number; shipping: number; total: number } {
  const shipping = shippingFee(subtotal, m);
  return { subtotal, shipping, total: subtotal + shipping };
}

export const PHONE_RE = /^(0|\+84)(3|5|7|8|9)\d{8}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email hợp lệ (đã trim). Dùng chung cho thanh toán và form đăng ký nhận tin. */
export function isValidEmail(v: string): boolean {
  return EMAIL_RE.test(v.trim());
}

export function validateCustomer(c: CustomerInfo): Partial<Record<keyof CustomerInfo, string>> {
  const e: Partial<Record<keyof CustomerInfo, string>> = {};
  if (!c.fullName.trim()) e.fullName = 'Vui lòng nhập họ tên';
  if (!c.phone.trim()) e.phone = 'Vui lòng nhập số điện thoại';
  else if (!PHONE_RE.test(c.phone.trim().replace(/[\s.-]/g, ''))) e.phone = 'Số điện thoại không hợp lệ';
  if (c.email.trim() && !isValidEmail(c.email)) e.email = 'Email không hợp lệ';
  if (!c.province.trim()) e.province = 'Vui lòng chọn tỉnh / thành phố';
  if (!c.district.trim()) e.district = 'Vui lòng nhập quận / huyện';
  if (!c.address.trim()) e.address = 'Vui lòng nhập địa chỉ';
  return e;
}

const CODE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function makeOrderCode(d: Date, rand: () => number): string {
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_CHARS[Math.min(CODE_CHARS.length - 1, Math.floor(rand() * CODE_CHARS.length))];
  return `MB-${yy}${mm}${dd}-${s}`;
}

export const PROVINCES = [
  'Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ', 'Huế', 'An Giang', 'Bắc Ninh',
  'Cà Mau', 'Cao Bằng', 'Đắk Lắk', 'Điện Biên', 'Đồng Nai', 'Đồng Tháp', 'Gia Lai', 'Hà Tĩnh',
  'Hưng Yên', 'Khánh Hòa', 'Lai Châu', 'Lâm Đồng', 'Lạng Sơn', 'Lào Cai', 'Nghệ An', 'Ninh Bình',
  'Phú Thọ', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh', 'Thái Nguyên',
  'Thanh Hóa', 'Tuyên Quang', 'Vĩnh Long',
];

export const EMPTY_CUSTOMER: CustomerInfo = {
  fullName: '', phone: '', email: '', province: '', district: '', address: '', note: '',
};
