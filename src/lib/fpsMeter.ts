/**
 * Bộ đo FPS nhỏ để tự kiểm tra hiệu năng trên máy thật: thêm `?fps=1` vào URL (vd. `/?fps=1`).
 * Không có tham số này thì không có chi phí nào: chỉ một lần đọc `location.search`, module đo không được tải.
 */
export function maybeStartFpsMeter(): () => void {
  if (typeof window === 'undefined' || !new URLSearchParams(window.location.search).has('fps')) return () => {};
  let stop: (() => void) | undefined;
  let cancelled = false;
  void import('./fpsMeterImpl').then((m) => {
    if (!cancelled) stop = m.startFpsMeter();
  });
  return () => {
    cancelled = true;
    stop?.();
  };
}
