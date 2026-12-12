import Image from 'next/image';
import type { Artist } from '@/lib/types';

/** Ảnh nghệ sĩ; chưa có ảnh thì hiện chữ cái đầu trên nền tối. `sizes` do nơi dùng quyết định. */
export default function ArtistPhoto({
  artist, sizes, preload = false,
}: { artist: Artist; sizes: string; preload?: boolean }) {
  if (!artist.photoSrc) {
    return (
      <div
        role="img"
        aria-label={`Chưa có ảnh nghệ sĩ ${artist.name}`}
        className="flex h-full w-full items-center justify-center bg-umber font-serif text-6xl text-gold/80"
      >
        {artist.name.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  return (
    <Image
      src={artist.photoSrc}
      alt={`Ảnh nghệ sĩ ${artist.name}`}
      fill
      sizes={sizes}
      preload={preload}
      loading={preload ? 'eager' : undefined}
      className="object-cover"
    />
  );
}
