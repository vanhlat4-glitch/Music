import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminLoginGate from '@/components/admin/AdminLoginGate';

export const metadata: Metadata = {
  title: 'Đăng nhập Quản trị — Mặt B',
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  const showDevHint = process.env.NODE_ENV !== 'production';
  return (
    <Suspense fallback={<p className="px-6 py-16 text-center text-cream/80">Đang khởi tạo cổng bảo mật…</p>}>
      <AdminLoginGate showDevHint={showDevHint} />
    </Suspense>
  );
}
