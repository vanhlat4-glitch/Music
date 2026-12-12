import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SECURITY_HEADERS,
  blockIp,
  bumpSessionEpoch,
  clearLoginFailures,
  clearSecurityLogs,
  getSecuritySnapshot,
  isSameOrigin,
  recordSecurityEvent,
  unblockIp,
} from '@/lib/admin-security';
import { adminSessionCookieOptions, getVerifiedAdmin } from '@/lib/admin-auth';

const IP_RE = /^[0-9a-fA-F:.]{3,64}$/;

export async function GET() {
  const verified = await getVerifiedAdmin();
  if (!verified) {
    return NextResponse.json(
      { error: 'Không có quyền truy cập.' },
      { status: 401, headers: ADMIN_SECURITY_HEADERS },
    );
  }
  return NextResponse.json(
    {
      ok: true,
      currentIp: verified.ip,
      session: {
        email: verified.session.sub,
        issuedAt: new Date(verified.session.iat * 1000).toISOString(),
        expiresAt: new Date(verified.session.exp * 1000).toISOString(),
      },
      snapshot: getSecuritySnapshot(),
    },
    { headers: ADMIN_SECURITY_HEADERS },
  );
}

export async function POST(request: Request) {
  const verified = await getVerifiedAdmin();
  if (!verified) {
    return NextResponse.json(
      { error: 'Không có quyền truy cập.' },
      { status: 401, headers: ADMIN_SECURITY_HEADERS },
    );
  }

  if (!isSameOrigin(request)) {
    recordSecurityEvent({
      type: 'csrf_blocked',
      severity: 'high',
      ip: verified.ip,
      path: '/api/admin/security',
      userAgent: verified.userAgent,
      detail: 'Chặn thao tác bảo mật do sai nguồn gốc Origin/Referer.',
    });
    return NextResponse.json(
      { error: 'Yêu cầu không hợp lệ (sai nguồn gốc).' },
      { status: 403, headers: ADMIN_SECURITY_HEADERS },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ.' }, { status: 400, headers: ADMIN_SECURITY_HEADERS });
  }

  const action = typeof body.action === 'string' ? body.action : '';

  if (action === 'block_ip') {
    const ip = typeof body.ip === 'string' ? body.ip.trim() : '';
    const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim() : 'Chặn thủ công bởi quản trị viên';
    if (!IP_RE.test(ip)) {
      return NextResponse.json({ error: 'Địa chỉ IP không hợp lệ.' }, { status: 400, headers: ADMIN_SECURITY_HEADERS });
    }
    if (ip === verified.ip) {
      return NextResponse.json(
        { error: 'Không thể tự chặn địa chỉ IP đang đăng nhập của chính bạn.' },
        { status: 400, headers: ADMIN_SECURITY_HEADERS },
      );
    }
    blockIp(ip, reason, 'manual');
    recordSecurityEvent({
      type: 'ip_manual_block',
      severity: 'high',
      ip: verified.ip,
      path: '/api/admin/security',
      userAgent: verified.userAgent,
      detail: `Quản trị viên đã chặn IP ${ip} (${reason}).`,
    });
    return NextResponse.json({ ok: true, snapshot: getSecuritySnapshot() }, { headers: ADMIN_SECURITY_HEADERS });
  }

  if (action === 'unblock_ip') {
    const ip = typeof body.ip === 'string' ? body.ip.trim() : '';
    if (!ip) {
      return NextResponse.json({ error: 'Thiếu địa chỉ IP.' }, { status: 400, headers: ADMIN_SECURITY_HEADERS });
    }
    unblockIp(ip);
    recordSecurityEvent({
      type: 'ip_unblocked',
      severity: 'info',
      ip: verified.ip,
      path: '/api/admin/security',
      userAgent: verified.userAgent,
      detail: `Đã gỡ chặn IP ${ip}.`,
    });
    return NextResponse.json({ ok: true, snapshot: getSecuritySnapshot() }, { headers: ADMIN_SECURITY_HEADERS });
  }

  if (action === 'clear_lockout') {
    const ip = typeof body.ip === 'string' ? body.ip.trim() : '';
    if (ip) clearLoginFailures(ip);
    return NextResponse.json({ ok: true, snapshot: getSecuritySnapshot() }, { headers: ADMIN_SECURITY_HEADERS });
  }

  if (action === 'revoke_all_sessions') {
    bumpSessionEpoch(verified.ip, verified.userAgent);
    const res = NextResponse.json(
      { ok: true, revoked: true },
      { headers: ADMIN_SECURITY_HEADERS },
    );
    res.cookies.set({ ...adminSessionCookieOptions(0), name: ADMIN_COOKIE_NAME, value: '' });
    return res;
  }

  if (action === 'clear_logs') {
    clearSecurityLogs();
    return NextResponse.json({ ok: true, snapshot: getSecuritySnapshot() }, { headers: ADMIN_SECURITY_HEADERS });
  }

  return NextResponse.json({ error: 'Thao tác không được hỗ trợ.' }, { status: 400, headers: ADMIN_SECURITY_HEADERS });
}
