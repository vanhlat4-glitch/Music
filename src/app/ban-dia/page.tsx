import type { Metadata } from 'next';
import PageHero from '@/components/layout/PageHero';
import LocaleText from '@/components/layout/LocaleText';
import SellerPortal from '@/components/seller/SellerPortal';

export const metadata: Metadata = {
  title: 'Kênh Người Bán & Ký Gửi Đĩa — Mặt B',
};

export default function SellerPage() {
  return (
    <>
      <PageHero
        title={<LocaleText vi="KÊNH NGƯỜI BÁN" en="SELLER PORTAL" />}
        subtitle={
          <LocaleText
            vi="Đăng bán hoặc ký gửi đĩa than sưu tầm của bạn — qua kiểm duyệt chất lượng từ Mặt B trước khi lên kệ."
            en="List or consign your vinyl records — verified by Mặt B moderators before appearing on the storefront."
          />
        }
      />
      <SellerPortal />
    </>
  );
}
