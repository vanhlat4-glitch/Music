import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Album, Format, GenreSlug } from '@/lib/types';
import { detectContentFlags } from './moderation';

export type ListingStatus = 'pending' | 'approved' | 'rejected' | 'paused';

export interface SellerProfile {
  shopName: string;
  phone: string;
  city: string;
  bio: string;
}

export interface SellerListing {
  id: string;
  slug: string;
  sellerName: string;
  sellerPhone: string;
  sellerCity: string;
  title: string;
  artistName: string;
  genre: GenreSlug;
  format: Format;
  rpm: 33 | 45;
  year: number;
  condition: string;
  priceVnd: number;
  stock: number;
  coverSrc: string;
  description: string;
  createdAt: string;
  status: ListingStatus;
  autoFlags: string[];
  adminNote?: string;
}

export const SELLER_COVER_PRESETS = [
  { label: 'Bìa Jazz Đêm Vàng', src: '/covers/kind-of-blue.jpg' },
  { label: 'Bìa V-Pop Đương Đại', src: '/covers/link-hoang-thuy-linh.jpg' },
  { label: 'Bìa Việt Nam Xưa', src: '/covers/bao-tang-cua-nuoi-tiec.jpg' },
  { label: 'Bìa Cổ Điển / Rock', src: '/covers/abbey-road.jpg' },
] as const;

const INITIAL_LISTINGS: SellerListing[] = [
  {
    id: 'sell-seed-1',
    slug: 'ky-gui-kind-of-blue-1959-mono',
    sellerName: 'Tủ Đĩa Phố Cổ',
    sellerPhone: '0912345888',
    sellerCity: 'Hà Nội',
    title: 'Kind Of Blue (Bản sưu tầm Mono)',
    artistName: 'Miles Davis',
    genre: 'jazz',
    format: 'LP12',
    rpm: 33,
    year: 1959,
    condition: 'Like New (NM-) · Kèm túi chống tĩnh điện',
    priceVnd: 1450000,
    stock: 2,
    coverSrc: '/covers/kind-of-blue.jpg',
    description: 'Bản ép sưu tầm giữ gìn kỹ, mặt đĩa sạch không nổ lách tách, bìa còn vuông góc.',
    createdAt: '2026-12-10T09:15:00.000Z',
    status: 'approved',
    autoFlags: [],
    adminNote: 'Đã kiểm định tình trạng đĩa và duyệt lên kệ cộng đồng.',
  },
  {
    id: 'sell-seed-2',
    slug: 'ky-gui-abbey-road-japan-obi',
    sellerName: 'Kho Vinyl Sài Gòn',
    sellerPhone: '0987654321',
    sellerCity: 'TP. Hồ Chí Minh',
    title: 'Abbey Road (Japan Press kèm OBI)',
    artistName: 'The Beatles',
    genre: 'rock',
    format: 'LP12',
    rpm: 33,
    year: 1969,
    condition: 'VG+ · Có dải OBI tiếng Nhật',
    priceVnd: 1890000,
    stock: 1,
    coverSrc: '/covers/abbey-road.jpg',
    description: 'Đĩa nhập Nhật kèm tờ lời và dải OBI gốc, âm trường rộng, phù hợp người chơi sưu tầm.',
    createdAt: '2026-12-11T15:30:00.000Z',
    status: 'pending',
    autoFlags: [],
  },
];

export function listingToAlbum(l: SellerListing): Album {
  return {
    slug: l.slug,
    title: l.title,
    artistSlug: 'ky-gui',
    artistName: `${l.artistName} · ${l.sellerName}`,
    genre: l.genre,
    format: l.format,
    discs: 1,
    rpm: l.rpm,
    year: l.year,
    label: `Ký gửi · ${l.sellerName}`,
    country: l.sellerCity,
    catalogNo: `KG-${l.id.slice(-5).toUpperCase()}`,
    condition: l.condition,
    priceVnd: l.priceVnd,
    stock: l.stock,
    coverSrc: l.coverSrc || '/covers/kind-of-blue.jpg',
    accentColor: '#ffcf86',
    description: l.description,
    tracks: [],
    region: 'vn',
    itunesCollectionId: null,
    isFeatured: false,
  };
}

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

