import data from '@/data/catalog.json';
import type { Album, Artist, Catalog, Format, GenreSlug } from './types';
import { normalizeVi } from './text';

const catalog = data as unknown as Catalog;

export function getCatalog(): Catalog {
  return catalog;
}
export function getAlbum(slug: string): Album | undefined {
  return catalog.albums.find((a) => a.slug === slug);
}
export function getArtist(slug: string): Artist | undefined {
  return catalog.artists.find((a) => a.slug === slug);
}
export function getAlbumsByArtist(slug: string): Album[] {
  return catalog.albums.filter((a) => a.artistSlug === slug);
}
export function getRelated(album: Album, n = 4): Album[] {
  const others = catalog.albums.filter((a) => a.slug !== album.slug);
  const sameArtist = others.filter((a) => a.artistSlug === album.artistSlug);
  const sameGenre = others.filter(
    (a) => a.artistSlug !== album.artistSlug && a.genre === album.genre,
  );
  return [...sameArtist, ...sameGenre].slice(0, n);
}

export interface AlbumFilter {
  q?: string;
  genres?: GenreSlug[];
  formats?: Format[];
  priceMin?: number;
  priceMax?: number;
  region?: 'vn' | 'intl';
}
export type AlbumSort = 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'name';

export function filterAlbums(albums: Album[], f: AlbumFilter): Album[] {
  const q = f.q ? normalizeVi(f.q) : '';
  return albums.filter((a) => {
    if (f.genres?.length && !f.genres.includes(a.genre)) return false;
    if (f.formats?.length && !f.formats.includes(a.format)) return false;
    if (f.region && a.region !== f.region) return false;
    if (f.priceMin !== undefined && a.priceVnd < f.priceMin) return false;
    if (f.priceMax !== undefined && a.priceVnd > f.priceMax) return false;
    if (q) {
      const hay = normalizeVi(
        [a.title, a.artistName, ...a.tracks.map((t) => t.title)].join(' '),
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function sortAlbums(albums: Album[], s: AlbumSort): Album[] {
  const copy = [...albums];
  switch (s) {
    case 'price-asc':
      return copy.sort((a, b) => a.priceVnd - b.priceVnd);
    case 'price-desc':
      return copy.sort((a, b) => b.priceVnd - a.priceVnd);
    case 'newest':
      return copy.sort((a, b) => b.year - a.year);
    case 'name':
      return copy.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
    case 'featured':
    default:
      return copy.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  }
}
