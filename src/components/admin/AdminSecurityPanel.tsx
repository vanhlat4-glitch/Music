'use client';

import { useState } from 'react';
import type { SecurityEvent, SecuritySeverity, SecuritySnapshot } from '@/lib/admin-security';
import { useActiveLocale, useL } from '@/hooks/useLocale';

const SEVERITY_STYLE: Record<SecuritySeverity, { vi: string; en: string; cls: string }> = {
  critical: { vi: 'Nghiêm trọng', en: 'Critical', cls: 'border-rose-400/70 bg-velvet/70 text-rose-200' },
  high: { vi: 'Cao', en: 'High', cls: 'border-orange-400/60 bg-orange-950/60 text-orange-200' },
  warning: { vi: 'Cảnh báo', en: 'Warning', cls: 'border-gold/60 bg-gold/10 text-gold' },
  info: { vi: 'Thông tin', en: 'Info', cls: 'border-emerald-400/40 bg-emerald-950/40 text-emerald-200' },
};

const EVENT_LABEL: Record<SecurityEvent['type'], { vi: string; en: string }> = {
  admin_login_success: { vi: 'Đăng nhập thành công', en: 'Admin login success' },
  admin_login_failed: { vi: 'Đăng nhập sai', en: 'Failed login' },
  admin_logout: { vi: 'Đăng xuất quản trị', en: 'Admin logout' },
  brute_force_lockout: { vi: 'Khóa Brute-force', en: 'Brute-force lockout' },
  unauthorized_access: { vi: 'Truy cập trái phép', en: 'Unauthorized access' },
  unauthorized_api_access: { vi: 'Gọi API trái phép', en: 'Unauthorized API call' },
  session_hijack_attempt: { vi: 'Nghi ngờ chiếm phiên', en: 'Session hijack attempt' },
  session_revoked: { vi: 'Phiên bị thu hồi', en: 'Session revoked' },
  csrf_blocked: { vi: 'Chặn tấn công CSRF', en: 'CSRF blocked' },
  honeypot_trap: { vi: 'Chạm bẫy Honeypot', en: 'Honeypot trap hit' },
  bot_honeypot: { vi: 'Bot điền bẫy form', en: 'Bot form trap hit' },
  ip_blocked_attempt: { vi: 'IP bị chặn thử vào lại', en: 'Blocked IP retry' },
  ip_manual_block: { vi: 'Chặn IP thủ công', en: 'Manual IP block' },
  ip_unblocked: { vi: 'Gỡ chặn IP', en: 'IP unblocked' },
  panic_lock: { vi: 'Khóa khẩn cấp toàn bộ', en: 'Panic lock triggered' },
};

function fmtTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', { hour12: false });
}

