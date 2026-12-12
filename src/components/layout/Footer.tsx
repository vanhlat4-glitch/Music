import Link from "next/link";
import LocaleText from "./LocaleText";

const NAV = [
  { href: "/cua-hang", vi: "Cửa hàng", en: "Shop" },
  { href: "/nghe-si", vi: "Nghệ sĩ", en: "Artists" },
  { href: "/ban-dia", vi: "Kênh người bán", en: "Seller Portal" },
  { href: "/yeu-thich", vi: "Yêu thích", en: "Wishlist" },
  { href: "/tai-khoan", vi: "Tài khoản", en: "Account" },
];
const POLICIES = [
  { href: "/gioi-thieu#doi-tra", vi: "Chính sách đổi trả", en: "Return policy" },
  { href: "/gioi-thieu#van-chuyen", vi: "Vận chuyển & đóng gói", en: "Shipping & packaging" },
  { href: "/gioi-thieu#bao-mat", vi: "Bảo mật", en: "Privacy" },
];

function Svg({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}
const SOCIAL = [
  {
    label: "Facebook",
    href: "https://www.facebook.com/",
    icon: <Svg><path d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.7V3.5c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.2v2.2H7.7V13h2.7v8h3.1z" /></Svg>,
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/",
    icon: <Svg><path d="M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3zm0 1.8A2.7 2.7 0 0 0 4.8 7.5v9a2.7 2.7 0 0 0 2.7 2.7h9a2.7 2.7 0 0 0 2.7-2.7v-9a2.7 2.7 0 0 0-2.7-2.7h-9zM12 7.8a4.2 4.2 0 1 1 0 8.4 4.2 4.2 0 0 1 0-8.4zm0 1.8a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zm4.9-3.1a1 1 0 1 1 0 2 1 1 0 0 1 0-2z" /></Svg>,
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/",
    icon: <Svg><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3L10 15z" /></Svg>,
  },
  {
    label: "TikTok",
    href: "https://www.tiktok.com/",
    icon: <Svg><path d="M16.6 3h-3v12.2a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.6a5.7 5.7 0 1 0 5 5.6V9a7 7 0 0 0 4 1.3V7.3A4.2 4.2 0 0 1 16.6 3z" /></Svg>,
  },
];

const heading = "font-serif text-xs tracking-[0.3em] text-gold uppercase";
const link =
  "text-cream/80 transition-colors hover:text-gold focus-visible:text-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold";

export default function Footer() {
  return (
    <footer className="relative z-10 border-t border-amber/30 bg-ink px-6 pt-14 pb-8 text-sm text-cream/80 md:px-12">
      <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-serif text-xl tracking-[0.2em] text-gold">MẶT B</p>
          <p className="mt-1 font-serif text-xs tracking-[0.3em] text-cream/80 uppercase">
            <LocaleText vi="Tiệm đĩa than" en="Vinyl Record Shop" />
          </p>
          <p className="mt-4 max-w-xs leading-relaxed">
            <LocaleText
              vi="Lật mặt đĩa, nghe điều chưa kể. Nơi những tấm đĩa than được chọn và giữ gìn cho đôi tai chậm."
              en="Flip the record, hear the untold. Handpicked vinyl pressings curated for unhurried ears."
            />
          </p>
          <ul className="mt-5 flex gap-3">
            {SOCIAL.map((s) => (
              <li key={s.label}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/50 text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  {s.icon}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className={heading}><LocaleText vi="Ghé tiệm" en="Visit the shop" /></h2>
          <address className="mt-4 space-y-2 not-italic leading-relaxed">
            <p><LocaleText vi="27 Hàng Bồ, Hoàn Kiếm, Hà Nội" en="27 Hang Bo, Hoan Kiem, Hanoi" /></p>
            <p>
              Hotline: <a className={link} href="tel:0243999888">024 3999 888</a>
            </p>
            <p>
              Email: <a className={link} href="mailto:xinchao@matb.example">xinchao@matb.example</a>
            </p>
            <p><LocaleText vi="Mở cửa 9:00 – 21:00, mỗi ngày" en="Open daily 9:00 – 21:00" /></p>
          </address>
        </div>

        <nav aria-label="Chính sách">
          <h2 className={heading}><LocaleText vi="Chính sách" en="Policies" /></h2>
          <ul className="mt-4 space-y-2">
            {POLICIES.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={link}><LocaleText vi={l.vi} en={l.en} /></Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Liên kết nhanh">
          <h2 className={heading}><LocaleText vi="Khám phá" en="Explore" /></h2>
          <ul className="mt-4 space-y-2">
            {NAV.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={link}><LocaleText vi={l.vi} en={l.en} /></Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mx-auto mt-12 flex max-w-7xl flex-col gap-2 border-t border-amber/30 pt-6 text-xs text-cream/70 sm:flex-row sm:items-center sm:justify-between">
        <p><LocaleText vi="© 2026 Mặt B · Tiệm đĩa than" en="© 2026 Mặt B · Vinyl Record Shop" /></p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p><LocaleText vi="Đồ án môn học — website minh họa, không bán hàng thật." en="Academic project — showcase store, not for real commercial orders." /></p>
          <Link
            href="/admin/login"
            prefetch={false}
            className="text-gold/85 underline underline-offset-4 transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
          >
            <LocaleText vi="Cổng quản trị" en="Admin Portal" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
