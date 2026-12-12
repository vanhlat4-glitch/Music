import Link from "next/link";

export default function NotFound() {
  return (
    <section className="flex min-h-[70vh] flex-col items-center justify-center gap-6 bg-gradient-to-b from-ink to-umber px-6 text-center">
      <p className="font-script text-6xl text-gold">404</p>
      <h1 className="font-serif text-2xl tracking-wide">Không tìm thấy trang</h1>
      <p className="max-w-md text-sm text-cream/70">Đĩa này không có trong kệ. Hãy quay lại cửa hàng để chọn bản khác.</p>
      <Link href="/cua-hang" className="border border-gold px-6 py-2 font-serif text-sm tracking-[0.2em] text-gold transition-colors hover:bg-gold hover:text-ink">
        Về cửa hàng
      </Link>
    </section>
  );
}
