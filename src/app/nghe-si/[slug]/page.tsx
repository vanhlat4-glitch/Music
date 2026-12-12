import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getAlbumsByArtist, getArtist, getCatalog } from '@/lib/catalog';
import AlbumCard from '@/components/shop/AlbumCard';
import ArtistPhoto from '@/components/artist/ArtistPhoto';

export function generateStaticParams() {
  return getCatalog().artists.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<'/nghe-si/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const artist = getArtist(slug);
  return { title: artist ? `${artist.name} — Nghệ sĩ — Mặt B` : 'Không tìm thấy — Mặt B' };
}

export default function ArtistPage({ params }: PageProps<'/nghe-si/[slug]'>) {
  return (
    <Suspense fallback={<p className="px-6 py-16 text-cream/80 md:px-12">Đang tải nghệ sĩ…</p>}>
      <ArtistContent params={params} />
    </Suspense>
  );
}

async function ArtistContent({ params }: { params: PageProps<'/nghe-si/[slug]'>['params'] }) {
  const { slug } = await params;
  const artist = getArtist(slug);
  if (!artist) notFound();
  const albums = getAlbumsByArtist(artist.slug);

  return (
    <>
      <div className="page-hero">
        <div className="mx-auto w-full max-w-7xl px-6 pb-9 md:px-12">
          <nav aria-label="Breadcrumb" className="py-4 text-sm text-cream/70">
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <li><Link href="/" prefetch={false} className="hover:text-gold">Trang chủ</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/nghe-si" className="hover:text-gold">Nghệ sĩ</Link></li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-cream">{artist.name}</li>
            </ol>
          </nav>

          <div className="grid gap-8 md:grid-cols-[18rem_1fr] md:gap-12">
            <div className="relative aspect-[4/5] w-full max-w-xs overflow-hidden rounded-md border border-amber/40 bg-ink md:max-w-none">
              <ArtistPhoto artist={artist} sizes="(min-width: 768px) 288px, 320px" preload />
            </div>
            <div>
              <h1 className="font-serif text-3xl tracking-[0.08em] text-gold md:text-4xl">{artist.name}</h1>
              <p className="mt-2 font-serif text-xs tracking-[0.3em] text-cream/80 uppercase">{artist.country}</p>
              <p className="mt-6 max-w-2xl leading-relaxed text-cream/90">{artist.bio}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-7xl px-6 pb-16 md:px-12">
      <section aria-labelledby="discography-heading" className="mt-14">
        <h2 id="discography-heading" className="mb-6 border-b border-amber/30 pb-3 font-serif text-xs tracking-[0.3em] text-gold uppercase">
          Đĩa của {artist.name}
        </h2>
        {albums.length === 0 ? (
          <p className="text-cream/80">
            Hiện tiệm chưa có đĩa của nghệ sĩ này. <Link href="/cua-hang" className="text-gold underline underline-offset-4">Xem cửa hàng</Link>
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {albums.map((a) => (
              <AlbumCard key={a.slug} album={a} />
            ))}
          </div>
        )}
      </section>
      </div>
    </>
  );
}
