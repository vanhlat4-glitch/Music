import type { Metadata } from 'next';
import WishlistView from '@/components/shop/WishlistView';
import PageHero from '@/components/layout/PageHero';
import LocaleText from '@/components/layout/LocaleText';

export const metadata: Metadata = { title: 'Yêu thích — Mặt B' };

export default function WishlistPage() {
  return (
    <>
      <PageHero
        title={<LocaleText vi="YÊU THÍCH" en="WISHLIST" />}
        subtitle={<LocaleText vi="Những tấm đĩa bạn đã thả tim, lưu trên trình duyệt này." en="Records you have hearted, saved in this browser." />}
      />
      <div className="mx-auto w-full max-w-7xl px-6 pb-16 pt-8 md:px-12">
        <WishlistView />
      </div>
    </>
  );
}
