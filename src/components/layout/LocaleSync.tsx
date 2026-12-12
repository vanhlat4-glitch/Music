'use client';

import { useEffect } from 'react';
import { useActiveLocale } from '@/hooks/useLocale';

/** Đồng bộ thuộc tính `lang` trên thẻ <html> khi người dùng chuyển giữa Tiếng Việt và Tiếng Anh. */
export default function LocaleSync() {
  const locale = useActiveLocale();
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return null;
}
