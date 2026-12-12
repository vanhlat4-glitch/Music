'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatVnd } from '@/lib/format';
import { useHydrated } from '@/hooks/useHydrated';
import { useL } from '@/hooks/useLocale';
import { useCart } from '@/store/cart';
import { notifyCartAdd } from '@/store/toast';
import { useSeller } from '@/store/seller';

export default function CommunityListingsShelf() {
  const router = useRouter();
  const hydrated = useHydrated();
  const l = useL();
  const listings = useSeller((s) => s.listings);
  const addItem = useCart((s) => s.addItem);

  const approved = hydrated ? listings.filter((x) => x.status === 'approved' && x.stock > 0) : [];

  return (
    <section
      id="ky-gui"
      aria-labelledby="community-shelf-heading"
      className="mt-16 border-t border-amber/35 pt-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-serif text-xs tracking-[0.28em] text-gold uppercase">
            {l('Kệ ký gửi cộng đồng', 'Community Consignment Shelf')}
          </p>
          <h2 id="community-shelf-heading" className="mt-1 font-serif text-2xl text-cream md:text-3xl">
            {l('Đĩa sưu tầm từ người chơi & đối tác', 'Collector & Partner Pressings')}
          </h2>
          <p className="mt-1 text-sm text-cream/75">
            {l(
              'Mọi đĩa ký gửi đều đã được quản trị viên Mặt B kiểm duyệt trước khi mở bán.',
              'Every consignment record is reviewed by Mặt B moderators before going live.',
            )}
          </p>
        </div>
        <Link
          href="/ban-dia"
          className="rounded-sm border border-gold/70 bg-umber/60 px-4 py-2 font-serif text-xs tracking-[0.14em] text-gold uppercase transition-colors hover:bg-gold hover:text-ink"
        >
          {l('Bạn muốn bán đĩa? Mở Kênh người bán →', 'Sell your vinyl →')}
        </Link>
      </div>

      {approved.length === 0 ? (
        <p className="mt-6 rounded-md border border-amber/30 bg-umber/40 px-5 py-8 text-sm text-cream/75">
          {l(
            'Hiện chưa có đĩa ký gửi nào đang mở bán. Hãy trở thành người đầu tiên đăng bán tại Kênh người bán.',
            'No approved consignment records yet. Be the first to list a vinyl in the Seller Portal.',
          )}
        </p>
      ) : (
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {approved.map((item) => (
            <li key={item.id} className="flex flex-col overflow-hidden rounded-md border border-amber/40 bg-umber/60">
              <div className="relative aspect-[16/10] w-full bg-ink">
                <Image src={item.coverSrc} alt={item.title} fill sizes="(min-width: 1024px) 30vw, 90vw" className="object-cover" />
                <span className="absolute left-3 top-3 rounded-full border border-gold/60 bg-ink/85 px-2.5 py-0.5 text-[11px] font-medium text-gold">
                  {l('Đã kiểm duyệt', 'Verified')} · {item.sellerCity}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="text-xs text-cream/65">
                  {l('Người bán:', 'Seller:')} <span className="text-gold">{item.sellerName}</span>
                </p>
                <h3 className="mt-1 font-serif text-lg leading-snug text-cream">{item.title}</h3>
                <p className="text-xs text-cream/75">
                  {item.artistName} · {item.format} · {item.year}
                </p>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-cream/80">{item.description}</p>
                <p className="mt-2 text-xs text-cream/65">
                  {item.condition} · {l(`Còn ${item.stock} đĩa`, `${item.stock} left`)}
                </p>
                <div className="mt-auto pt-4">
                  <p className="font-serif text-xl text-gold">{formatVnd(item.priceVnd)}</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        addItem(item.slug, 1);
                        notifyCartAdd(item.title);
                      }}
                      className="flex-1 rounded-sm border border-gold/70 px-3 py-2 text-xs font-medium text-gold transition-colors hover:bg-gold hover:text-ink"
                    >
                      {l('Thêm vào giỏ', 'Add to cart')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        addItem(item.slug, 1);
                        router.push('/thanh-toan');
                      }}
                      className="flex-1 rounded-sm bg-gold px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-cream"
                    >
                      {l('Mua ngay', 'Buy now')}
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
