'use client';

import { useActiveLocale } from '@/hooks/useLocale';

/** Cho phép Server Component hiển thị văn bản song ngữ VI/EN mà vẫn giữ nguyên SSR tiếng Việt mặc định. */
export default function LocaleText({ vi, en }: { vi: string; en: string }) {
  const locale = useActiveLocale();
  return <>{locale === 'en' ? en : vi}</>;
}
