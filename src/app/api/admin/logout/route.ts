import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SECURITY_HEADERS,
  getClientIp,
  isSameOrigin,
  recordSecurityEvent,
  revokeSession,
} from '@/lib/admin-security';
import { adminSessionCookieOptions, getVerifiedAdmin } from '@/lib/admin-auth';

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const userAgent = request.headers.get('user-agent') || 'unknown';

  if (!isSameOrigin(request)) {
    recordSecurityEvent({
      type: 'csrf_blocked',
      severity: 'high',
      ip,
      path: '/api/admin/logout',
      userAgent,
      detail: 'Từ chối yêu cầu đăng xuất do sai nguồn gốc Origin/Referer.',
    });
    return NextResponse.json(
      { ok: false, error: 'Yêu cầu không hợp lệ.' },
      { status: 403, headers: ADMIN_SECURITY_HEADERS },
    );
  }

  const verified = await getVerifiedAdmin();
  if (verified) {
    revokeSession(verified.session.jti, verified.session.exp);
    recordSecurityEvent({
      type: 'admin_logout',
      severity: 'info',
      ip: verified.ip,
      path: '/api/admin/logout',
      userAgent: verified.userAgent,
      detail: `Quản trị viên ${verified.session.sub} đã đăng xuất và thu hồi mã phiên.`,
    });
  }

  const res = NextResponse.json({ ok: true }, { headers: ADMIN_SECURITY_HEADERS });
  res.cookies.set({ ...adminSessionCookieOptions(0), name: ADMIN_COOKIE_NAME, value: '' });
  return res;
}
