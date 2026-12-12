/**
 * Cầu nối cảnh ③ (DOM + gsap) <-> vòng bìa 3D trong Canvas. Là đối tượng thường (không phải React state):
 * gsap tween trực tiếp, FeaturedRing đọc mỗi khung hình.
 */
import { Color, MathUtils, type PointLight } from 'three';
import { getCatalog } from '@/lib/catalog';
import type { Album } from '@/lib/types';

/**
 * Hình học vòng bìa (đơn vị cảnh) dùng chung giữa FeaturedRing (dựng vòng) và HeroScene (đích của đĩa hero ở cuối cảnh ②):
 * một nơi duy nhất để hai bên không lệch nhau.
 */
export const RING = {
  /** Bề ngang nhìn thấy tại z=0 ở khung 16:10: gốc tính tỉ lệ vòng theo khung. */
  REF_W: 7.7,
  /** Chiều cao nhìn thấy tham chiếu của khung (đơn vị cảnh) để chuẩn hoá độ lệch Y. */
  REF_VIS_H: 4.82,
  /** Bán kính đĩa hiển thị. */
  REC: 0.78,
  /** Độ trượt ra của đĩa đang chọn / đĩa đứng yên trong bìa. */
  OUT_SEL: 0.86,
  OUT_IDLE: 0.22,
  /** Độ lệch Y gốc của vòng (trước khi nhân tỉ lệ). */
  Y_OFFSET: -0.32,
} as const;

/** Tỉ lệ vòng theo khung hiện tại (visH = chiều cao nhìn thấy tại z=0, aspect = rộng/cao). */
export function ringScale(visH: number, aspect: number): number {
  return MathUtils.clamp((visH * aspect) / RING.REF_W, 0.5, 1.15);
}
/** Y của gốc vòng khi đã hiện đủ. */
export function ringBaseY(scale: number, visH: number): number {
  return RING.Y_OFFSET * scale * (visH / RING.REF_VIS_H);
}

export const FEATURED: Album[] = getCatalog().albums.filter((a) => a.isFeatured);
/** Màu đèn gốc của sân khấu (vàng ấm). */
export const BASE_LIGHT = '#ffcf86';
/** Tỉ lệ pha màu accent vào đèn (giữ nền ấm, sang). */
export const TINT_MIX = 0.5;

export interface FeaturedBridge {
  /** 0..1: vòng bìa xuất hiện (trồi lên + xoay vào). */
  enter: number;
  /** 0..1: vòng bìa rời đi khi cuộn khỏi cảnh. */
  leave: number;
  /** Vị trí vòng (số thực, đơn vị = số bìa); gsap tween về `index` theo đường ngắn nhất. */
  pos: number;
  /** Album đang chọn. */
  index: number;
  /** true khi người dùng đã cuộn gần cảnh ③: lúc đó mới dựng vòng bìa + tải 6 texture (trang chủ lúc nhàn rỗi không tốn gì). */
  armed: boolean;
  /** Màu đèn hiện tại (đã pha accent), tween 0.6s. */
  tint: Color;
  /** Màu chùm sáng hero: vàng ấm pha dần sang `tint` theo `enter`. */
  heroBeam: { current: Color };
  /** Màu chùm sáng của vòng bìa: `tint` nhân độ hiện (đen = tắt). */
  ringBeam: { current: Color };
  /** Hai đèn điểm của cảnh ③: luôn được dựng trong Rig của sân khấu (cường độ 0) để số đèn không đổi lúc vòng bìa dựng (đổi số đèn = three biên dịch lại mọi shader). Vòng bìa điều khiển cường độ/màu. */
  lights: { key: { current: PointLight | null }; rim: { current: PointLight | null } };
  /**
   * Chọn bìa theo toạ độ màn hình (clientX/Y): trả về chỉ số album bị trúng tia, hoặc null.
   * Do FeaturedRing đăng ký khi đã dựng (canvas nằm dưới các section DOM nên không nhận sự kiện con trỏ trực tiếp).
   */
  pick: ((clientX: number, clientY: number) => number | null) | null;
  listeners: Set<() => void>;
}

export const featuredBridge: FeaturedBridge = {
  enter: 0,
  leave: 0,
  pos: 0,
  index: 0,
  armed: false,
  tint: new Color(BASE_LIGHT),
  heroBeam: { current: new Color(BASE_LIGHT) },
  ringBeam: { current: new Color(0, 0, 0) },
  lights: { key: { current: null }, rim: { current: null } },
  pick: null,
  listeners: new Set(),
};

export function subscribeFeatured(cb: () => void) {
  featuredBridge.listeners.add(cb);
  return () => {
    featuredBridge.listeners.delete(cb);
  };
}
export function getFeaturedIndex() {
  return featuredBridge.index;
}
export function getFeaturedArmed() {
  return featuredBridge.armed;
}
export function armFeatured() {
  if (featuredBridge.armed) return;
  featuredBridge.armed = true;
  featuredBridge.listeners.forEach((l) => l());
}

/**
 * Màu đèn cho một album: accent giữ nguyên sắc độ (không lerp thẳng với vàng vì màu bù như xanh dương sẽ ra xám),
 * chỉ chuẩn hoá độ bão hoà/sáng để không loè. Tỉ lệ pha vào cảnh (TINT_MIX) do độ mờ của lớp loang/cường độ đèn quyết định.
 */
const hsl = { h: 0, s: 0, l: 0 };
export function tintFor(album: Album, out = new Color()): Color {
  out.set(album.accentColor).getHSL(hsl);
  return out.setHSL(hsl.h, MathUtils.clamp(hsl.s, 0.6, 0.95), MathUtils.clamp(hsl.l, 0.5, 0.62));
}

export function setFeaturedIndex(i: number) {
  const n = FEATURED.length;
  const next = ((i % n) + n) % n;
  if (next === featuredBridge.index) return;
  featuredBridge.index = next;
  featuredBridge.listeners.forEach((l) => l());
}

featuredBridge.tint = tintFor(FEATURED[0]);

/** Đưa bridge về trạng thái đầu (mỗi lần trang chủ gắn lại). */
export function resetFeatured() {
  featuredBridge.enter = 0;
  featuredBridge.leave = 0;
  featuredBridge.pos = 0;
  featuredBridge.index = 0;
  featuredBridge.armed = false;
  tintFor(FEATURED[0], featuredBridge.tint);
  featuredBridge.heroBeam.current.set(BASE_LIGHT);
  featuredBridge.ringBeam.current.setRGB(0, 0, 0);
  featuredBridge.listeners.forEach((l) => l());
}
