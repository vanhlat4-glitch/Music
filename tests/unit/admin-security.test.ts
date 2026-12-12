import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  MAX_LOGIN_ATTEMPTS,
  blockIp,
  bumpSessionEpoch,
  checkLoginRateLimit,
  clearLoginFailures,
  getSecuritySnapshot,
  isIpBlocked,
  isSameOrigin,
  recordFailedLogin,
  recordHoneypotHit,
  resetSecurityStoreForTests,
  revokeSession,
  safeAdminNextPath,
  signAdminSession,
  unblockIp,
  verifyAdminCredentials,
  verifyAdminSession,
} from '@/lib/admin-security';
import { proxy } from '@/proxy';

beforeEach(() => {
  resetSecurityStoreForTests();
});

describe('admin-security · xác thực & chữ ký HMAC', () => {
  it('xác thực đúng thông tin 2 lớp (email + mật khẩu + PIN) và từ chối khi sai bất kỳ trường nào', async () => {
    expect(await verifyAdminCredentials('admin@matb.vn', 'MatB@Admin2026', '270926')).toBe(true);
    expect(await verifyAdminCredentials('ADMIN@matb.vn', 'MatB@Admin2026', '270926')).toBe(true);
    expect(await verifyAdminCredentials('admin@matb.vn', 'sai-mat-khau', '270926')).toBe(false);
    expect(await verifyAdminCredentials('admin@matb.vn', 'MatB@Admin2026', '000000')).toBe(false);
  });

  it('ký và xác minh phiên hợp lệ, chặn cookie bị sửa hoặc dùng từ User-Agent khác', async () => {
    const ua = 'Mozilla/5.0 Chrome/130';
    const { token, payload } = await signAdminSession('admin@matb.vn', ua);

    const ok = await verifyAdminSession(token, ua);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.payload.sub).toBe('admin@matb.vn');

    // Giả mạo chữ ký
    const tampered = `${token.slice(0, -3)}AAA`;
    expect(await verifyAdminSession(tampered, ua)).toEqual({ ok: false, reason: 'invalid_signature' });

    // Đánh cắp cookie chạy từ thiết bị / công cụ khác (UA mismatch)
    expect(await verifyAdminSession(token, 'curl/8.0')).toEqual({ ok: false, reason: 'ua_mismatch' });

    // Thu hồi jti sau khi đăng xuất
    revokeSession(payload.jti, payload.exp);
    expect(await verifyAdminSession(token, ua)).toEqual({ ok: false, reason: 'revoked' });
  });

  it('khóa khẩn cấp (Panic Lock) thu hồi ngay mọi phiên cũ', async () => {
    const ua = 'Mozilla/5.0 Firefox/131';
    const { token } = await signAdminSession('admin@matb.vn', ua);
    expect((await verifyAdminSession(token, ua)).ok).toBe(true);

    bumpSessionEpoch('127.0.0.1', ua);
    expect(await verifyAdminSession(token, ua)).toEqual({ ok: false, reason: 'revoked' });
  });
});

