/**
 * Tầng bảo mật & phòng chống xâm nhập (Intrusion Prevention) cho khu vực quản trị Mặt B.
 *
 * Dùng Web Crypto API (`crypto.subtle`) nên chạy đồng nhất ở cả Next.js 16 `proxy.ts`,
 * Route Handlers và môi trường test (Vitest).
 */

export const ADMIN_COOKIE_NAME = 'matb_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 2 * 60 * 60; // 2 giờ
export const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 phút không hoạt động -> tự khóa phiên
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 phút
export const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // Khóa 15 phút sau 5 lần sai
export const HONEYPOT_BAN_THRESHOLD = 2; // 2 lần chạm bẫy honeypot -> chặn IP tự động 30 phút
export const HONEYPOT_BAN_DURATION_MS = 30 * 60 * 1000;

export const HONEYPOT_PATHS = [
  '/wp-admin',
  '/wp-login.php',
  '/phpmyadmin',
  '/admin.php',
  '/administrator',
  '/xmlrpc.php',
  '/.env',
] as const;

export const ADMIN_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  'X-Robots-Tag': 'noindex, nofollow',
};

// Thông tin mặc định phục vụ chạy thử nội bộ / đồ án; khi triển khai thật PHẢI cấu hình qua biến môi trường.
const DEFAULT_ADMIN_EMAIL = 'admin@matb.vn';
const DEFAULT_ADMIN_PASSWORD = 'MatB@Admin2026';
const DEFAULT_ADMIN_PIN = '270926';
const DEFAULT_SESSION_SECRET = 'matb-dev-only-secret-change-in-production-2026-vinyl-vault';

export interface AdminSessionPayload {
  sub: string;
  role: 'admin';
  jti: string;
  iat: number; // unix seconds
  exp: number; // unix seconds
  epoch: number;
  uaHash: string;
}

export type SecuritySeverity = 'info' | 'warning' | 'high' | 'critical';

export type SecurityEventType =
  | 'admin_login_success'
  | 'admin_login_failed'
  | 'admin_logout'
  | 'brute_force_lockout'
  | 'unauthorized_access'
  | 'unauthorized_api_access'
  | 'session_hijack_attempt'
  | 'session_revoked'
  | 'csrf_blocked'
  | 'honeypot_trap'
  | 'bot_honeypot'
  | 'ip_blocked_attempt'
  | 'ip_manual_block'
  | 'ip_unblocked'
  | 'panic_lock';

export interface SecurityEvent {
  id: string;
  timestamp: string;
  type: SecurityEventType;
  severity: SecuritySeverity;
  ip: string;
  path: string;
  userAgent: string;
  detail: string;
}

export interface BlockedIpEntry {
  ip: string;
  reason: string;
  blockedAt: string;
  expiresAt: string | null; // null = chặn thủ công vô thời hạn tới khi mở
  source: 'manual' | 'honeypot' | 'brute-force';
}

export interface LockoutEntry {
  ip: string;
  attempts: number;
  lockedUntil: string;
  remainingSeconds: number;
}

interface LoginAttemptRecord {
  count: number;
  firstAttemptAt: number;
  lockedUntil: number;
}

interface SecurityStore {
  events: SecurityEvent[];
  attempts: Map<string, LoginAttemptRecord>;
  honeypotHits: Map<string, number>;
  blockedIps: Map<string, BlockedIpEntry>;
  revokedJtis: Map<string, number>; // jti -> exp unix seconds
  sessionEpoch: number;
}

const MAX_EVENTS = 200;

function getStore(): SecurityStore {
  const g = globalThis as typeof globalThis & { __matbAdminSecurity?: SecurityStore };
  if (!g.__matbAdminSecurity) {
    g.__matbAdminSecurity = {
      events: [],
      attempts: new Map(),
      honeypotHits: new Map(),
      blockedIps: new Map(),
      revokedJtis: new Map(),
      sessionEpoch: 1,
    };
  }
  return g.__matbAdminSecurity;
}

