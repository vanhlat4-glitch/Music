// Builds src/data/catalog.json from iTunes Search API + Wikipedia REST.
// Usage: node scripts/build-catalog.mjs [--cache-audio] [--force]
// Real data: title, artist, year, label (from the copyright line), tracklist, durations, 30s previews,
// cover art, artist photos and (when available) bios.
// INVENTED data (marked below): priceVnd, stock, catalogNo, condition, description, album country,
// fallback bio, discs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const seed = JSON.parse(fs.readFileSync(path.join(root, 'scripts/catalog-seed.json'), 'utf8'));
const CACHE_AUDIO = process.argv.includes('--cache-audio');
const FORCE = process.argv.includes('--force');
const UA = 'MatB-student-project/1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function slugify(s) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function http(url, { json = true, tries = 4 } = {}) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      await sleep(300);
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.status === 404) return null;
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) return null;
      return json ? await res.json() : Buffer.from(await res.arrayBuffer());
    } catch (e) {
      lastErr = e;
      await sleep(1500 * (i + 1));
    }
  }
  console.warn(`  ! failed ${url}: ${lastErr?.message}`);
  return null;
}

async function lookupAlbum(item, retried = false) {
  for (const country of ['vn', 'us']) {
    const j = await http(`https://itunes.apple.com/lookup?id=${item.collectionId}&entity=song&country=${country}`);
    if (j?.results?.length) {
      const album = j.results.find((r) => r.wrapperType === 'collection');
      const songs = j.results.filter((r) => r.wrapperType === 'track' && r.kind === 'song');
      if (album) return { album, songs, country };
    }
  }
  // fall back to a search by query
  for (const country of ['vn', 'us']) {
    const j = await http(`https://itunes.apple.com/search?term=${encodeURIComponent(item.query)}&country=${country}&entity=album&limit=1`);
    const hit = j?.results?.[0];
    if (hit && !retried) return lookupAlbum({ ...item, collectionId: hit.collectionId }, true);
  }
  return null;
}

function labelFromCopyright(c) {
  if (!c) return 'Không rõ';
  return c.replace(/^[℗©]\s*/u, '').replace(/^\d{4}(\s*[,-]\s*\d{4})?\s*/, '').replace(/^\W+/, '').trim() || 'Không rõ';
}

async function saveJpeg(buf, file, size, quality) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(buf).resize(size, size, { fit: 'cover' }).jpeg({ quality, mozjpeg: true }).toFile(file);
}

function hex(n) {
  return n.toString(16).padStart(2, '0');
}