interface SellerState {
  profile: SellerProfile;
  listings: SellerListing[];
  saveProfile: (profile: SellerProfile) => void;
  createListing: (input: {
    title: string;
    artistName: string;
    genre: GenreSlug;
    format: Format;
    rpm: 33 | 45;
    year: number;
    condition: string;
    priceVnd: number;
    stock: number;
    coverSrc: string;
    description: string;
    sellerName?: string;
    sellerPhone?: string;
    sellerCity?: string;
  }) => SellerListing;
  updateListing: (id: string, patch: Partial<Pick<SellerListing, 'priceVnd' | 'stock' | 'condition' | 'description'>>) => void;
  togglePause: (id: string) => void;
  deleteListing: (id: string) => void;
  moderateListing: (id: string, status: ListingStatus, adminNote?: string) => void;
}

const DEFAULT_PROFILE: SellerProfile = {
  shopName: '',
  phone: '',
  city: 'Hà Nội',
  bio: '',
};

export const useSeller = create<SellerState>()(
  persist(
    (set, get) => ({
      profile: DEFAULT_PROFILE,
      listings: INITIAL_LISTINGS,

      saveProfile: (profile) =>
        set({
          profile: {
            shopName: profile.shopName.trim(),
            phone: profile.phone.trim(),
            city: profile.city.trim() || 'Hà Nội',
            bio: profile.bio.trim(),
          },
        }),

      createListing: (input) => {
        const prof = get().profile;
        const id = `sell-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const base = slugify(input.title) || 'dia-ky-gui';
        const slug = `ky-gui-${base}-${id.slice(-4)}`;
        const flags = detectContentFlags(`${input.title} ${input.artistName} ${input.description}`);
        const item: SellerListing = {
          id,
          slug,
          sellerName: (input.sellerName || prof.shopName || 'Người bán cộng đồng').trim(),
          sellerPhone: (input.sellerPhone || prof.phone || '').trim(),
          sellerCity: (input.sellerCity || prof.city || 'Hà Nội').trim(),
          title: input.title.trim(),
          artistName: input.artistName.trim(),
          genre: input.genre,
          format: input.format,
          rpm: input.rpm,
          year: Math.min(2030, Math.max(1950, Math.round(input.year || 2024))),
          condition: input.condition.trim() || 'Like New (NM)',
          priceVnd: Math.max(50_000, Math.round(input.priceVnd)),
          stock: Math.max(1, Math.round(input.stock)),
          coverSrc: input.coverSrc.trim() || '/covers/kind-of-blue.jpg',
          description: input.description.trim(),
          createdAt: new Date().toISOString(),
          status: 'pending',
          autoFlags: flags,
        };
        set({ listings: [item, ...get().listings] });
        return item;
      },

      updateListing: (id, patch) =>
        set({
          listings: get().listings.map((l) => (l.id === id ? { ...l, ...patch } : l)),
        }),

      togglePause: (id) =>
        set({
          listings: get().listings.map((l) => {
            if (l.id !== id) return l;
            if (l.status === 'approved') return { ...l, status: 'paused' };
            if (l.status === 'paused') return { ...l, status: 'approved' };
            return l;
          }),
        }),

      deleteListing: (id) =>
        set({ listings: get().listings.filter((l) => l.id !== id) }),

      moderateListing: (id, status, adminNote) =>
        set({
          listings: get().listings.map((l) =>
            l.id === id ? { ...l, status, ...(adminNote !== undefined ? { adminNote } : {}) } : l,
          ),
        }),
    }),
    {
      name: 'matb-seller',
      skipHydration: true,
      partialize: (s) => ({ profile: s.profile, listings: s.listings }),
    },
  ),
);

/** Tra đĩa từ cả danh mục chính lẫn đĩa ký gửi đã được Admin duyệt. */
export function resolveApprovedSellerAlbum(slug: string): Album | undefined {
  const found = useSeller.getState().listings.find((l) => l.slug === slug && l.status === 'approved');
  return found ? listingToAlbum(found) : undefined;
}