export function resetSecurityStoreForTests(): void {
  const g = globalThis as typeof globalThis & { __matbAdminSecurity?: SecurityStore };
  g.__matbAdminSecurity = {
    events: [],
    attempts: new Map(),
    honeypotHits: new Map(),
    blockedIps: new Map(),
    revokedJtis: new Map(),
    sessionEpoch: 1,
  };
}

function getAdminConfig() {
  const email = (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  const pin = (process.env.ADMIN_PIN || DEFAULT_ADMIN_PIN).trim();
  const secret = process.env.ADMIN_SESSION_SECRET || DEFAULT_SESSION_SECRET;
  return { email, password, pin, secret };
}

export function isUsingDefaultCredentials(): boolean {
  return (
    !process.env.ADMIN_EMAIL ||
    !process.env.ADMIN_PASSWORD ||
    !process.env.ADMIN_PIN ||
    !process.env.ADMIN_SESSION_SECRET
  );
}

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(str)) return null;
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

async function hmacSha256(data: string, secret: string): Promise<Uint8Array> {
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return new Uint8Array(sig);
}

function timingSafeBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** So khớp chuỗi thời gian hằng số qua HMAC-SHA256 để tránh timing attack (kể cả khi khác độ dài). */
export async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const { secret } = getAdminConfig();
  const [ha, hb] = await Promise.all([hmacSha256(a, secret), hmacSha256(b, secret)]);
  return timingSafeBytesEqual(ha, hb);
}

/** Tạo dấu vân tay rút gọn của User-Agent để gắn chặt cookie phiên với thiết bị đăng nhập. */
export async function hashUserAgent(userAgent: string): Promise<string> {
  const normalized = (userAgent || 'unknown').trim().slice(0, 256);
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(normalized));
  return toBase64Url(new Uint8Array(digest)).slice(0, 22);
}

export async function verifyAdminCredentials(
  email: string,
  password: string,
  pin: string,
): Promise<boolean> {
  const cfg = getAdminConfig();
  const [okEmail, okPass, okPin] = await Promise.all([
    constantTimeEqual(email.trim().toLowerCase(), cfg.email),
    constantTimeEqual(password, cfg.password),
    constantTimeEqual(pin.trim(), cfg.pin),
  ]);
  return okEmail && okPass && okPin;
}

export function getSessionEpoch(): number {
  return getStore().sessionEpoch;
}

export function bumpSessionEpoch(actorIp: string, userAgent: string): number {
  const store = getStore();
  store.sessionEpoch += 1;
  recordSecurityEvent({
    type: 'panic_lock',
    severity: 'critical',
    ip: actorIp,
    path: '/api/admin/security',
    userAgent,
    detail: `Đã kích hoạt khóa khẩn cấp — thu hồi toàn bộ phiên quản trị cũ (epoch #${store.sessionEpoch}).`,
  });
  return store.sessionEpoch;
}

export function revokeSession(jti: string, exp: number): void {
  const store = getStore();
  store.revokedJtis.set(jti, exp);
  const nowSec = Math.floor(Date.now() / 1000);
  for (const [key, e] of store.revokedJtis) {
    if (e < nowSec) store.revokedJtis.delete(key);
  }
}

export function isSessionRevoked(jti: string): boolean {
  return getStore().revokedJtis.has(jti);
}

export async function signAdminSession(email: string, userAgent: string): Promise<{ token: string; payload: AdminSessionPayload }> {
  const { secret } = getAdminConfig();
  const nowSec = Math.floor(Date.now() / 1000);
  const randBytes = new Uint8Array(16);
  crypto.getRandomValues(randBytes);
  const payload: AdminSessionPayload = {
    sub: email.trim().toLowerCase(),
    role: 'admin',
    jti: toBase64Url(randBytes),
    iat: nowSec,
    exp: nowSec + ADMIN_SESSION_TTL_SECONDS,
    epoch: getSessionEpoch(),
    uaHash: await hashUserAgent(userAgent),
  };
  const encodedPayload = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const sig = await hmacSha256(encodedPayload, secret);
  return { token: `${encodedPayload}.${toBase64Url(sig)}`, payload };
}

