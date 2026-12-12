import type { Metadata } from 'next';
import { Suspense } from 'react';
import AuthTabs from '@/components/account/AuthTabs';
import PageHero from '@/components/layout/PageHero';
import LocaleText from '@/components/layout/LocaleText';

export const metadata: Metadata = { title: 'Đăng nhập — Mặt B' };

export default function LoginPage() {
  return (
    <>
      <PageHero title={<LocaleText vi="TÀI KHOẢN" en="ACCOUNT" />} width="max-w-md" padding="px-6 md:px-0" />
      <div className="mx-auto w-full max-w-md px-6 pb-16 pt-8 md:px-0">
        <Suspense fallback={<p className="text-cream/80">Đang tải…</p>}>
          <AuthTabs />
        </Suspense>
      </div>
    </>
  );
}
