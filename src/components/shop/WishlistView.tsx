'use client';

import Link from 'next/link';
import { useWishlist } from '@/store/wishlist';
import { useHydrated } from '@/hooks/useHydrated';
import { getAlbum } from '@/lib/catalog';
import type { Album } from '@/lib/types';
import AlbumCard from './AlbumCard';

export default function WishlistView() {
  const hydrated = useHydrated();
  const slugs = useWishlist((s) => s.slugs);

  if (!hydrated) return <p className="text-cream/80">Đang tải danh sách yêu thích…</p>;

  const albums = slugs.map((s) => getAlbum(s)).filter((a): a is Album => !!a);
  if (albums.length === 0) {
    return (
      <div className="rounded-md border border-amber/40 bg-umber/50 px-6 py-14 text-center">
        <p className="font-serif text-xl text-cream">Chưa có đĩa yêu thích</p>
        <p className="mt-2 text-sm text-cream/75">Bấm biểu tượng trái tim trên bìa đĩa để lưu lại những tấm đĩa bạn muốn nghe sau.</p>
        <Link href="/cua-hang" className="mt-5 inline-block rounded-sm bg-gold px-5 py-2.5 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream">
          Khám phá cửa hàng
        </Link>
      </div>
    );
  }
  return (
    <>
      <p className="mb-4 text-sm text-cream/75" role="status">{albums.length} đĩa trong danh sách yêu thích</p>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {albums.map((a) => (
          <AlbumCard key={a.slug} album={a} />
        ))}
      </div>
    </>
  );
}
