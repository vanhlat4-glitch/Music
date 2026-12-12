'use client';

import { useEffect, useId, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { safeAdminNextPath } from '@/lib/admin-security';
import { useActiveLocale, useL } from '@/hooks/useLocale';
import LocaleToggle from '@/components/layout/LocaleToggle';

const REASON_MESSAGES: Record<string, { tone: 'warn' | 'danger'; vi: string; en: string }> = {
  auth: {
    tone: 'warn',
    vi: 'Khu vực quản trị yêu cầu xác thực 2 lớp. Truy cập chưa xác thực đã được hệ thống ghi nhận.',
    en: 'The admin area requires 2-factor verification. Unauthorized access has been logged.',
  },
  expired: {
    tone: 'warn',
    vi: 'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.',
    en: 'Your admin session has expired. Please sign in again to continue.',
  },
  idle: {
    tone: 'warn',
    vi: 'Phiên tự động khóa sau 30 phút không hoạt động để bảo vệ tài khoản.',
    en: 'Session locked automatically after 30 minutes of inactivity.',
  },
  hijack: {
    tone: 'danger',
    vi: 'Cảnh báo an ninh: phát hiện phiên không khớp dấu vân tay trình duyệt hoặc chữ ký không hợp lệ. Phiên đã bị hủy.',
    en: 'Security alert: session fingerprint mismatch or invalid signature detected. Session terminated.',
  },
  blocked: {
    tone: 'danger',
    vi: 'Địa chỉ IP hiện đang bị hệ thống chống xâm nhập chặn tạm thời do hoạt động bất thường.',
    en: 'Your IP address is temporarily blocked by the intrusion prevention system.',
  },
};

export default function AdminLoginGate({ showDevHint }: { showDevHint: boolean }) {
  const locale = useActiveLocale();
  const l = useL();
  const uid = useId();
  const router = useRouter();
  const params = useSearchParams();
  const reason = params.get('reason') ?? '';
  const nextPath = safeAdminNextPath(params.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [website, setWebsite] = useState(''); // trường bẫy honeypot ẩn khỏi người thật
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const t = setInterval(() => setLockSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [lockSeconds]);

  const reasonBanner = REASON_MESSAGES[reason];

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || lockSeconds > 0) return;
    setError('');

    if (!email.trim() || !password || !pin.trim()) {
      setError(
        l(
          'Vui lòng nhập đầy đủ Email, Mật khẩu và Mã PIN bảo mật 6 số.',
          'Please enter Email, Password, and your 6-digit Security PIN.',
        ),
      );
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, pin: pin.trim(), website }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        locked?: boolean;
        retryAfterSeconds?: number;
      };
      if (!res.ok || !data.ok) {
        if (data.locked && data.retryAfterSeconds) {
          setLockSeconds(data.retryAfterSeconds);
        }
        setError(data.error || 'Xác thực không thành công.');
        setPin('');
        return;
      }
      setPassword('');
      setPin('');
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError('Không thể kết nối máy chủ xác thực. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }

  const formatCountdown = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  return (
    <div className="mx-auto w-full max-w-lg px-6 py-12 md:py-16">
      <div className="rounded-md border border-amber/50 bg-umber/70 p-6 shadow-2xl md:p-8">
        <div className="flex items-center justify-between gap-3 border-b border-amber/30 pb-4">
          <div>
            <p className="font-serif text-xs tracking-[0.3em] text-gold uppercase">
              {l('Cổng bảo mật quản trị', 'Admin Security Gate')}
            </p>
            <h1 className="mt-1 font-serif text-2xl text-cream">
              {l('Xác thực Quản trị viên', 'Administrator Sign In')}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <LocaleToggle compact />
            <span className="whitespace-nowrap rounded-full border border-gold/50 bg-gold/10 px-3 py-1 text-xs font-medium text-gold">
              2FA · HMAC
            </span>
          </div>
        </div>

        {reasonBanner && (
          <div
            role="alert"
            className={`mt-5 rounded-sm border px-4 py-3 text-sm ${
              reasonBanner.tone === 'danger'
                ? 'border-[#ff9a8a]/60 bg-velvet/50 text-[#ffcfc6]'
                : 'border-gold/50 bg-gold/10 text-gold'
            }`}
          >
            {locale === 'en' ? reasonBanner.en : reasonBanner.vi}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-sm border border-[#ff9a8a]/60 bg-velvet/50 px-4 py-3 text-sm text-[#ffcfc6]"
          >
            <p>{error}</p>
            {lockSeconds > 0 && (
              <p className="mt-1 font-mono text-xs text-gold">
                {l('Mở khóa tự động sau:', 'Unlocks automatically in:')} {formatCountdown(lockSeconds)}
              </p>
            )}
          </div>
        )}

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
          {/* Trường bẫy honeypot ẩn: người dùng thật không thấy; bot tự điền sẽ bị chặn IP ngay */}
          <div aria-hidden="true" className="pointer-events-none fixed -left-[9999px] top-0 h-0 w-0 overflow-hidden opacity-0">
            <label htmlFor={`${uid}-website`}>Website</label>
            <input
              id={`${uid}-website`}
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor={`${uid}-email`} className="block text-sm text-cream/85">
              {l('Email quản trị', 'Admin email')}
            </label>
            <input
              id={`${uid}-email`}
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading || lockSeconds > 0}
              placeholder="admin@matb.vn"
              className="mt-1.5 w-full rounded-sm border border-amber/50 bg-ink px-3.5 py-2.5 text-sm text-cream placeholder:text-cream/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor={`${uid}-password`} className="block text-sm text-cream/85">
                {l('Mật khẩu', 'Password')}
              </label>
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                className="text-xs text-gold underline underline-offset-4 hover:text-cream"
              >
                {showPw ? l('Ẩn mật khẩu', 'Hide password') : l('Hiện mật khẩu', 'Show password')}
              </button>
            </div>
            <input
              id={`${uid}-password`}
              type={showPw ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading || lockSeconds > 0}
              className="mt-1.5 w-full rounded-sm border border-amber/50 bg-ink px-3.5 py-2.5 text-sm text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-50"
            />
          </div>

          <div>
            <label htmlFor={`${uid}-pin`} className="block text-sm text-cream/85">
              {l('Mã PIN bảo mật (Lớp 2 — 6 chữ số)', 'Security PIN (2FA — 6 digits)')}
            </label>
            <input
              id={`${uid}-pin`}
              type="password"
              inputMode="numeric"
              maxLength={12}
              autoComplete="one-time-code"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              disabled={loading || lockSeconds > 0}
              placeholder="••••••"
              className="mt-1.5 w-full rounded-sm border border-amber/50 bg-ink px-3.5 py-2.5 font-mono text-base tracking-[0.35em] text-gold placeholder:tracking-normal placeholder:text-cream/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-50"
            />
          </div>

          <button
            type="submit"
            disabled={loading || lockSeconds > 0}
            className="w-full rounded-sm bg-gold px-5 py-3 font-serif text-sm font-semibold tracking-[0.14em] text-ink uppercase transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:bg-cream/20 disabled:text-cream/50"
          >
            {loading
              ? l('Đang xác minh chữ ký…', 'Verifying signature…')
              : lockSeconds > 0
                ? `${l('Đang khóa', 'Locked')} (${formatCountdown(lockSeconds)})`
                : l('Mở khóa phòng kiểm duyệt', 'Unlock Moderation Console')}
          </button>
        </form>

        <div className="mt-6 rounded-sm border border-amber/30 bg-ink/60 p-4 text-xs text-cream/75">
          <p className="font-serif tracking-[0.2em] text-gold uppercase">
            {l('Lá chắn đang hoạt động', 'Active Defense Layers')}
          </p>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            <li>• {l('Cookie HttpOnly ký số HMAC-SHA256', 'HMAC-SHA256 signed HttpOnly cookie')}</li>
            <li>• {l('Khóa IP 15 phút sau 5 lần sai', '15-min IP lockout after 5 failures')}</li>
            <li>• {l('Ràng buộc dấu vân tay trình duyệt', 'Browser fingerprint binding')}</li>
            <li>• {l('Bẫy Honeypot & Chống CSRF', 'Honeypot traps & CSRF guard')}</li>
          </ul>
        </div>

        {showDevHint && (
          <details className="mt-4 rounded-sm border border-amber/25 bg-ink/40 px-4 py-3 text-xs text-cream/75">
            <summary className="cursor-pointer font-medium text-gold">
              {l('Thông tin đăng nhập mặc định (môi trường phát triển)', 'Default credentials (development mode)')}
            </summary>
            <div className="mt-2 space-y-1 font-mono text-cream/85">
              <p>Email: admin@matb.vn</p>
              <p>{l('Mật khẩu', 'Password')}: MatB@Admin2026</p>
              <p>{l('Mã PIN', 'PIN')}: 270926</p>
              <p className="mt-1 font-sans text-cream/65">
                {l(
                  'Khi triển khai thật, đặt biến môi trường ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PIN và ADMIN_SESSION_SECRET.',
                  'In production, configure ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_PIN, and ADMIN_SESSION_SECRET.',
                )}
              </p>
            </div>
          </details>
        )}

        <div className="mt-6 text-center text-xs text-cream/70">
          <Link href="/" prefetch={false} className="underline underline-offset-4 hover:text-gold">
            {l('← Quay lại trang chủ Mặt B', '← Back to Mặt B home')}
          </Link>
        </div>
      </div>
    </div>
  );
}
