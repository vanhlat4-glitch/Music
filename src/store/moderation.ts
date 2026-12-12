import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ReviewStatus = 'pending' | 'approved' | 'rejected' | 'flagged';
export type ContactStatus = 'new' | 'read' | 'replied' | 'spam';

export interface AlbumReview {
  id: string;
  albumSlug: string;
  albumTitle: string;
  authorName: string;
  rating: number; // 1..5
  content: string;
  createdAt: string;
  status: ReviewStatus;
  autoFlags: string[];
  moderatedAt?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
  status: ContactStatus;
  adminNote?: string;
}

export interface NewsletterSub {
  email: string;
  subscribedAt: string;
  status: 'active' | 'unsubscribed';
}

export interface AlbumOverride {
  stock?: number;
  priceVnd?: number;
  hidden?: boolean;
  isFeatured?: boolean;
}

export interface ModerationActionLog {
  id: string;
  at: string;
  target: string;
  action: string;
}

const SPAM_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /https?:\/\/|www\.|\.(xyz|top|click|bet)\b/i, label: 'Chứa liên kết ngoài' },
  { re: /\b(casino|cá cược|nhà cái|vay vốn|kiếm tiền nhanh|bấm vào đây|telegram)\b/i, label: 'Từ khóa nghi ngờ spam' },
  { re: /(.)\1{6,}/, label: 'Lặp ký tự bất thường' },
];

/** Tự động quét dấu hiệu spam / liên kết lạ trước khi đưa vào hàng chờ kiểm duyệt. */
export function detectContentFlags(text: string): string[] {
  const flags: string[] = [];
  for (const p of SPAM_PATTERNS) {
    if (p.re.test(text)) flags.push(p.label);
  }
  const letters = text.replace(/[^A-Za-zÀ-ỹ]/g, '');
  if (letters.length >= 20) {
    const upper = letters.replace(/[^A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ]/g, '');
    if (upper.length / letters.length > 0.75) flags.push('Viết hoa bất thường');
  }
  return flags;
}

const INITIAL_REVIEWS: AlbumReview[] = [
  {
    id: 'rev-seed-1',
    albumSlug: 'link-hoang-thuy-linh',
    albumTitle: 'LINK',
    authorName: 'Minh Khôi',
    rating: 5,
    content: 'Bản ép 180g rất phẳng, tiếng bass ấm và dày, đóng gói hai lớp bìa chống cong cẩn thận.',
    createdAt: '2026-12-08T10:20:00.000Z',
    status: 'approved',
    autoFlags: [],
    moderatedAt: '2026-12-08T11:00:00.000Z',
  },
  {
    id: 'rev-seed-2',
    albumSlug: 'bao-tang-cua-nuoi-tiec',
    albumTitle: 'Bảo Tàng Của Nuối Tiếc',
    authorName: 'Lan Anh',
    rating: 5,
    content: 'Nghe thử Mặt B rồi mới quyết định đặt, nhận đĩa đúng mô tả nguyên seal. Sẽ ủng hộ tiệm thêm.',
    createdAt: '2026-12-10T14:15:00.000Z',
    status: 'pending',
    autoFlags: [],
  },
  {
    id: 'rev-seed-3',
    albumSlug: 'link-hoang-thuy-linh',
    albumTitle: 'LINK',
    authorName: 'Khách vãng lai',
    rating: 1,
    content: 'KIẾM TIỀN NHANH MỖI NGÀY BẤM VÀO ĐÂY https://spam-demo.xyz/bonus',
    createdAt: '2026-12-11T08:05:00.000Z',
    status: 'flagged',
    autoFlags: ['Chứa liên kết ngoài', 'Từ khóa nghi ngờ spam', 'Viết hoa bất thường'],
  },
];

const INITIAL_CONTACTS: ContactMessage[] = [
  {
    id: 'msg-seed-1',
    name: 'Trần Quốc Bảo',
    email: 'quocbao.vinyl@example.com',
    message: 'Chào tiệm, cho mình hỏi bản LP nhạc Việt Nam xưa có đợt nhập thêm trong tháng này không ạ?',
    createdAt: '2026-12-11T09:30:00.000Z',
    status: 'new',
  },
  {
    id: 'msg-seed-2',
    name: 'Nguyễn Thu Hà',
    email: 'thuha@example.com',
    message: 'Mình muốn đặt lịch ghé tiệm 27 Hàng Bồ cuối tuần để nghe thử mâm đĩa và chọn quà tặng.',
    createdAt: '2026-12-09T16:40:00.000Z',
    status: 'replied',
    adminNote: 'Đã gửi email xác nhận khung 15:00 thứ Bảy.',
  },
];

const INITIAL_SUBSCRIBERS: NewsletterSub[] = [
  { email: 'nguoinghe.cham@example.com', subscribedAt: '2026-12-05T07:00:00.000Z', status: 'active' },
  { email: 'vinyl.hanoi@example.com', subscribedAt: '2026-12-10T12:10:00.000Z', status: 'active' },
];

interface ModerationState {
  reviews: AlbumReview[];
  contacts: ContactMessage[];
  subscribers: NewsletterSub[];
  catalogOverrides: Record<string, AlbumOverride>;
  actionLogs: ModerationActionLog[];
  submitReview: (input: { albumSlug: string; albumTitle: string; authorName: string; rating: number; content: string }) => AlbumReview;
  moderateReview: (id: string, status: ReviewStatus) => void;
  deleteReview: (id: string) => void;
  addContactMessage: (input: { name: string; email: string; message: string }) => ContactMessage;
  updateContactStatus: (id: string, status: ContactStatus, adminNote?: string) => void;
  deleteContactMessage: (id: string) => void;
  addSubscriber: (email: string) => void;
  toggleSubscriber: (email: string) => void;
  removeSubscriber: (email: string) => void;
  setAlbumOverride: (slug: string, patch: AlbumOverride) => void;
  resetAlbumOverride: (slug: string) => void;
  logAction: (target: string, action: string) => void;
}

