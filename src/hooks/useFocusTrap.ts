import { useCallback, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';

export const FOCUSABLE =
  'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';

/** Trả về onKeyDown giữ Tab xoay vòng trong `ref` khi `active`. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean) {
  return useCallback(
    (e: ReactKeyboardEvent<HTMLElement>) => {
      if (!active || e.key !== 'Tab' || !ref.current) return;
      const els = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0,
      );
      if (!els.length) return;
      const first = els[0];
      const last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [ref, active],
  );
}
