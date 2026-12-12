/** Bản đồ minh họa dạng ảnh tĩnh: SVG inline để chữ dùng đúng font của site (Playfair / Be Vietnam Pro), dấu tiếng Việt không vỡ. */
const T = (s: string) => s.normalize('NFC');

export default function StoreMap() {
  return (
    <svg
      viewBox="0 0 800 480"
      role="img"
      aria-label={T('Bản đồ minh họa: tiệm Mặt B ở số 27 phố Hàng Bồ, quận Hoàn Kiếm, Hà Nội')}
      className="mt-6 h-auto w-full rounded-md border border-amber/40"
    >
      <rect width="800" height="480" fill="#1a0e05" />
      <path d="M520 0c40 80 70 150 60 230s-60 160-40 250" fill="none" stroke="#2b1b0c" strokeWidth="46" />
      {[
        [40, 40, 180, 120], [250, 40, 200, 120], [40, 200, 180, 110], [250, 200, 200, 110],
        [40, 350, 180, 90], [250, 350, 200, 90], [620, 60, 140, 150], [620, 260, 140, 170],
      ].map(([x, y, w, h]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="6" fill="#241508" />
      ))}
      <g stroke="#8a5a22" strokeOpacity="0.55" strokeWidth="3" fill="none">
        <path d="M0 180H800" /><path d="M0 330H800" /><path d="M235 0V480" /><path d="M470 0V480" />
      </g>
      <g fill="#f3e6cf" fillOpacity="0.8" style={{ fontFamily: 'var(--font-sans), sans-serif' }} fontSize="14" letterSpacing="1.5">
        <text x="262" y="172">{T('PHỐ HÀNG BỒ')}</text>
        <text x="48" y="322">{T('PHỐ HÀNG BẠC')}</text>
        <text x="548" y="120" fontSize="13">{T('HỒ HOÀN KIẾM')}</text>
      </g>
      <g transform="translate(350 255)">
        <circle r="34" fill="#ffcf86" fillOpacity="0.18" />
        <path d="M0 0C-14-18-18-26-18-34a18 18 0 0 1 36 0c0 8-4 16-18 34z" fill="#ffcf86" />
        <circle cy="-34" r="7" fill="#050403" />
      </g>
      <text x="396" y="262" fontSize="22" letterSpacing="4" fill="#ffcf86" style={{ fontFamily: 'var(--font-serif), serif' }}>{T('MẶT B')}</text>
      <text x="396" y="286" fontSize="14" fill="#f3e6cf" style={{ fontFamily: 'var(--font-sans), sans-serif' }}>{T('27 Hàng Bồ, Hoàn Kiếm')}</text>
    </svg>
  );
}