const makeId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export const useModeration = create<ModerationState>()(
  persist(
    (set, get) => ({
      reviews: INITIAL_REVIEWS,
      contacts: INITIAL_CONTACTS,
      subscribers: INITIAL_SUBSCRIBERS,
      catalogOverrides: {},
      actionLogs: [],

      logAction: (target, action) => {
        const entry: ModerationActionLog = {
          id: makeId('act'),
          at: new Date().toISOString(),
          target,
          action,
        };
        set({ actionLogs: [entry, ...get().actionLogs].slice(0, 60) });
      },

      submitReview: ({ albumSlug, albumTitle, authorName, rating, content }) => {
        const cleanContent = content.trim();
        const flags = detectContentFlags(cleanContent);
        const item: AlbumReview = {
          id: makeId('rev'),
          albumSlug,
          albumTitle,
          authorName: authorName.trim(),
          rating: Math.min(5, Math.max(1, Math.round(rating))),
          content: cleanContent,
          createdAt: new Date().toISOString(),
          status: flags.length > 0 ? 'flagged' : 'pending',
          autoFlags: flags,
        };
        set({ reviews: [item, ...get().reviews] });
        return item;
      },

      moderateReview: (id, status) => {
        const target = get().reviews.find((r) => r.id === id);
        set({
          reviews: get().reviews.map((r) =>
            r.id === id ? { ...r, status, moderatedAt: new Date().toISOString() } : r,
          ),
        });
        if (target) {
          const labels: Record<ReviewStatus, string> = {
            approved: 'Duyệt hiển thị đánh giá',
            rejected: 'Từ chối đánh giá',
            flagged: 'Gắn cờ cảnh báo đánh giá',
            pending: 'Đưa lại hàng chờ đánh giá',
          };
          get().logAction(`${target.albumTitle} (${target.authorName})`, labels[status]);
        }
      },

      deleteReview: (id) => {
        const target = get().reviews.find((r) => r.id === id);
        set({ reviews: get().reviews.filter((r) => r.id !== id) });
        if (target) get().logAction(`${target.albumTitle} (${target.authorName})`, 'Xóa vĩnh viễn đánh giá');
      },

      addContactMessage: ({ name, email, message }) => {
        const cleanMsg = message.trim();
        const flags = detectContentFlags(cleanMsg);
        const item: ContactMessage = {
          id: makeId('msg'),
          name: name.trim(),
          email: email.trim().toLowerCase(),
          message: cleanMsg,
          createdAt: new Date().toISOString(),
          status: flags.length > 0 ? 'spam' : 'new',
        };
        set({ contacts: [item, ...get().contacts] });
        return item;
      },

      updateContactStatus: (id, status, adminNote) => {
        const target = get().contacts.find((c) => c.id === id);
        set({
          contacts: get().contacts.map((c) =>
            c.id === id ? { ...c, status, ...(adminNote !== undefined ? { adminNote } : {}) } : c,
          ),
        });
        if (target) get().logAction(`Liên hệ: ${target.name}`, `Chuyển trạng thái sang "${status}"`);
      },

      deleteContactMessage: (id) => {
        const target = get().contacts.find((c) => c.id === id);
        set({ contacts: get().contacts.filter((c) => c.id !== id) });
        if (target) get().logAction(`Liên hệ: ${target.name}`, 'Xóa lời nhắn');
      },

      addSubscriber: (email) => {
        const norm = email.trim().toLowerCase();
        if (!norm) return;
        const exists = get().subscribers.find((s) => s.email === norm);
        if (exists) {
          if (exists.status === 'unsubscribed') {
            set({
              subscribers: get().subscribers.map((s) => (s.email === norm ? { ...s, status: 'active' } : s)),
            });
          }
          return;
        }
        set({
          subscribers: [{ email: norm, subscribedAt: new Date().toISOString(), status: 'active' }, ...get().subscribers],
        });
      },

      toggleSubscriber: (email) => {
        set({
          subscribers: get().subscribers.map((s) =>
            s.email === email ? { ...s, status: s.status === 'active' ? 'unsubscribed' : 'active' } : s,
          ),
        });
        get().logAction(email, 'Đổi trạng thái nhận bản tin');
      },

      removeSubscriber: (email) => {
        set({ subscribers: get().subscribers.filter((s) => s.email !== email) });
        get().logAction(email, 'Xóa khỏi danh sách nhận tin');
      },

      setAlbumOverride: (slug, patch) => {
        const prev = get().catalogOverrides[slug] ?? {};
        const next: AlbumOverride = { ...prev, ...patch };
        set({ catalogOverrides: { ...get().catalogOverrides, [slug]: next } });
        get().logAction(`Đĩa: ${slug}`, 'Cập nhật kho / hiển thị');
      },

      resetAlbumOverride: (slug) => {
        const copy = { ...get().catalogOverrides };
        delete copy[slug];
        set({ catalogOverrides: copy });
        get().logAction(`Đĩa: ${slug}`, 'Khôi phục dữ liệu mặc định');
      },
    }),
    {
      name: 'matb-moderation',
      skipHydration: true,
      partialize: (s) => ({
        reviews: s.reviews,
        contacts: s.contacts,
        subscribers: s.subscribers,
        catalogOverrides: s.catalogOverrides,
        actionLogs: s.actionLogs,
      }),
    },
  ),
);
