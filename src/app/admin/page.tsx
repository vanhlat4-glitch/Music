import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getVerifiedAdmin } from '@/lib/admin-auth';
import { getSecuritySnapshot } from '@/lib/admin-security';
import AdminDashboard from '@/components/admin/AdminDashboard';

export const metadata: Metadata = {
  title: 'Phòng Kiểm duyệt & Quản trị — Mặt B',
  robots: { index: false, follow: false },
};

async function AdminGate() {
  const verified = await getVerifiedAdmin();
  if (!verified) {
    redirect('/admin/login?reason=auth');
  }

  return (
    <AdminDashboard
      initialSession={{
        email: verified.session.sub,
        issuedAt: new Date(verified.session.iat * 1000).toISOString(),
        expiresAt: new Date(verified.session.exp * 1000).toISOString(),
      }}
      initialSecurity={getSecuritySnapshot()}
      initialIp={verified.ip}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<p className="px-6 py-16 text-center text-cream/80">Đang xác minh phiên quản trị…</p>}>
      <AdminGate />
    </Suspense>
  );
}
