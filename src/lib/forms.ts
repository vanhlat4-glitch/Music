import { isValidEmail } from './checkout';

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export const MIN_PASSWORD = 6;
export const MIN_MESSAGE = 10;

export function validateLogin(v: { email: string; password: string }): FieldErrors<'email' | 'password'> {
  const e: FieldErrors<'email' | 'password'> = {};
  if (!v.email.trim()) e.email = 'Vui lòng nhập email';
  else if (!isValidEmail(v.email)) e.email = 'Email không hợp lệ. Ví dụ: ten@gmail.com';
  if (!v.password) e.password = 'Vui lòng nhập mật khẩu';
  return e;
}

export function validateRegister(v: {
  name: string;
  email: string;
  password: string;
}): FieldErrors<'name' | 'email' | 'password'> {
  const e: FieldErrors<'name' | 'email' | 'password'> = {};
  if (!v.name.trim()) e.name = 'Vui lòng nhập họ tên';
  if (!v.email.trim()) e.email = 'Vui lòng nhập email';
  else if (!isValidEmail(v.email)) e.email = 'Email không hợp lệ. Ví dụ: ten@gmail.com';
  if (!v.password) e.password = 'Vui lòng nhập mật khẩu';
  else if (v.password.length < MIN_PASSWORD) e.password = `Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự`;
  return e;
}

export function validateContact(v: {
  name: string;
  email: string;
  message: string;
}): FieldErrors<'name' | 'email' | 'message'> {
  const e: FieldErrors<'name' | 'email' | 'message'> = {};
  if (!v.name.trim()) e.name = 'Vui lòng nhập họ tên';
  if (!v.email.trim()) e.email = 'Vui lòng nhập email';
  else if (!isValidEmail(v.email)) e.email = 'Email không hợp lệ. Ví dụ: ten@gmail.com';
  if (!v.message.trim()) e.message = 'Vui lòng nhập nội dung';
  else if (v.message.trim().length < MIN_MESSAGE) e.message = `Nội dung cần ít nhất ${MIN_MESSAGE} ký tự`;
  return e;
}

const BACKSLASH = String.fromCharCode(92);

/** Chỉ nhận đường dẫn nội bộ: bắt đầu bằng một "/" (không phải "//"), không có dấu gạch ngược hay ký tự điều khiển. */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes(BACKSLASH)) return null;
  if (/^\/dang-nhap(?:[/?#]|$)/.test(raw)) return null; // tránh vòng lặp chuyển trang về chính trang đăng nhập
  for (let i = 0; i < raw.length; i++) if (raw.charCodeAt(i) < 32) return null;
  return raw;
}
