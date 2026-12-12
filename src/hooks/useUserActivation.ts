'use client';

import { useSyncExternalStore } from 'react';
import { usePlayer } from '@/store/player';

/**
 * Người dùng đã tương tác (bấm/chạm/gõ phím) ở bất kỳ đâu trên trang chưa? Trình duyệt chỉ cho phát âm thanh sau cử chỉ như vậy
 * (chính sách autoplay), nên cảnh Đĩa nổi bật chỉ tự phát nhạc khi giá trị này là true.
 *
 * Cử chỉ ĐẦU TIÊN gọi `usePlayer.prime()` ngay trong handler (tạo/resume AudioContext + mở khóa phần tử audio cho Safari),
 * để lệnh `play()` sau đó (khi cuộn tới cảnh, đổi đĩa) không còn phụ thuộc vào cử chỉ. Một listener dùng chung cho cả trang
 * (module-level), tự gỡ sau cử chỉ kích hoạt thật sự (pointerup của cảm ứng / keydown), không phải mỗi component một cái.
 * Dùng `navigator.userActivation.hasBeenActive` khi có (đã tương tác ở trang trước / trước khi nút này gắn).
 */
let activated = false;
let attached = false;
const listeners = new Set<() => void>();
const EVENTS = ['pointerdown', 'pointerup', 'pointercancel', 'click', 'touchstart', 'touchmove', 'touchend', 'keydown'] as const;
const TAP_SLOP = 10; // px: chạm di chuyển quá ngưỡng này là cú vuốt/cuộn, không phải chạm
// Các phím này không được trình duyệt tính là kích hoạt người dùng.
const NON_ACTIVATING_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'Escape', 'CapsLock', 'ContextMenu']);

function nativeActive(): boolean {
  return typeof navigator !== 'undefined' && !!(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;
}

function detach() {
  if (!attached) return;
  attached = false;
  for (const t of EVENTS) window.removeEventListener(t, onGesture, true);
}

/**
 * Chỉ các sự kiện mà trình duyệt thật sự coi là kích hoạt người dùng:
 * chuột -> pointerdown; cảm ứng/bút -> pointerup (pointerdown mở đầu một cú vuốt cuộn rồi bị pointercancel thì KHÔNG phải kích hoạt);
 * phím không phải bổ trợ; `click` / `touchend` (WebKit mở khóa media ở đây).
 */
// Theo dõi cử chỉ chạm hiện tại: cú vuốt cuộn vẫn bắn touchend (kể cả sau pointercancel) nhưng KHÔNG phải kích hoạt người dùng.
let touchOk = true;
let touchStart: { x: number; y: number } | null = null;
function trackTouch(e: Event) {
  if (e.type === 'touchstart' || (e.type === 'pointerdown' && (e as PointerEvent).pointerType === 'touch')) {
    touchOk = true;
    const t = (e as TouchEvent).touches?.[0] ?? (e as PointerEvent);
    touchStart = typeof t.clientX === 'number' ? { x: t.clientX, y: t.clientY } : null;
  } else if (e.type === 'pointercancel') {
    touchOk = false;
  } else if (e.type === 'touchmove' && touchStart) {
    const t = (e as TouchEvent).touches?.[0];
    if (t && Math.hypot(t.clientX - touchStart.x, t.clientY - touchStart.y) > TAP_SLOP) touchOk = false;
  }
}

function isActivating(e: Event): boolean {
  switch (e.type) {
    case 'pointerdown': {
      const t = (e as PointerEvent).pointerType;
      return t !== 'touch' && t !== 'pen';
    }
    case 'pointerup':
      return (e as PointerEvent).pointerType === 'touch' || (e as PointerEvent).pointerType === 'pen' ? touchOk : true;
    case 'touchend':
      return touchOk;
    case 'click':
      return true;
    case 'keydown':
      return !NON_ACTIVATING_KEYS.has((e as KeyboardEvent).key);
    default:
      return false;
  }
}

function onGesture(e: Event) {
  trackTouch(e);
  if (!isActivating(e)) return;
  // Đồng bộ ngay trong cử chỉ: chuẩn bị âm thanh (idempotent).
  usePlayer.getState().prime();
  if (!activated) {
    activated = true;
    listeners.forEach((l) => l());
  }
  if (e.type !== 'pointerdown') detach(); // mọi cử chỉ khác đều hoàn tất kích hoạt ở mọi thiết bị
}

function attach() {
  if (attached || typeof window === 'undefined') return;
  attached = true;
  for (const t of EVENTS) window.addEventListener(t, onGesture, true);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!activated) attach();
  return () => {
    listeners.delete(cb);
  };
}

function getSnapshot(): boolean {
  return activated || nativeActive();
}

/** Đồng bộ phía server = true (không dựng nút "Bật âm thanh" trong HTML tĩnh); client đọc giá trị thật ngay sau hydrate. */
export function useUserActivation(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}

/** Chỉ cho test: đưa module về trạng thái ban đầu. */
export function __resetUserActivationForTests() {
  detach();
  activated = false;
  touchOk = true;
  touchStart = null;
  listeners.clear();
}

export default useUserActivation;
