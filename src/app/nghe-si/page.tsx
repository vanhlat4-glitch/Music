import type { Metadata } from 'next';
import Link from 'next/link';
import { getAlbumsByArtist, getCatalog } from '@/lib/catalog';
import ArtistPhoto from '@/components/artist/ArtistPhoto';
import PageHero from '@/components/layout/PageHero';
import LocaleText from '@/components/layout/LocaleText';

export const metadata: Metadata = { title: 'Nghệ sĩ — Mặt B' };

export default function ArtistsPage() {
  const artists = getCatalog().artists;
  return (
    <>
    <PageHero
      title={<LocaleText vi="NGHỆ SĨ" en="ARTISTS" />}
      subtitle={<LocaleText vi={`${artists.length} nghệ sĩ có đĩa trong tiệm.`} en={`${artists.length} featured artists in our collection.`} />}
    />
    <div className="mx-auto w-full max-w-7xl px-6 pb-16 pt-8 md:px-12">
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {artists.map((a, i) => {
          const n = getAlbumsByArtist(a.slug).length;
          return (
            <li key={a.slug}>
              <Link
                href={`/nghe-si/${a.slug}`}
                className="group block overflow-hidden rounded-md border border-amber/40 bg-umber/60 transition-colors hover:border-gold/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                <div className="relative aspect-[4/5] w-full bg-ink">
                  <ArtistPhoto
                    artist={a}
                    sizes="(min-width: 1280px) 18vw, (min-width: 1024px) 23vw, (min-width: 768px) 30vw, 46vw"
                    preload={i < 4}
                  />
                </div>
                <div className="p-3">
                  <h2 className="font-serif text-base leading-snug text-cream group-hover:text-gold">{a.name}</h2>
                  <p className="mt-1 text-sm text-cream/75">{a.country} · {n} đĩa</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
    </>
  );
}
