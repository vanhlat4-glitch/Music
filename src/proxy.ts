import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SECURITY_HEADERS,
  getClientIp,
  isHoneypotPath,
  isIpBlocked,
  recordHoneypotHit,
  recordSecurityEvent,
  safeAdminNextPath,
  verifyAdminSession,
} from '@/lib/admin-security';

function withAdminHeaders(res: NextResponse): NextResponse {
  for (const [k, v] of Object.entries(ADMIN_SECURITY_HEADERS)) {
    res.headers.set(k, v);
  }
  return res;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const ip = getClientIp(request.headers);
  const userAgent = request.headers.get('user-agent') || 'unknown';

  // 1. Bẫy Honeypot: phát hiện bot/kẻ tấn công dò quét các đường dẫn nhạy cảm phổ biến.
  if (isHoneypotPath(pathname)) {
    recordHoneypotHit(ip, pathname, userAgent);
    return withAdminHeaders(
      NextResponse.json(
        { error: 'Truy cập bị từ chối.' },
        { status: 403 },
      ),
    );
  }

  // 2. Kiểm tra danh sách IP bị chặn (tự động hoặc thủ công).
  const blocked = isIpBlocked(ip);
  if (blocked) {
    recordSecurityEvent({
      type: 'ip_blocked_attempt',
      severity: 'high',
      ip,
      path: pathname,
      userAgent,
      detail: `Chặn truy cập từ IP đang bị cấm (${blocked.reason}).`,
    });
    if (pathname.startsWith('/api/admin')) {
      return withAdminHeaders(
        NextResponse.json(
          { error: 'Địa chỉ IP của bạn tạm thời bị chặn do hoạt động bất thường.' },
          { status: 403 },
        ),
      );
    }
    if (pathname !== '/admin/login') {
      const url = new URL('/admin/login', request.url);
      url.searchParams.set('reason', 'blocked');
      return withAdminHeaders(NextResponse.redirect(url));
    }
    return withAdminHeaders(NextResponse.next());
  }

  // 3. Các endpoint công khai cần thiết cho luồng đăng nhập admin.
  if (pathname === '/admin/login' || pathname === '/api/admin/login' || pathname === '/api/admin/session') {
    return withAdminHeaders(NextResponse.next());
  }

  // 4. Xác thực phiên quản trị ký số HMAC-SHA256 + dấu vân tay trình duyệt + kiểm tra thu hồi.
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  const verified = await verifyAdminSession(token, userAgent, { checkStateful: true });

  if (!verified.ok) {
    const isHijack = verified.reason === 'ua_mismatch' || verified.reason === 'invalid_signature';
    const isApi = pathname.startsWith('/api/admin');

    recordSecurityEvent({
      type: isHijack
        ? 'session_hijack_attempt'
        : isApi
          ? 'unauthorized_api_access'
          : 'unauthorized_access',
      severity: isHijack ? 'critical' : isApi ? 'high' : 'warning',
      ip,
      path: pathname,
      userAgent,
      detail: isHijack
        ? `Phát hiện cookie phiên bị giả mạo hoặc dùng từ thiết bị lạ (${verified.reason}).`
        : `Chặn truy cập trái phép vào ${pathname} (lý do: ${verified.reason}).`,
    });

    if (isApi) {
      const res = NextResponse.json(
        { error: 'Chưa xác thực quản trị viên hoặc phiên đã hết hạn.' },
        { status: 401 },
      );
      if (token) res.cookies.delete(ADMIN_COOKIE_NAME);
      return withAdminHeaders(res);
    }

    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('reason', isHijack ? 'hijack' : verified.reason === 'expired' ? 'expired' : 'auth');
    const safeNext = safeAdminNextPath(`${pathname}${search}`);
    if (safeNext !== '/admin') loginUrl.searchParams.set('next', safeNext);
    const res = NextResponse.redirect(loginUrl);
    if (token) res.cookies.delete(ADMIN_COOKIE_NAME);
    return withAdminHeaders(res);
  }

  return withAdminHeaders(NextResponse.next());
}

export const config = {
  matcher: [
    '/admin',
    '/admin/:path*',
    '/api/admin/:path*',
    '/wp-admin',
    '/wp-admin/:path*',
    '/wp-login.php',
    '/phpmyadmin',
    '/phpmyadmin/:path*',
    '/admin.php',
    '/administrator',
    '/administrator/:path*',
    '/xmlrpc.php',
    '/.env',
  ],
};
