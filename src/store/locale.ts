import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Locale = 'vi' | 'en';

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggle: () => void;
}

export const useLocale = create<LocaleState>()(
  persist(
    (set, get) => ({
      locale: 'vi',
      setLocale: (locale) => set({ locale }),
      toggle: () => set({ locale: get().locale === 'vi' ? 'en' : 'vi' }),
    }),
    {
      name: 'matb-locale',
      skipHydration: true,
      partialize: (s) => ({ locale: s.locale }),
    },
  ),
);

const GENRE_EN: Record<string, { name: string; tagline: string }> = {
  'v-pop': { name: 'V-Pop', tagline: 'Contemporary Vietnamese pop, from stage to studio.' },
  'viet-nam-xua': { name: 'Classic Vietnamese', tagline: 'Timeless voices and golden-era ballads.' },
  'us-uk-pop': { name: 'US-UK Pop', tagline: 'Iconic pop records that shaped the world.' },
  rock: { name: 'Rock', tagline: 'Guitars, drums, and raw electric energy.' },
  jazz: { name: 'Jazz', tagline: 'Warm improvisations under amber spotlights.' },
  'lofi-chill': { name: 'Lofi & Chill', tagline: 'Slow grooves for quiet evenings.' },
  'khong-loi-co-dien': { name: 'Instrumental & Classical', tagline: 'Piano and orchestra, beyond words.' },
  'chau-a-the-gioi': { name: 'Asia & World', tagline: 'K-Pop, J-Pop, chanson, and global gems.' },
};

export function localizeGenre(slug: string, viName: string, viTagline: string, locale: Locale) {
  if (locale === 'en' && GENRE_EN[slug]) return GENRE_EN[slug];
  return { name: viName, tagline: viTagline };
}