async function wikiArtist(wiki) {
  for (const [lang, titles] of [['vi', wiki?.vi || []], ['en', wiki?.en || []]]) {
    for (const t of titles) {
      const j = await http(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}`);
      if (j && j.type === 'standard') return { lang, ...j };
    }
  }
  return null;
}

function trimBio(s, max = 400) {
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const dot = cut.lastIndexOf('. ');
  return (dot > 150 ? cut.slice(0, dot + 1) : cut.replace(/\s+\S*$/, '') + '…');
}


// Vibrant accent from the already-downloaded cover (offline, no network).
const GOLD = '#c8872b'; // brand fallback for truly monochrome covers
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return [h, s, l];
}
function hslToHex(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => hex(Math.round((v + m) * 255))).join('')}`;
}
async function accentFromCover(file) {
  const { data } = await sharp(file).resize(48, 48, { fit: 'cover' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const buckets = Array.from({ length: 24 }, () => ({ score: 0, n: 0, r: 0, g: 0, b: 0 }));
  let valid = 0;
  for (let i = 0; i < data.length; i += 3) {
    const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
    if (s < 0.25 || l < 0.15 || l > 0.85) continue;
    valid++;
    const k = buckets[Math.floor(h / 15) % 24];
    k.score += s * (1 - Math.abs(l - 0.5) * 1.5); // favour saturated, mid-lightness pixels
    k.n++; k.r += data[i]; k.g += data[i + 1]; k.b += data[i + 2];
  }
  if (valid < data.length / 3 * 0.03) return GOLD;
  const best = buckets.reduce((a, b) => (b.score > a.score ? b : a));
  const [h, s, l] = rgbToHsl(best.r / best.n, best.g / best.n, best.b / best.n);
  return hslToHex(h, Math.max(s, 0.45), Math.min(0.65, Math.max(0.45, l)));
}

const genrePrefix = { 'v-pop': 'VP', 'viet-nam-xua': 'VX', 'us-uk-pop': 'UP', rock: 'RK', jazz: 'JZ', 'lofi-chill': 'LF', 'khong-loi-co-dien': 'CL', 'chau-a-the-gioi': 'AW' };

const albums = [];
const artistMap = new Map();
const counters = {};

for (const item of seed.items) {
  console.log(`> ${item.slug}`);
  const found = await lookupAlbum(item);
  if (!found) throw new Error(`Not found on iTunes: ${item.slug}`);
  const { album, songs } = found;
  const title = item.title || album.collectionName.replace(/\s+-\s+(Single|EP)$/i, '');
  const artistName = item.artistName || album.artistName;
  const artistSlug = slugify(artistName);
  const year = Number(String(album.releaseDate).slice(0, 4));

  // tracks (sorted by disc then track number)
  songs.sort((a, b) => (a.discNumber || 1) - (b.discNumber || 1) || a.trackNumber - b.trackNumber);
  const isSingle = item.format === 'SINGLE7';
  const picked = isSingle ? songs.slice(0, 2) : songs;
  const half = Math.ceil(picked.length / 2);
  const tracks = [];
  for (let i = 0; i < picked.length; i++) {
    const s = picked[i];
    const no = i + 1;
    let previewSrc = s.previewUrl || null;
    if (previewSrc && CACHE_AUDIO) {
      const rel = `/previews/${item.slug}-${no}.m4a`;
      const file = path.join(root, 'public', rel);
      if (FORCE || !fs.existsSync(file)) {
        const buf = await http(previewSrc, { json: false });
        if (buf) {
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, buf);
          previewSrc = rel;
        }
      } else previewSrc = rel;
    }
    tracks.push({
      no,
      side: isSingle ? (i === 0 ? 'A' : 'B') : i < half ? 'A' : 'B',
      title: s.trackName,
      durationMs: s.trackTimeMillis || 0,
      previewSrc,
    });
  }

  // cover
  const coverRel = `/covers/${item.slug}.jpg`;
  const coverFile = path.join(root, 'public', coverRel);
  if (FORCE || !fs.existsSync(coverFile)) {
    const url = album.artworkUrl100.replace('100x100bb', '1200x1200bb');
    const buf = await http(url, { json: false });
    if (!buf) throw new Error(`Cover download failed: ${item.slug}`);
    await saveJpeg(buf, coverFile, 1200, 85);
  }
  const accentColor = await accentFromCover(coverFile); // recomputed on every run from the local cover

  const n = (counters[item.genre] = (counters[item.genre] || 0) + 1);
  albums.push({
    slug: item.slug,
    title,
    artistSlug,
    artistName,
    genre: item.genre,
    format: item.format,
    discs: picked.length > 22 ? 2 : 1, // invented
    rpm: isSingle ? 45 : 33,
    year,
    label: item.label || labelFromCopyright(album.copyright), // seed override when the iTunes copyright line is messy
    country: item.artistCountry, // invented (pressing country)
    catalogNo: `MB-${genrePrefix[item.genre]}-${String(n).padStart(3, '0')}${isSingle ? 'S' : ''}`, // invented
    condition: 'Mới · Nguyên seal', // invented
    priceVnd: item.priceVnd, // invented
    stock: item.stock, // invented
    coverSrc: coverRel,
    accentColor,
    description: item.description, // invented
    tracks,
    region: item.region,
    itunesCollectionId: album.collectionId,
    isFeatured: item.isFeatured,
  });

  // artist (once)
  if (!artistMap.has(artistSlug)) {
    const w = await wikiArtist(item.wiki);
    const photoRel = `/artists/${artistSlug}.jpg`;
    const photoFile = path.join(root, 'public', photoRel);
    let photoSrc = null;
    if (w) {
      if (!FORCE && fs.existsSync(photoFile)) photoSrc = photoRel;
      else {
        const src = w.thumbnail?.source?.replace(/\/(\d+)px-/, '/800px-') || w.originalimage?.source;
        let buf = src ? await http(src, { json: false }) : null;
        if (!buf && w.thumbnail?.source) buf = await http(w.thumbnail.source, { json: false });
        if (buf) {
          await saveJpeg(buf, photoFile, 800, 82);
          photoSrc = photoRel;
        }
      }
    }
    // Bio: Vietnamese Wikipedia extract if available, else hand-written Vietnamese fallback (invented).
    const bio = w?.lang === 'vi' && w.extract ? trimBio(w.extract) : item.bio;
    artistMap.set(artistSlug, { slug: artistSlug, name: artistName, photoSrc, bio, country: item.artistCountry });
    console.log(`  artist ${artistSlug}: wiki=${w ? w.lang : 'none'} photo=${photoSrc ? 'yes' : 'no'}`);
  }
}

const catalog = { genres: seed.genres, albums, artists: [...artistMap.values()] };
fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
fs.writeFileSync(path.join(root, 'src/data/catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
const noPrev = albums.filter((a) => !a.tracks.some((t) => t.previewSrc));
console.log(`Done: ${albums.length} albums, ${catalog.artists.length} artists. No preview: ${noPrev.map((a) => a.slug).join(', ') || 'none'}`);
