import { NextResponse } from 'next/server';
import {
  ADMIN_SECURITY_HEADERS,
  blockIp,
  checkLoginRateLimit,
  clearLoginFailures,
  getClientIp,
  HONEYPOT_BAN_DURATION_MS,
  isIpBlocked,
  isSameOrigin,
  recordFailedLogin,
  recordSecurityEvent,
  signAdminSession,
  verifyAdminCredentials,
} from '@/lib/admin-security';
import { adminSessionCookieOptions } from '@/lib/admin-auth';

function json(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: { ...ADMIN_SECURITY_HEADERS, ...extraHeaders },
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const userAgent = request.headers.get('user-agent') || 'unknown';

  // 1. Kiểm tra CSRF (chỉ chấp nhận yêu cầu từ cùng nguồn gốc).
  if (!isSameOrigin(request)) {
    recordSecurityEvent({
      type: 'csrf_blocked',
      severity: 'high',
      ip,
      path: '/api/admin/login',
      userAgent,
      detail: 'Từ chối yêu cầu đăng nhập do sai nguồn gốc Origin/Referer (nghi ngờ CSRF).',
    });
    return json({ ok: false, error: 'Yêu cầu không hợp lệ (sai nguồn gốc).' }, 403);
  }

  // 2. Kiểm tra danh sách IP bị chặn.
  const blocked = isIpBlocked(ip);
  if (blocked) {
    recordSecurityEvent({
      type: 'ip_blocked_attempt',
      severity: 'high',
      ip,
      path: '/api/admin/login',
      userAgent,
      detail: `Chặn đăng nhập từ IP bị cấm (${blocked.reason}).`,
    });
    return json({ ok: false, error: 'Địa chỉ IP hiện đang bị chặn truy cập khu vực quản trị.' }, 403);
  }

  // 3. Kiểm tra giới hạn tốc độ / khóa Brute-force.
  const rate = checkLoginRateLimit(ip);
  if (!rate.allowed) {
    return json(
      {
        ok: false,
        locked: true,
        retryAfterSeconds: rate.retryAfterSeconds,
        error: `Quá nhiều lần đăng nhập sai. Vui lòng thử lại sau ${Math.ceil(rate.retryAfterSeconds / 60)} phút.`,
      },
      429,
      { 'Retry-After': String(rate.retryAfterSeconds) },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);
  }

  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
  const honeypot = typeof body.website === 'string' ? body.website.trim() : '';

  // 4. Bẫy Honeypot form: người thật không thấy ô này; bot tự điền sẽ bị chặn ngay.
  if (honeypot.length > 0) {
    blockIp(ip, 'Bot tự động điền trường bẫy honeypot đăng nhập', 'honeypot', HONEYPOT_BAN_DURATION_MS);
    recordSecurityEvent({
      type: 'bot_honeypot',
      severity: 'critical',
      ip,
      path: '/api/admin/login',
      userAgent,
      detail: 'Phát hiện bot điền ô ẩn (honeypot) trên form đăng nhập admin — đã tự động chặn IP 30 phút.',
    });
    return json({ ok: false, error: 'Truy cập bị từ chối.' }, 403);
  }

  if (!email || !password || !pin) {
    return json({ ok: false, error: 'Vui lòng nhập đầy đủ Email, Mật khẩu và Mã PIN bảo mật.' }, 400);
  }

  // 5. Xác thực thông tin thời gian hằng số (chống timing attack).
  const valid = await verifyAdminCredentials(email, password, pin);
  if (!valid) {
    // Làm chậm nhẹ phản hồi sai để giảm hiệu quả dò mật khẩu tự động.
    await new Promise((r) => setTimeout(r, 250));
    const fail = recordFailedLogin(ip, email, userAgent);
    if (fail.locked) {
      return json(
        {
          ok: false,
          locked: true,
          retryAfterSeconds: fail.retryAfterSeconds,
          error: 'Tài khoản tạm khóa 15 phút do đăng nhập sai quá 5 lần liên tiếp.',
        },
        429,
        { 'Retry-After': String(fail.retryAfterSeconds) },
      );
    }
    return json(
      {
        ok: false,
        remainingAttempts: fail.remainingAttempts,
        error: `Thông tin đăng nhập hoặc mã PIN không chính xác (còn ${fail.remainingAttempts} lần thử).`,
      },
      401,
    );
  }

  // 6. Thành công: xóa bộ đếm sai, phát hành cookie HttpOnly ký số HMAC-SHA256 gắn với thiết bị.
  clearLoginFailures(ip);
  const { token, payload } = await signAdminSession(email, userAgent);
  recordSecurityEvent({
    type: 'admin_login_success',
    severity: 'info',
    ip,
    path: '/api/admin/login',
    userAgent,
    detail: `Đăng nhập quản trị thành công (${payload.sub}).`,
  });

  const res = json({
    ok: true,
    session: {
      email: payload.sub,
      issuedAt: new Date(payload.iat * 1000).toISOString(),
      expiresAt: new Date(payload.exp * 1000).toISOString(),
    },
  });
  res.cookies.set({ ...adminSessionCookieOptions(), value: token });
  return res;
}
