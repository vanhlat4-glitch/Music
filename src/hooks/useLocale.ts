import { useHydrated } from '@/hooks/useHydrated';
import { useLocale, type Locale } from '@/store/locale';

/**
 * Luôn trả về `'vi'` trong SSR và lần hydrate đầu (tránh hydration mismatch, giữ nguyên HTML mặc định),
 * sau khi mount trả về ngôn ngữ người dùng đã chọn.
 */
export function useActiveLocale(): Locale {
  const hydrated = useHydrated();
  const locale = useLocale((s) => s.locale);
  return hydrated ? locale : 'vi';
}

/** Hàm rút gọn chọn chuỗi song ngữ Việt / Anh theo ngôn ngữ hiện hành. */
export function useL() {
  const locale = useActiveLocale();
  return <T,>(vi: T, en: T): T => (locale === 'en' ? en : vi);
}
