import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { Catalog, GenreSlug } from '@/lib/types';

const root = path.resolve(__dirname, '../..');
const file = path.join(root, 'src/data/catalog.json');
const catalog: Catalog = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, 'utf8'))
  : { genres: [], albums: [], artists: [] };

const GENRES: GenreSlug[] = ['v-pop', 'viet-nam-xua', 'us-uk-pop', 'rock', 'jazz', 'lofi-chill', 'khong-loi-co-dien', 'chau-a-the-gioi'];

describe('catalog.json', () => {
  const { albums, artists } = catalog;
  it('has exactly 24 albums', () => expect(albums).toHaveLength(24));
  it('has 3 albums per genre', () => {
    for (const g of GENRES) expect(albums.filter((a) => a.genre === g)).toHaveLength(3);
  });
  it('has 8 genres', () => expect(catalog.genres.map((g) => g.slug).sort()).toEqual([...GENRES].sort()));
  it('has unique slugs', () => expect(new Set(albums.map((a) => a.slug)).size).toBe(albums.length));
  it('has >=4 SINGLE7 and >=14 LP12', () => {
    expect(albums.filter((a) => a.format === 'SINGLE7').length).toBeGreaterThanOrEqual(4);
    expect(albums.filter((a) => a.format === 'LP12').length).toBeGreaterThanOrEqual(14);
  });
  it('prices are in range per format', () => {
    for (const a of albums) {
      const [min, max] = a.format === 'LP12' ? [800000, 1400000] : [450000, 700000];
      expect(a.priceVnd, a.slug).toBeGreaterThanOrEqual(min);
      expect(a.priceVnd, a.slug).toBeLessThanOrEqual(max);
    }
  });
  it('SINGLE7 is 45rpm with 1-2 tracks', () => {
    for (const a of albums.filter((x) => x.format === 'SINGLE7')) {
      expect(a.rpm).toBe(45);
      expect(a.tracks.length).toBeGreaterThanOrEqual(1);
      expect(a.tracks.length).toBeLessThanOrEqual(2);
    }
  });
  it('every cover file exists in public/', () => {
    for (const a of albums) expect(fs.existsSync(path.join(root, 'public', a.coverSrc)), a.slug).toBe(true);
  });
  it('every album has a playable preview', () => {
    for (const a of albums) expect(a.tracks.some((t) => t.previewSrc !== null), a.slug).toBe(true);
  });
  it('accentColor is hex', () => {
    for (const a of albums) expect(a.accentColor).toMatch(/^#[0-9a-f]{6}$/i);
  });
  it('accentColor is vibrant (S >= 0.40, 0.40 <= L <= 0.70)', () => {
    for (const a of albums) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(a.accentColor.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
      const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
      expect(s, `${a.slug} S`).toBeGreaterThanOrEqual(0.4);
      expect(l, `${a.slug} L`).toBeGreaterThanOrEqual(0.4);
      expect(l, `${a.slug} L`).toBeLessThanOrEqual(0.7);
    }
  });
  it('has >=6 vn albums', () => expect(albums.filter((a) => a.region === 'vn').length).toBeGreaterThanOrEqual(6));
  it('every artistSlug exists in artists', () => {
    const s = new Set(artists.map((a) => a.slug));
    for (const a of albums) expect(s.has(a.artistSlug), a.slug).toBe(true);
  });
  it('has exactly 6 featured', () => expect(albums.filter((a) => a.isFeatured)).toHaveLength(6));
});
