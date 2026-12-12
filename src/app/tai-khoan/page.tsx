import type { Metadata } from 'next';
import AccountView from '@/components/account/AccountView';
import PageHero from '@/components/layout/PageHero';
import LocaleText from '@/components/layout/LocaleText';

export const metadata: Metadata = { title: 'Tài khoản — Mặt B' };

export default function AccountPage() {
  return (
    <>
      <PageHero title={<LocaleText vi="TÀI KHOẢN CỦA TÔI" en="MY ACCOUNT" />} width="max-w-5xl" />
      <div className="mx-auto w-full max-w-5xl px-6 pb-16 pt-8 md:px-12">
        <AccountView />
      </div>
    </>
  );
}
