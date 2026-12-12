export type GenreSlug =
  | 'v-pop'
  | 'viet-nam-xua'
  | 'us-uk-pop'
  | 'rock'
  | 'jazz'
  | 'lofi-chill'
  | 'khong-loi-co-dien'
  | 'chau-a-the-gioi';
export type Format = 'LP12' | 'SINGLE7';
export interface Genre { slug: GenreSlug; name: string; tagline: string }
export interface Track { no: number; side: 'A' | 'B'; title: string; durationMs: number; previewSrc: string | null }
export interface Artist { slug: string; name: string; photoSrc: string | null; bio: string; country: string }
export interface Album {
  slug: string; title: string; artistSlug: string; artistName: string; genre: GenreSlug;
  format: Format; discs: number; rpm: 33 | 45; year: number; label: string; country: string;
  catalogNo: string; condition: string; priceVnd: number; stock: number;
  coverSrc: string; accentColor: string; description: string; tracks: Track[];
  region: 'vn' | 'intl'; itunesCollectionId: number | null; isFeatured: boolean;
}
export interface Catalog { genres: Genre[]; albums: Album[]; artists: Artist[] }

export interface CustomerInfo {
  fullName: string; phone: string; email: string; province: string; district: string; address: string; note: string;
}
export type ShippingMethod = 'standard' | 'express';
export type OrderStatus = 'processing' | 'confirmed' | 'shipping' | 'completed' | 'cancelled';

export interface Order {
  code: string;
  createdAt: string;
  lines: { slug: string; qty: number; price: number }[];
  customer: CustomerInfo;
  shipping: ShippingMethod;
  payment: 'cod' | 'qr';
  totals: { subtotal: number; shipping: number; total: number };
  status?: OrderStatus;
  adminNote?: string;
}
