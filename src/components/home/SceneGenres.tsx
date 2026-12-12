'use client';

/**
 * Cảnh ④ — 8 thể loại (không ghim cuộn).
 *
 * Cả 8 thể loại hiển thị đầy đủ ngay khi cuộn tới, mỗi hàng là một <a> thật tới `/cua-hang?the-loai=<slug>`.
 * Trên màn rộng (>=1024px, không giảm chuyển động), vệt đèn spotlight trượt mượt theo hàng được hover/focus.
 */
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useActiveLocale, useL } from '@/hooks/useLocale';
import { localizeGenre } from '@/store/locale';
import { getCatalog } from '@/lib/catalog';
import SceneLabel from './SceneLabel';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const genres = getCatalog().genres;

export default function SceneGenres() {
  const locale = useActiveLocale();
  const l = useL();
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      const sec = section.current;
      if (!sec) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-genre-item]', {
          opacity: 0,
          y: 22,
          duration: 0.65,
          ease: 'power3.out',
          stagger: 0.045,
          scrollTrigger: { trigger: sec, start: 'top 80%', once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: section },
  );

  return (
    <section
      ref={section}
      data-scene="genres"
      aria-labelledby="genres-title"
      className="home-grain relative z-10 flex flex-col justify-center overflow-hidden bg-ink px-6 py-24 md:px-14 lg:px-24 lg:py-32"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_70%_at_75%_50%,rgba(138,90,34,0.2),transparent_70%),linear-gradient(180deg,#050403_0%,#1a0e05_55%,#050403_100%)]"
      />
      <div className="relative mx-auto grid w-full max-w-7xl gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
        <div className="lg:pt-6">
          <SceneLabel>{l('Thể loại', 'Genres')}</SceneLabel>
          <h2
            id="genres-title"
            className="mt-6 font-serif text-[clamp(2.2rem,5vw,4.4rem)] leading-[1.05] tracking-[0.02em] text-cream"
          >
            {l('Mỗi ánh đèn,', 'Every spotlight,')}
            <br />
            <span className="font-script text-[1.25em] text-gold">{l('một giai điệu', 'a melody')}</span>
          </h2>
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-cream/70 md:text-base">
            {l(
              'Tám góc nghe cho tám tâm trạng. Chạm vào một thể loại để bước vào kệ đĩa của nó.',
              'Eight listening corners for eight moods. Select a genre to step into its crate.',
            )}
          </p>
        </div>

        <ul className="relative [--row:clamp(3.4rem,7.2vh,4.8rem)]" style={{ ['--i' as string]: active }}>
          <li
            aria-hidden="true"
            className="genre-pool pointer-events-none absolute -inset-x-6 top-0 hidden h-(--row) translate-y-[calc(var(--i)*var(--row))] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:hidden lg:block"
          >
            <span className="absolute inset-0 bg-[radial-gradient(ellipse_70%_100%_at_30%_50%,rgba(255,207,134,0.24),transparent_72%)]" />
            <span className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-gold/70 via-gold/20 to-transparent" />
            <span className="absolute inset-x-6 bottom-0 h-px bg-gradient-to-r from-gold/70 via-gold/20 to-transparent" />
          </li>
          {genres.map((g, i) => {
            const loc = localizeGenre(g.slug, g.name, g.tagline, locale);
            return (
              <li key={g.slug} data-genre-item className="relative">
                <Link
                  href={`/cua-hang?the-loai=${g.slug}`}
                  data-active={active === i}
                  onFocus={() => setActive(i)}
                  onMouseEnter={() => setActive(i)}
                  className="genre-row group flex items-center gap-4 text-cream transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold md:gap-6"
                >
                  <span aria-hidden="true" className="w-8 font-serif text-xs tracking-[0.2em] text-gold md:w-10 md:text-sm">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="font-serif text-[clamp(1.6rem,3.4vw,2.8rem)] leading-none tracking-[0.02em]">{loc.name}</span>
                  <span className="genre-tag hidden flex-1 text-right text-sm text-cream/75 transition-opacity duration-300 xl:block">
                    {loc.tagline}
                  </span>
                  <span aria-hidden="true" className="ml-auto text-gold transition-transform duration-300 group-hover:translate-x-1 xl:ml-0">
                    →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