export type VerifySessionResult =
  | { ok: true; payload: AdminSessionPayload }
  | { ok: false; reason: 'missing' | 'malformed' | 'invalid_signature' | 'expired' | 'revoked' | 'ua_mismatch' };

export async function verifyAdminSession(
  token: string | undefined | null,
  currentUserAgent: string,
  options?: { checkStateful?: boolean },
): Promise<VerifySessionResult> {
  if (!token) return { ok: false, reason: 'missing' };
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, reason: 'malformed' };
  const [encodedPayload, encodedSig] = parts;
  const sigBytes = fromBase64Url(encodedSig);
  const payloadBytes = fromBase64Url(encodedPayload);
  if (!sigBytes || !payloadBytes) return { ok: false, reason: 'malformed' };

  const { secret } = getAdminConfig();
  const expectedSig = await hmacSha256(encodedPayload, secret);
  if (!timingSafeBytesEqual(sigBytes, expectedSig)) {
    return { ok: false, reason: 'invalid_signature' };
  }

  let payload: AdminSessionPayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as AdminSessionPayload;
  } catch {
    return { ok: false, reason: 'malformed' };
  }

  if (
    payload.role !== 'admin' ||
    typeof payload.sub !== 'string' ||
    typeof payload.jti !== 'string' ||
    typeof payload.exp !== 'number' ||
    typeof payload.iat !== 'number' ||
    typeof payload.epoch !== 'number' ||
    typeof payload.uaHash !== 'string'
  ) {
    return { ok: false, reason: 'malformed' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.exp <= nowSec) return { ok: false, reason: 'expired' };

  const expectedUa = await hashUserAgent(currentUserAgent);
  if (!timingSafeBytesEqual(encoder.encode(payload.uaHash), encoder.encode(expectedUa))) {
    return { ok: false, reason: 'ua_mismatch' };
  }

  if (options?.checkStateful !== false) {
    if (payload.epoch < getSessionEpoch() || isSessionRevoked(payload.jti)) {
      return { ok: false, reason: 'revoked' };
    }
  }

  return { ok: true, payload };
}

export function getClientIp(headers: Headers): string {
  const fwd = headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const real = headers.get('x-real-ip')?.trim();
  if (real) return real.slice(0, 64);
  return '127.0.0.1';
}

/** Chống CSRF: kiểm tra Origin hoặc Referer phải cùng host với request hiện tại. */
export function isSameOrigin(request: Request): boolean {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!host) return true; // môi trường test trực tiếp không có Host header
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }
  // Không cho phép request POST/DELETE thiếu hoàn toàn cả Origin lẫn Referer khi có Host
  return false;
}

export function isHoneypotPath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return HONEYPOT_PATHS.some((p) => lower === p || lower.startsWith(`${p}/`));
}

