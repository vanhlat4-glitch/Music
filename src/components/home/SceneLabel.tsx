/** Nhãn cảnh: chữ serif hoa nhỏ, giãn chữ, kẹp giữa hai đường kẻ mảnh (ngôn ngữ chung của cảnh ④–⑦). */
export default function SceneLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-4 font-serif text-xs tracking-[0.4em] text-gold uppercase md:text-sm">
      <span aria-hidden="true" className="h-px w-10 bg-gold/60 md:w-16" />
      {children}
      <span aria-hidden="true" className="h-px w-10 bg-gold/60 md:w-16" />
    </p>
  );
}