export default function AdminSecurityPanel({
  snapshot,
  currentIp,
  onRefresh,
  onPanicLock,
}: {
  snapshot: SecuritySnapshot;
  currentIp: string;
  onRefresh: () => Promise<void>;
  onPanicLock: () => Promise<void>;
}) {
  const locale = useActiveLocale();
  const l = useL();
  const [severityFilter, setSeverityFilter] = useState<'all' | SecuritySeverity>('all');
  const [blockIpInput, setBlockIpInput] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [confirmPanic, setConfirmPanic] = useState(false);

  async function callSecurityAction(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setNotice({ tone: 'err', text: data.error || 'Không thể thực hiện thao tác bảo mật.' });
        return;
      }
      setNotice({ tone: 'ok', text: okMsg });
      await onRefresh();
    } catch {
      setNotice({ tone: 'err', text: 'Lỗi kết nối máy chủ bảo mật.' });
    } finally {
      setBusy(false);
    }
  }

  async function onBlockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!blockIpInput.trim()) return;
    await callSecurityAction(
      { action: 'block_ip', ip: blockIpInput.trim(), reason: blockReason.trim() },
      `Đã thêm IP ${blockIpInput.trim()} vào danh sách chặn.`,
    );
    setBlockIpInput('');
    setBlockReason('');
  }

  const filteredEvents =
    severityFilter === 'all'
      ? snapshot.events
      : snapshot.events.filter((ev) => ev.severity === severityFilter);

  return (
    <div className="space-y-8">
      {snapshot.usingDefaultCredentials && (
        <div role="alert" className="rounded-md border border-gold/60 bg-gold/10 p-4 text-sm text-gold">
          <p className="font-semibold">Cảnh báo cấu hình: đang dùng thông tin đăng nhập mặc định</p>
          <p className="mt-1 text-xs text-cream/85">
            Khi triển khai chính thức, hãy thiết lập biến môi trường{' '}
            <code className="rounded bg-ink px-1.5 py-0.5 font-mono text-gold">ADMIN_EMAIL</code>,{' '}
            <code className="rounded bg-ink px-1.5 py-0.5 font-mono text-gold">ADMIN_PASSWORD</code>,{' '}
            <code className="rounded bg-ink px-1.5 py-0.5 font-mono text-gold">ADMIN_PIN</code> và{' '}
            <code className="rounded bg-ink px-1.5 py-0.5 font-mono text-gold">ADMIN_SESSION_SECRET</code>.
          </p>
        </div>
      )}

      {notice && (
        <p
          role="status"
          className={`rounded-sm border px-4 py-2.5 text-sm ${
            notice.tone === 'err'
              ? 'border-[#ff9a8a]/60 bg-velvet/50 text-[#ffcfc6]'
              : 'border-emerald-400/50 bg-emerald-950/40 text-emerald-200'
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* Thống kê an ninh */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-md border border-amber/35 bg-umber/60 p-4">
          <p className="text-xs text-cream/70 uppercase tracking-[0.18em]">{l('Lượt xâm nhập bị chặn', 'Blocked intrusions')}</p>
          <p className="mt-2 font-serif text-3xl text-gold">{snapshot.stats.blockedAttempts}</p>
        </div>
        <div className="rounded-md border border-amber/35 bg-umber/60 p-4">
          <p className="text-xs text-cream/70 uppercase tracking-[0.18em]">{l('Đăng nhập thất bại', 'Failed logins')}</p>
          <p className="mt-2 font-serif text-3xl text-cream">{snapshot.stats.failedLogins}</p>
        </div>
        <div className="rounded-md border border-amber/35 bg-umber/60 p-4">
          <p className="text-xs text-cream/70 uppercase tracking-[0.18em]">{l('Chạm bẫy Honeypot', 'Honeypot hits')}</p>
          <p className="mt-2 font-serif text-3xl text-[#ff9a8a]">{snapshot.stats.honeypotHits}</p>
        </div>
        <div className="rounded-md border border-amber/35 bg-umber/60 p-4">
          <p className="text-xs text-cream/70 uppercase tracking-[0.18em]">{l('IP đang chặn / Khóa', 'Active blocks / locks')}</p>
          <p className="mt-2 font-serif text-3xl text-cream">
            {snapshot.stats.activeBlocks + snapshot.stats.activeLockouts}
          </p>
        </div>
      </div>

      {/* 7 lớp bảo vệ đang kích hoạt */}
      <section aria-labelledby="defenses-heading" className="rounded-md border border-amber/35 bg-umber/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="defenses-heading" className="font-serif text-xs tracking-[0.28em] text-gold uppercase">
              {l('Hệ thống phòng thủ đa lớp đang bật', 'Active multi-layer defense system')}
            </h2>
            <p className="mt-1 text-xs text-cream/70">
              {l('IP phiên hiện tại của bạn:', 'Your current session IP:')} <span className="font-mono text-gold">{currentIp}</span> ·{' '}
              {l('Thế hệ phiên (Epoch):', 'Session epoch:')} <span className="font-mono text-cream">#{snapshot.sessionEpoch}</span>
            </p>
          </div>
          <div>
            {!confirmPanic ? (
              <button
                type="button"
                onClick={() => setConfirmPanic(true)}
                className="rounded-sm border border-[#ff9a8a]/60 bg-velvet/70 px-4 py-2 text-xs font-medium text-cream transition-colors hover:bg-velvet"
              >
                {l('Khóa khẩn cấp & thu hồi mọi phiên', 'Panic lock & revoke all sessions')}
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onPanicLock}
                  className="rounded-sm bg-velvet px-3.5 py-2 text-xs font-semibold text-cream hover:bg-[#7d1f1f]"
                >
                  {l('Xác nhận hủy mọi phiên', 'Confirm revoke all')}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmPanic(false)}
                  className="text-xs text-cream/75 underline underline-offset-4 hover:text-gold"
                >
                  {l('Hủy', 'Cancel')}
                </button>
              </div>
            )}
          </div>
        </div>

        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {snapshot.defenses.map((d) => (
            <li key={d.id} className="flex items-start gap-3 rounded-sm border border-amber/25 bg-ink/55 p-3.5">
              <span
                aria-hidden="true"
                className="mt-1 inline-block size-2.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
              />
              <div>
                <p className="text-sm font-medium text-cream">{d.label}</p>
                <p className="mt-0.5 text-xs text-cream/70">{d.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Quản lý IP bị chặn & khóa Brute-force */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="block-ip-heading" className="rounded-md border border-amber/35 bg-umber/50 p-5">
          <h2 id="block-ip-heading" className="font-serif text-xs tracking-[0.28em] text-gold uppercase">
            Chặn địa chỉ IP nghi vấn
          </h2>
          <form onSubmit={onBlockSubmit} className="mt-4 space-y-3">
            <div>
              <label htmlFor="admin-block-ip" className="block text-xs text-cream/80">
                Địa chỉ IP (IPv4 / IPv6)
              </label>
              <input
                id="admin-block-ip"
                type="text"
                value={blockIpInput}
                onChange={(e) => setBlockIpInput(e.target.value)}
                placeholder="Ví dụ: 203.0.113.45"
                className="mt-1 w-full rounded-sm border border-amber/50 bg-ink px-3 py-2 font-mono text-sm text-cream placeholder:text-cream/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              />
            </div>
            <div>
              <label htmlFor="admin-block-reason" className="block text-xs text-cream/80">
                Lý do chặn
              </label>
              <input
                id="admin-block-reason"
                type="text"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Dò quét mật khẩu / spam đánh giá"
                className="mt-1 w-full rounded-sm border border-amber/50 bg-ink px-3 py-2 text-sm text-cream placeholder:text-cream/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !blockIpInput.trim()}
              className="rounded-sm bg-gold px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-cream disabled:opacity-50"
            >
              Thêm vào danh sách chặn
            </button>
          </form>
        </section>

        <section aria-labelledby="active-blocks-heading" className="rounded-md border border-amber/35 bg-umber/50 p-5">
          <h2 id="active-blocks-heading" className="font-serif text-xs tracking-[0.28em] text-gold uppercase">
            IP đang bị chặn &amp; khóa tạm thời
          </h2>
          {snapshot.blockedIps.length === 0 && snapshot.lockouts.length === 0 ? (
            <p className="mt-4 text-sm text-cream/70">Hiện không có IP nào đang bị chặn hoặc khóa brute-force.</p>
          ) : (
            <ul className="mt-4 space-y-2.5 text-sm">
              {snapshot.blockedIps.map((b) => (
                <li key={b.ip} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-rose-400/35 bg-ink/60 px-3.5 py-2.5">
                  <div>
                    <p className="font-mono text-gold">{b.ip}</p>
                    <p className="text-xs text-cream/75">{b.reason}</p>
                    <p className="text-[11px] text-cream/55">
                      Nguồn: {b.source} · {b.expiresAt ? `Hết hạn: ${fmtTime(b.expiresAt)}` : 'Chặn vô thời hạn'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => callSecurityAction({ action: 'unblock_ip', ip: b.ip }, `Đã gỡ chặn IP ${b.ip}.`)}
                    className="rounded-sm border border-gold/60 px-3 py-1 text-xs text-gold hover:bg-gold hover:text-ink"
                  >
                    Gỡ chặn
                  </button>
                </li>
              ))}
              {snapshot.lockouts.map((l) => (
                <li key={l.ip} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-gold/35 bg-ink/60 px-3.5 py-2.5">
                  <div>
                    <p className="font-mono text-gold">{l.ip}</p>
                    <p className="text-xs text-cream/75">
                      Khóa Brute-force ({l.attempts} lần sai) — còn ~{Math.ceil(l.remainingSeconds / 60)} phút
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => callSecurityAction({ action: 'clear_lockout', ip: l.ip }, `Đã mở khóa IP ${l.ip}.`)}
                    className="rounded-sm border border-gold/60 px-3 py-1 text-xs text-gold hover:bg-gold hover:text-ink"
                  >
                    Mở khóa
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Nhật ký an ninh (Security Audit Log) */}
      <section aria-labelledby="audit-log-heading" className="rounded-md border border-amber/35 bg-umber/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="audit-log-heading" className="font-serif text-xs tracking-[0.28em] text-gold uppercase">
            {l('Nhật ký phát hiện xâm nhập', 'Intrusion Detection Audit Log')} ({filteredEvents.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'critical', 'high', 'warning', 'info'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  severityFilter === sev
                    ? 'border-gold bg-gold text-ink font-medium'
                    : 'border-amber/40 text-cream/80 hover:border-gold hover:text-gold'
                }`}
              >
                {sev === 'all' ? l('Tất cả', 'All') : locale === 'en' ? SEVERITY_STYLE[sev].en : SEVERITY_STYLE[sev].vi}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void onRefresh()}
              className="rounded-sm border border-amber/45 px-3 py-1 text-xs text-cream hover:border-gold hover:text-gold"
            >
              {l('Làm mới', 'Refresh')}
            </button>
            {snapshot.events.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => callSecurityAction({ action: 'clear_logs' }, l('Đã dọn sạch nhật ký an ninh.', 'Security audit logs cleared.'))}
                className="rounded-sm border border-amber/35 px-3 py-1 text-xs text-cream/70 hover:text-[#ff9a8a]"
              >
                {l('Xóa nhật ký', 'Clear logs')}
              </button>
            )}
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <p className="mt-5 text-sm text-cream/70">{l('Chưa có sự kiện an ninh nào phù hợp bộ lọc.', 'No security events match this filter.')}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[44rem] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-amber/30 text-cream/65">
                  <th className="py-2.5 pr-3 font-medium">{l('Thời gian', 'Time')}</th>
                  <th className="py-2.5 pr-3 font-medium">{l('Mức độ', 'Severity')}</th>
                  <th className="py-2.5 pr-3 font-medium">{l('Sự kiện', 'Event')}</th>
                  <th className="py-2.5 pr-3 font-medium">{l('IP / Đường dẫn', 'IP / Path')}</th>
                  <th className="py-2.5 font-medium">{l('Chi tiết', 'Details')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber/20">
                {filteredEvents.map((ev) => {
                  const sev = SEVERITY_STYLE[ev.severity];
                  const evLabel = EVENT_LABEL[ev.type];
                  return (
                    <tr key={ev.id} className="align-top">
                      <td className="py-3 pr-3 whitespace-nowrap font-mono text-cream/75">{fmtTime(ev.timestamp)}</td>
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] ${sev.cls}`}>
                          {locale === 'en' ? sev.en : sev.vi}
                        </span>
                      </td>
                      <td className="py-3 pr-3 whitespace-nowrap font-medium text-cream">
                        {evLabel ? (locale === 'en' ? evLabel.en : evLabel.vi) : ev.type}
                      </td>
                      <td className="py-3 pr-3 font-mono text-cream/80">
                        <div>{ev.ip}</div>
                        <div className="text-[11px] text-cream/55">{ev.path}</div>
                      </td>
                      <td className="py-3 text-cream/85">{ev.detail}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
