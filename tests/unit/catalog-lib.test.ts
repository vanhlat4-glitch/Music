import { describe, it, expect } from 'vitest';
import {
  getCatalog, getAlbum, getArtist, getAlbumsByArtist, getRelated,
  filterAlbums, sortAlbums,
} from '@/lib/catalog';

const all = getCatalog().albums;

describe('lookups', () => {
  it('getCatalog returns 24 albums', () => expect(all).toHaveLength(24));
  it('getAlbum / getArtist', () => {
    expect(getAlbum('link-hoang-thuy-linh')?.title).toBe('LINK');
    expect(getAlbum('nope')).toBeUndefined();
    const a = getArtist(getAlbum('link-hoang-thuy-linh')!.artistSlug);
    expect(a?.name).toBe('Hoàng Thùy Linh');
    expect(getArtist('nope')).toBeUndefined();
  });
  it('getAlbumsByArtist', () => {
    const slug = getAlbum('spiritual-state-nujabes')!.artistSlug;
    expect(getAlbumsByArtist(slug).map((a) => a.slug).sort()).toEqual(
      ['other-side-of-phase-nujabes', 'spiritual-state-nujabes'],
    );
    expect(getAlbumsByArtist('nope')).toEqual([]);
  });
});

describe('getRelated', () => {
  it('excludes itself, caps at n, same artist first then same genre', () => {
    const a = getAlbum('spiritual-state-nujabes')!;
    const rel = getRelated(a);
    expect(rel.length).toBeLessThanOrEqual(4);
    expect(rel.find((x) => x.slug === a.slug)).toBeUndefined();
    expect(rel[0].slug).toBe('other-side-of-phase-nujabes');
    expect(rel[1].genre).toBe(a.genre);
    expect(getRelated(a, 2)).toHaveLength(2);
  });
});

describe('filterAlbums', () => {
  it('q is diacritic-insensitive on artist', () => {
    const r = filterAlbums(all, { q: 'hoang thuy linh' });
    expect(r.map((a) => a.slug)).toContain('link-hoang-thuy-linh');
  });
  it('q matches title without diacritics', () => {
    const r = filterAlbums(all, { q: 'dua nhau di tron' });
    expect(r.map((a) => a.slug)).toEqual(['dua-nhau-di-tron-chill']);
  });
  it('q matches track titles', () => {
    const r = filterAlbums(all, { q: 'rolling in the deep' });
    expect(r.map((a) => a.slug)).toContain('21-adele');
    const r2 = filterAlbums(all, { q: 'so what' });
    expect(r2.map((a) => a.slug)).toContain('kind-of-blue-miles-davis');
  });
  it('genres', () => {
    expect(filterAlbums(all, { genres: ['jazz'] })).toHaveLength(3);
    expect(filterAlbums(all, { genres: ['jazz', 'rock'] })).toHaveLength(6);
  });
  it('formats and region', () => {
    expect(filterAlbums(all, { formats: ['SINGLE7'] }).every((a) => a.format === 'SINGLE7')).toBe(true);
    expect(filterAlbums(all, { region: 'vn' }).every((a) => a.region === 'vn')).toBe(true);
    expect(filterAlbums(all, { region: 'vn' }).length).toBeGreaterThan(0);
  });
  it('price bounds are inclusive', () => {
    const r = filterAlbums(all, { priceMin: 520000, priceMax: 590000 });
    expect(r.map((a) => a.priceVnd).sort()).toEqual([520000, 590000]);
  });
  it('empty filter returns everything, no mutation', () => {
    const copy = [...all];
    expect(filterAlbums(all, {})).toHaveLength(24);
    expect(all).toEqual(copy);
  });
});

describe('sortAlbums', () => {
  it('price-asc ascending and does not mutate', () => {
    const before = all.map((a) => a.slug);
    const s = sortAlbums(all, 'price-asc');
    for (let i = 1; i < s.length; i++) expect(s[i].priceVnd).toBeGreaterThanOrEqual(s[i - 1].priceVnd);
    expect(all.map((a) => a.slug)).toEqual(before);
  });
  it('price-desc, newest, name, featured', () => {
    const d = sortAlbums(all, 'price-desc');
    expect(d[0].priceVnd).toBeGreaterThanOrEqual(d[1].priceVnd);
    const n = sortAlbums(all, 'newest');
    expect(n[0].year).toBeGreaterThanOrEqual(n[1].year);
    const nm = sortAlbums(all, 'name');
    expect(nm[0].title.localeCompare(nm[1].title, 'vi')).toBeLessThanOrEqual(0);
    const f = sortAlbums(all, 'featured');
    expect(f[0].isFeatured).toBe(true);
    expect(f.findIndex((a) => !a.isFeatured)).toBeGreaterThan(0);
  });
});
