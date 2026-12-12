import Link from "next/link";
import CartCountLink from "./CartCountLink";
import HeaderAccountLink from "@/components/account/HeaderAccountLink";
import HeaderNavLink from "./HeaderNavLink";
import MobileMenu from "./MobileMenu";
import LocaleToggle from "./LocaleToggle";
import LocaleText from "./LocaleText";

function VinylIcon() {
  return (
    <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" className="text-gold">
      <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" strokeWidth="0.8" opacity="0.6" />
      <circle cx="16" cy="16" r="4.5" fill="currentColor" />
      <circle cx="16" cy="16" r="1" fill="#050403" />
    </svg>
  );
}

const items: { href: string; label: string; enLabel?: string; cart?: boolean; account?: boolean }[] = [
  { href: "/cua-hang", label: "CỬA HÀNG", enLabel: "SHOP" },
  { href: "/nghe-si", label: "NGHỆ SĨ", enLabel: "ARTISTS" },
  { href: "/gio-hang", label: "GIỎ", cart: true },
  { href: "/dang-nhap", label: "ĐĂNG NHẬP", account: true },
];

const linkClass =
  "relative py-1 transition-colors hover:text-gold focus-visible:text-gold after:pointer-events-none after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-center after:scale-x-0 after:bg-gold after:transition-transform after:duration-200 hover:after:scale-x-100";
const activeLinkClass = "text-gold after:scale-x-100";

export default function Header() {
  return (
    <header className="relative z-20 flex min-h-[var(--header-h)] items-center justify-between gap-4 px-6 py-3 md:px-12 lg:gap-6">
      {/* prefetch={false}: prefetch trang chủ sẽ kéo cả bundle three/GSAP về mọi trang (xem tests/e2e/bundle.spec.ts). */}
      <Link href="/" prefetch={false} data-site-logo className="relative z-10 flex shrink-0 items-center gap-3 whitespace-nowrap text-gold">
        <VinylIcon />
        <span className="font-serif text-xl tracking-[0.2em]">MẶT B</span>
      </Link>
      {/* >= lg: menu đầy đủ một hàng. */}
      <nav aria-label="Menu chính" className="hidden lg:block">
        <ul className="flex flex-wrap items-center gap-x-3 font-serif text-sm tracking-[0.18em] text-cream">
          {items.map((it, i) => (
            <li key={it.label} className="flex items-center gap-3">
              {i > 0 && <span aria-hidden="true" className="text-amber">•</span>}
              {it.cart ? (
                <CartCountLink className={linkClass} activeClassName={activeLinkClass} />
              ) : it.account ? (
                <HeaderAccountLink className={linkClass} activeClassName={activeLinkClass} />
              ) : (
                <HeaderNavLink href={it.href} className={linkClass} activeClassName={activeLinkClass}>
                  <LocaleText vi={it.label} en={it.enLabel ?? it.label} />
                </HeaderNavLink>
              )}
            </li>
          ))}
          <li className="ml-2">
            <LocaleToggle />
          </li>
        </ul>
      </nav>
      {/* < lg: giữ logo + VI/EN + GIỎ (n) trên thanh, còn lại nằm trong tấm menu. */}
      <div className="flex items-center gap-1.5 font-serif text-sm tracking-[0.18em] text-cream lg:hidden">
        <div className="relative z-10">
          <LocaleToggle compact />
        </div>
        <CartCountLink className={`relative z-10 px-2 py-3 ${linkClass}`} activeClassName={activeLinkClass} />
        <MobileMenu />
      </div>
    </header>
  );
}
