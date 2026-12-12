import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getAlbum, getArtist, getCatalog, getRelated } from '@/lib/catalog';
import type { Album } from '@/lib/types';
import AlbumCard from '@/components/shop/AlbumCard';
import ProductInfo from '@/components/shop/ProductInfo';
import Tracklist from '@/components/shop/Tracklist';
import ProductGallery from '@/components/product/ProductGallery';
import AlbumReviews from '@/components/product/AlbumReviews';

export function generateStaticParams() {
  return getCatalog().albums.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<'/dia/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const album = getAlbum(slug);
  return { title: album ? `${album.title} — ${album.artistName} — Mặt B` : 'Không tìm thấy — Mặt B' };
}

/** 4 gợi ý: cùng nghệ sĩ, cùng thể loại, rồi bổ sung đĩa nổi bật cho đủ số lượng. */
function suggestions(album: Album, n = 4): Album[] {
  const picked = getRelated(album, n);
  if (picked.length >= n) return picked;
  const used = new Set([album.slug, ...picked.map((a) => a.slug)]);
  const filler = [...getCatalog().albums]
    .filter((a) => !used.has(a.slug))
    .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  return [...picked, ...filler].slice(0, n);
}

export default function ProductPage({ params }: PageProps<'/dia/[slug]'>) {
  return (
    <Suspense fallback={<p className="px-6 py-16 text-cream/80 md:px-12">Đang tải đĩa…</p>}>
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({ params }: { params: PageProps<'/dia/[slug]'>['params'] }) {
  const { slug } = await params;
  const album = getAlbum(slug);
  if (!album) notFound();
  const artist = getArtist(album.artistSlug);
  const genre = getCatalog().genres.find((g) => g.slug === album.genre);

  const shots = [
    { src: album.coverSrc, alt: `Bìa đĩa ${album.title} — ${album.artistName}`, label: 'Xem bìa trước' },
    ...(artist?.photoSrc
      ? [{ src: artist.photoSrc, alt: `Ảnh nghệ sĩ ${artist.name}`, label: `Xem ảnh nghệ sĩ ${artist.name}` }]
      : []),
  ];
  const related = suggestions(album);

  return (
    <div className="mx-auto w-full max-w-7xl px-6 pb-16 md:px-12">
      <nav aria-label="Breadcrumb" className="py-4 text-sm text-cream/70">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <li><Link href="/" prefetch={false} className="hover:text-gold">Trang chủ</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href="/cua-hang" className="hover:text-gold">Cửa hàng</Link></li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={`/cua-hang?the-loai=${album.genre}`} className="hover:text-gold">
              {genre?.name ?? album.genre}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-cream">{album.title}</li>
        </ol>
      </nav>

      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
        <ProductGallery key={album.slug} shots={shots} className="max-lg:order-2 lg:col-start-1 lg:row-span-2 lg:row-start-1" />
        <ProductInfo album={album} />
      </div>

      <div className="mt-14 max-w-3xl">
        <Tracklist album={album} />
      </div>

      <AlbumReviews albumSlug={album.slug} albumTitle={album.title} />

      <section aria-labelledby="related-heading" className="mt-16">
        <h2 id="related-heading" className="mb-6 font-serif text-2xl text-cream">Có thể bạn cũng thích</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {related.map((a) => (
            <AlbumCard key={a.slug} album={a} />
          ))}
        </div>
      </section>
    </div>
  );
}
