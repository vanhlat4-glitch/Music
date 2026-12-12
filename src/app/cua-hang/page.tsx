import type { Metadata } from 'next';
import { Suspense } from 'react';
import ShopBrowser from '@/components/shop/ShopBrowser';
import PageHero from '@/components/layout/PageHero';
import LocaleText from '@/components/layout/LocaleText';

export const metadata: Metadata = { title: 'Cửa hàng — Mặt B' };

export default function ShopPage() {
  return (
    <>
      <div className="mb-6">
        <PageHero
          title={<LocaleText vi="CỬA HÀNG" en="SHOP" />}
          subtitle={<LocaleText vi="Đĩa than chọn lọc, nghe thử từng bản trước khi mang về." en="Curated vinyl pressings — preview every track before bringing one home." />}
        />
      </div>
      {/* Tải thẳng URL có query: ẩn khung tới khi ShopBrowser đồng bộ state với URL (xem UrlParamsBridge).
          Script chặn nháy nằm ở <head> của root layout (xem src/lib/shop-guard.ts). */}
      <noscript>
        <style>{'html[data-shop-q] [data-shop-root]{visibility:visible}'}</style>
      </noscript>
      <Suspense fallback={<p className="px-6 pb-16 text-cream/80 md:px-12">Đang tải đĩa…</p>}>
        <ShopBrowser />
      </Suspense>
    </>
  );
}