describe('admin-security · chống brute-force, honeypot, IP block & CSRF', () => {
  it('khóa IP sau 5 lần đăng nhập sai liên tiếp và mở lại sau clearLoginFailures', () => {
    const ip = '198.51.100.10';
    for (let i = 1; i < MAX_LOGIN_ATTEMPTS; i++) {
      const r = recordFailedLogin(ip, 'hacker@evil.test', 'Bot/1.0');
      expect(r.locked).toBe(false);
      expect(r.remainingAttempts).toBe(MAX_LOGIN_ATTEMPTS - i);
    }
    const locked = recordFailedLogin(ip, 'hacker@evil.test', 'Bot/1.0');
    expect(locked.locked).toBe(true);
    expect(checkLoginRateLimit(ip).allowed).toBe(false);

    clearLoginFailures(ip);
    expect(checkLoginRateLimit(ip).allowed).toBe(true);
  });

  it('chạm bẫy honeypot 2 lần tự động chặn IP', () => {
    const ip = '203.0.113.9';
    expect(recordHoneypotHit(ip, '/wp-admin', 'Scanner/1.0').banned).toBe(false);
    expect(isIpBlocked(ip)).toBeNull();
    expect(recordHoneypotHit(ip, '/.env', 'Scanner/1.0').banned).toBe(true);
    expect(isIpBlocked(ip)?.source).toBe('honeypot');

    unblockIp(ip);
    expect(isIpBlocked(ip)).toBeNull();
  });

  it('chặn CSRF khi Origin khác Host hoặc thiếu hoàn toàn Origin/Referer', () => {
    const good = new Request('http://localhost:3000/api/admin/login', {
      method: 'POST',
      headers: { host: 'localhost:3000', origin: 'http://localhost:3000' },
    });
    expect(isSameOrigin(good)).toBe(true);

    const evil = new Request('http://localhost:3000/api/admin/login', {
      method: 'POST',
      headers: { host: 'localhost:3000', origin: 'https://evil.example' },
    });
    expect(isSameOrigin(evil)).toBe(false);

    const missing = new Request('http://localhost:3000/api/admin/login', {
      method: 'POST',
      headers: { host: 'localhost:3000' },
    });
    expect(isSameOrigin(missing)).toBe(false);
  });

  it('safeAdminNextPath chỉ chấp nhận đường dẫn nội bộ /admin*', () => {
    expect(safeAdminNextPath('/admin?tab=orders')).toBe('/admin?tab=orders');
    expect(safeAdminNextPath('https://evil.com')).toBe('/admin');
    expect(safeAdminNextPath('//evil.com')).toBe('/admin');
    expect(safeAdminNextPath('/admin/login')).toBe('/admin');
  });
});

describe('proxy firewall · chặn truy cập trái phép ở tầng biên', () => {
  it('chuyển hướng /admin về /admin/login khi chưa đăng nhập và ghi nhật ký', async () => {
    const req = new NextRequest('http://localhost:3000/admin', {
      headers: { 'x-forwarded-for': '203.0.113.21', 'user-agent': 'TestBrowser/1.0' },
    });
    const res = await proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toContain('/admin/login?reason=auth');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(getSecuritySnapshot().stats.blockedAttempts).toBe(1);
  });

  it('trả 401 khi gọi /api/admin/security không có cookie hợp lệ', async () => {
    const req = new NextRequest('http://localhost:3000/api/admin/security', {
      headers: { 'x-forwarded-for': '203.0.113.22', 'user-agent': 'curl/8.0' },
    });
    const res = await proxy(req);
    expect(res.status).toBe(401);
  });

  it('cho phép vào /admin khi có cookie HMAC hợp lệ khớp User-Agent', async () => {
    const ua = 'Mozilla/5.0 SafeAdmin';
    const { token } = await signAdminSession('admin@matb.vn', ua);
    const req = new NextRequest('http://localhost:3000/admin', {
      headers: {
        'x-forwarded-for': '127.0.0.1',
        'user-agent': ua,
        cookie: `${ADMIN_COOKIE_NAME}=${token}`,
      },
    });
    const res = await proxy(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('no-store');
  });

  it('trả 403 ngay lập tức với đường dẫn bẫy honeypot và IP bị chặn', async () => {
    const trapReq = new NextRequest('http://localhost:3000/wp-admin', {
      headers: { 'x-forwarded-for': '203.0.113.50', 'user-agent': 'Nmap' },
    });
    const trapRes = await proxy(trapReq);
    expect(trapRes.status).toBe(403);
    expect(getSecuritySnapshot().stats.honeypotHits).toBe(1);

    blockIp('203.0.113.99', 'Thử nghiệm chặn thủ công', 'manual');
    const blockedReq = new NextRequest('http://localhost:3000/api/admin/login', {
      headers: { 'x-forwarded-for': '203.0.113.99', 'user-agent': 'Bot' },
    });
    const blockedRes = await proxy(blockedReq);
    expect(blockedRes.status).toBe(403);
  });
});
