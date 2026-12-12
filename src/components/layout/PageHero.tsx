import type { ReactNode } from 'react';

/**
 * Dải tiêu đề cho trang phụ: quầng đèn sân khấu hổ phách tĩnh (CSS `.page-hero`) + đường kẻ vàng mảnh ở đáy.
 * Dùng `title` (+ `subtitle`) cho tiêu đề thường, hoặc `children` cho bố cục riêng (vd. ảnh + tên nghệ sĩ).
 * `width` là lớp max-w của phần nội dung bên trong (dải nền luôn rộng hết khung).
 */
export default function PageHero({
  title, subtitle, children, width = 'max-w-7xl', padding = 'px-6 md:px-12', titleClass = 'tracking-[0.12em]',
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  width?: string;
  padding?: string;
  titleClass?: string;
}) {
  return (
    <div className="page-hero">
      <div className={`mx-auto w-full ${width} ${padding} pb-7 pt-9`}>
        {title && (
          <h1 className={`font-serif text-3xl text-gold md:text-4xl ${titleClass}`}>{title}</h1>
        )}
        {subtitle && <p className="mt-2 text-cream/80">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}