export function recordSecurityEvent(
  input: Omit<SecurityEvent, 'id' | 'timestamp'>,
): SecurityEvent {
  const store = getStore();
  const event: SecurityEvent = {
    id: `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...input,
    userAgent: (input.userAgent || 'unknown').slice(0, 160),
  };
  store.events.unshift(event);
  if (store.events.length > MAX_EVENTS) store.events.length = MAX_EVENTS;
  return event;
}

export function isIpBlocked(ip: string): BlockedIpEntry | null {
  const store = getStore();
  const entry = store.blockedIps.get(ip);
  if (!entry) return null;
  if (entry.expiresAt && new Date(entry.expiresAt).getTime() <= Date.now()) {
    store.blockedIps.delete(ip);
    return null;
  }
  return entry;
}

export function blockIp(
  ip: string,
  reason: string,
  source: BlockedIpEntry['source'],
  durationMs?: number,
): BlockedIpEntry {
  const cleanIp = ip.trim().slice(0, 64);
  const entry: BlockedIpEntry = {
    ip: cleanIp,
    reason: reason.trim().slice(0, 200),
    blockedAt: new Date().toISOString(),
    expiresAt: durationMs ? new Date(Date.now() + durationMs).toISOString() : null,
    source,
  };
  getStore().blockedIps.set(cleanIp, entry);
  return entry;
}

export function unblockIp(ip: string): boolean {
  const store = getStore();
  const existed = store.blockedIps.delete(ip);
  store.attempts.delete(ip);
  store.honeypotHits.delete(ip);
  return existed;
}

export function recordHoneypotHit(ip: string, path: string, userAgent: string): { banned: boolean; hits: number } {
  const store = getStore();
  const hits = (store.honeypotHits.get(ip) ?? 0) + 1;
  store.honeypotHits.set(ip, hits);
  const banned = hits >= HONEYPOT_BAN_THRESHOLD;
  if (banned) {
    blockIp(ip, `Tự động chặn: dò quét bẫy honeypot ${hits} lần (${path})`, 'honeypot', HONEYPOT_BAN_DURATION_MS);
  }
  recordSecurityEvent({
    type: 'honeypot_trap',
    severity: banned ? 'critical' : 'high',
    ip,
    path,
    userAgent,
    detail: banned
      ? `IP chạm bẫy honeypot lần ${hits} (${path}) — đã tự động chặn 30 phút.`
      : `Phát hiện dò quét đường dẫn bẫy ${path} (cảnh báo lần ${hits}/${HONEYPOT_BAN_THRESHOLD}).`,
  });
  return { banned, hits };
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSeconds: number; attempts: number } {
  const store = getStore();
  const rec = store.attempts.get(ip);
  const now = Date.now();
  if (!rec) return { allowed: true, retryAfterSeconds: 0, attempts: 0 };
  if (rec.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
      attempts: rec.count,
    };
  }
  if (now - rec.firstAttemptAt > LOGIN_WINDOW_MS) {
    store.attempts.delete(ip);
    return { allowed: true, retryAfterSeconds: 0, attempts: 0 };
  }
  return { allowed: true, retryAfterSeconds: 0, attempts: rec.count };
}

export function recordFailedLogin(ip: string, email: string, userAgent: string): { locked: boolean; remainingAttempts: number; retryAfterSeconds: number } {
  const store = getStore();
  const now = Date.now();
  const existing = store.attempts.get(ip);
  const rec: LoginAttemptRecord =
    !existing || now - existing.firstAttemptAt > LOGIN_WINDOW_MS
      ? { count: 1, firstAttemptAt: now, lockedUntil: 0 }
      : { ...existing, count: existing.count + 1 };

  if (rec.count >= MAX_LOGIN_ATTEMPTS) {
    rec.lockedUntil = now + LOCKOUT_DURATION_MS;
    store.attempts.set(ip, rec);
    const retryAfterSeconds = Math.ceil(LOCKOUT_DURATION_MS / 1000);
    recordSecurityEvent({
      type: 'brute_force_lockout',
      severity: 'critical',
      ip,
      path: '/api/admin/login',
      userAgent,
      detail: `Khóa tạm thời 15 phút sau ${rec.count} lần đăng nhập sai liên tiếp (email thử: ${email || 'trống'}).`,
    });
    return { locked: true, remainingAttempts: 0, retryAfterSeconds };
  }

  store.attempts.set(ip, rec);
  const remainingAttempts = MAX_LOGIN_ATTEMPTS - rec.count;
  recordSecurityEvent({
    type: 'admin_login_failed',
    severity: rec.count >= 3 ? 'high' : 'warning',
    ip,
    path: '/api/admin/login',
    userAgent,
    detail: `Sai thông tin đăng nhập quản trị (${rec.count}/${MAX_LOGIN_ATTEMPTS}) cho tài khoản "${email || 'trống'}".`,
  });
  return { locked: false, remainingAttempts, retryAfterSeconds: 0 };
}

export function clearLoginFailures(ip: string): void {
  getStore().attempts.delete(ip);
}

export function clearSecurityLogs(): void {
  getStore().events = [];
}

export function safeAdminNextPath(raw: string | null | undefined): string {
  if (!raw) return '/admin';
  if (!raw.startsWith('/admin') || raw.startsWith('//') || raw.includes('\\')) return '/admin';
  if (raw.startsWith('/admin/login')) return '/admin';
  for (let i = 0; i < raw.length; i++) if (raw.charCodeAt(i) < 32) return '/admin';
  return raw;
}

export interface SecuritySnapshot {
  usingDefaultCredentials: boolean;
  sessionEpoch: number;
  stats: {
    totalEvents: number;
    blockedAttempts: number;
    failedLogins: number;
    honeypotHits: number;
    activeBlocks: number;
    activeLockouts: number;
  };
  blockedIps: BlockedIpEntry[];
  lockouts: LockoutEntry[];
  events: SecurityEvent[];
  defenses: { id: string; label: string; detail: string; active: boolean }[];
}

export function getSecuritySnapshot(): SecuritySnapshot {
  const store = getStore();
  const now = Date.now();

  // Dọn IP hết hạn
  const blockedIps: BlockedIpEntry[] = [];
  for (const [ip, entry] of store.blockedIps) {
    if (entry.expiresAt && new Date(entry.expiresAt).getTime() <= now) {
      store.blockedIps.delete(ip);
    } else {
      blockedIps.push(entry);
    }
  }

  const lockouts: LockoutEntry[] = [];
  for (const [ip, rec] of store.attempts) {
    if (rec.lockedUntil > now) {
      lockouts.push({
        ip,
        attempts: rec.count,
        lockedUntil: new Date(rec.lockedUntil).toISOString(),
        remainingSeconds: Math.ceil((rec.lockedUntil - now) / 1000),
      });
    }
  }

  const blockedTypes = new Set<SecurityEventType>([
    'brute_force_lockout',
    'unauthorized_access',
    'unauthorized_api_access',
    'session_hijack_attempt',
    'csrf_blocked',
    'honeypot_trap',
    'bot_honeypot',
    'ip_blocked_attempt',
  ]);

  let blockedAttempts = 0;
  let failedLogins = 0;
  let honeypotHits = 0;
  for (const e of store.events) {
    if (blockedTypes.has(e.type)) blockedAttempts++;
    if (e.type === 'admin_login_failed') failedLogins++;
    if (e.type === 'honeypot_trap' || e.type === 'bot_honeypot') honeypotHits++;
  }

  return {
    usingDefaultCredentials: isUsingDefaultCredentials(),
    sessionEpoch: store.sessionEpoch,
    stats: {
      totalEvents: store.events.length,
      blockedAttempts,
      failedLogins,
      honeypotHits,
      activeBlocks: blockedIps.length,
      activeLockouts: lockouts.length,
    },
    blockedIps,
    lockouts,
    events: store.events.slice(0, 80),
    defenses: [
      { id: 'proxy', label: 'Tường lửa biên (Next.js Proxy)', detail: 'Chặn mọi truy cập trái phép vào /admin & /api/admin trước khi render', active: true },
      { id: 'hmac', label: 'Phiên ký số HMAC-SHA256', detail: 'Cookie HttpOnly + SameSite=Strict, chống giả mạo từ DevTools/XSS', active: true },
      { id: 'ua-bind', label: 'Ràng buộc dấu vân tay trình duyệt', detail: 'Tự phát hiện & hủy cookie nếu bị đánh cắp chạy trên thiết bị lạ', active: true },
      { id: '2fa-pin', label: 'Xác thực 2 lớp (Mật khẩu + PIN 6 số)', detail: 'So khớp thời gian hằng số (timing-safe) chống dò ký tự', active: true },
      { id: 'bruteforce', label: 'Chống dò mật khẩu (Brute-force)', detail: `Tự khóa IP 15 phút sau ${MAX_LOGIN_ATTEMPTS} lần đăng nhập sai`, active: true },
      { id: 'csrf', label: 'Kiểm tra nguồn gốc CSRF', detail: 'Chặn mọi yêu cầu ghi (POST/DELETE) từ tên miền ngoài', active: true },
      { id: 'honeypot', label: 'Bẫy Honeypot & Chặn quét lỗ hổng', detail: 'Tự bắt & chặn IP dò /wp-admin, /.env, /phpmyadmin và bot điền form', active: true },
    ],
  };
}
