import type { Metadata } from "next";
import { Great_Vibes, Playfair_Display, Be_Vietnam_Pro } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PlayerRouteReset from "@/components/layout/PlayerRouteReset";
import RouteFocus from "@/components/layout/RouteFocus";
import ToastRegion from "@/components/layout/ToastRegion";
import LocaleSync from "@/components/layout/LocaleSync";
import LocaleText from "@/components/layout/LocaleText";
import { Suspense } from "react";
import { SHOP_GUARD } from "@/lib/shop-guard";
import "./globals.css";

const script = Great_Vibes({
  variable: "--font-script",
  subsets: ["latin", "vietnamese"],
  weight: "400",
});
const serif = Playfair_Display({
  variable: "--font-serif",
  subsets: ["latin", "vietnamese"],
});
const sans = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Mặt B — Tiệm đĩa than",
  description: "Mặt B, tiệm đĩa than: đĩa vinyl chọn lọc, nghe thử từng bản.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" suppressHydrationWarning className={`${script.variable} ${serif.variable} ${sans.variable} h-full antialiased`}>
      <head>
        {/* Chặn nháy danh sách cửa hàng khi tải thẳng URL có bộ lọc. Phải chạy đồng bộ trước khi vẽ: next/script
            beforeInteractive chỉ xếp hàng cho bootstrap của Next (quá muộn). Nằm ở root layout (server component,
            không render lại khi điều hướng client) nên không dính lỗi dev "Encountered a script tag". */}
        <script dangerouslySetInnerHTML={{ __html: SHOP_GUARD }} />
      </head>
      <body className="min-h-full flex flex-col bg-ink text-cream font-sans">
        <Suspense fallback={null}>
          <PlayerRouteReset />
          <RouteFocus />
          <LocaleSync />
        </Suspense>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-sm focus:bg-gold focus:px-4 focus:py-2 focus:font-serif focus:text-sm focus:tracking-[0.12em] focus:text-ink"
        >
          <LocaleText vi="Bỏ qua, tới nội dung chính" en="Skip to main content" />
        </a>
        <Header />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
        <Footer />
        <ToastRegion />
        <Analytics />
      </body>
    </html>
  );
}
