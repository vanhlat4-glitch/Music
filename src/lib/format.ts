export function formatVnd(n: number): string {
  const r = Math.round(n);
  const sign = r < 0 ? '-' : '';
  const digits = String(Math.abs(r)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${digits} \u20AB`;
}

/** 198947 ms → "3:18" (m:ss) */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
