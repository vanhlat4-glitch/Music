import { cookies, headers } from 'next/headers';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  getClientIp,
  isIpBlocked,
  verifyAdminSession,
  type AdminSessionPayload,
} from './admin-security';

export interface VerifiedAdminContext {
  session: AdminSessionPayload;
  ip: string;
  userAgent: string;
}

/**
 * Xác thực phiên quản trị ngay tại tầng Server Component / Route Handler (Defense-in-Depth).
 * Phải nằm bên trong `<Suspense>` nếu gọi từ Server Component khi bật `cacheComponents: true`.
 */
export async function getVerifiedAdmin(): Promise<VerifiedAdminContext | null> {
  const [cookieStore, reqHeaders] = await Promise.all([cookies(), headers()]);
  const ip = getClientIp(reqHeaders);
  if (isIpBlocked(ip)) return null;
  const userAgent = reqHeaders.get('user-agent') || 'unknown';
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const res = await verifyAdminSession(token, userAgent, { checkStateful: true });
  if (!res.ok) return null;
  return { session: res.payload, ip, userAgent };
}

export function adminSessionCookieOptions(maxAge = ADMIN_SESSION_TTL_SECONDS) {
  return {
    name: ADMIN_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}
