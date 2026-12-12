'use client';

/**
 * Cảnh ⑤ — Nghệ sĩ (spec §7.5).
 *
 * Hai dải tên cỡ lớn chạy ngang ngược chiều theo cuộn (scrub, chỉ transform), bên dưới là lưới poster nghệ sĩ
 * "dưới đèn rọi" (ảnh + vầng sáng ấm + vignette, lớp phủ tĩnh). Dải tên chỉ là trang trí (aria-hidden); poster là
 * link thật tới `/nghe-si/<slug>` và có link "Xem tất cả nghệ sĩ". Giảm chuyển động: dải tên đứng yên, poster hiện sẵn.
 */
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Image from 'next/image';
import Link from 'next/link';
import { useRef } from 'react';
import { useL } from '@/hooks/useLocale';
import { getArtist, getCatalog } from '@/lib/catalog';
import type { Artist } from '@/lib/types';
import SceneLabel from './SceneLabel';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const POSTER_SLUGS = ['hoang-thuy-linh', 'den', 'khanh-ly', 'queen', 'adele', 'miles-davis', 'nirvana', 'norah-jones'];
const posters = POSTER_SLUGS.map(getArtist).filter((a): a is Artist & { photoSrc: string } => !!a?.photoSrc);
const names = getCatalog().artists.map((a) => a.name);
const rowA = names.slice(0, 12);
const rowB = names.slice(12);

function Marquee({ items, rowRef }: { items: string[]; rowRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div aria-hidden="true" className="overflow-hidden">
      <div ref={rowRef} className="flex w-max items-center gap-[0.5em] whitespace-nowrap font-serif text-[clamp(3.5rem,11vw,9rem)] leading-[1.1] will-change-transform">
        {[0, 1].map((k) =>
          items.map((n) => (
            <span key={`${k}-${n}`} className="flex items-center gap-[0.5em]">
              <span className="text-cream/90">{n}</span>
              <span className="text-[0.4em] text-gold/70">✦</span>
            </span>
          )),
        )}
      </div>
    </div>
  );
}

export default function SceneArtists() {
  const l = useL();
  const section = useRef<HTMLElement>(null);
  const row1 = useRef<HTMLDivElement>(null);
  const row2 = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLUListElement>(null);

  useGSAP(
    () => {
      const sec = section.current;
      if (!sec) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const scrub = { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: 0.6 };
        gsap.fromTo(row1.current, { xPercent: 0 }, { xPercent: -22, ease: 'none', scrollTrigger: scrub });
        gsap.fromTo(row2.current, { xPercent: -22 }, { xPercent: 0, ease: 'none', scrollTrigger: scrub });
        gsap.from('[data-poster]', {
          opacity: 0,
          y: 60,
          duration: 0.9,
          ease: 'power3.out',
          stagger: 0.1,
          scrollTrigger: { trigger: grid.current, start: 'top 82%', toggleActions: 'play none none none' },
        });
      });
      return () => mm.revert();
    },
    { scope: section },
  );

  return (
    <section
      ref={section}
      data-scene="artists"
      aria-labelledby="artists-title"
      className="home-grain relative z-10 overflow-hidden bg-umber py-24 md:py-32"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_50%_0%,rgba(255,207,134,0.16),transparent_70%),linear-gradient(180deg,#050403_0%,#1a0e05_18%,#1a0e05_82%,#050403_100%)]"
      />
      <div className="relative">
        <div className="flex flex-col items-center px-6 text-center">
          <SceneLabel>{l('Nghệ sĩ', 'Artists')}</SceneLabel>
          <h2 id="artists-title" className="mt-6 font-serif text-[clamp(1.8rem,3.6vw,3rem)] tracking-[0.02em] text-cream">
            {l('Những giọng hát đứng dưới ánh đèn', 'Voices beneath the spotlight')}
          </h2>
        </div>

        <div className="mt-10 space-y-2 md:mt-14">
          <Marquee items={rowA} rowRef={row1} />
          <Marquee items={rowB} rowRef={row2} />
        </div>

        <ul
          ref={grid}
          className="mx-auto mt-16 grid max-w-7xl grid-cols-2 gap-4 px-6 md:mt-24 md:grid-cols-4 md:gap-7 md:px-14"
        >
          {posters.map((a, i) => (
            <li key={a.slug} data-poster className={`relative pb-6 ${i % 2 === 1 ? 'md:translate-y-10' : ''}`}>
              {/* Chùm đèn mảnh rọi từ trên: gradient tan hết ở mọi mép (không có đường viền hình thang) */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 left-1/2 h-28 w-[120%] -translate-x-1/2"
                style={{
                  backgroundImage:
                    'radial-gradient(ellipse 50% 100% at 50% 100%, rgba(255,214,150,0.24), rgba(255,207,134,0.08) 55%, transparent 80%)',
                  WebkitMaskImage: 'linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent), linear-gradient(180deg, transparent, #000 85%)',
                  maskImage: 'linear-gradient(90deg, transparent, #000 30%, #000 70%, transparent), linear-gradient(180deg, transparent, #000 85%)',
                  WebkitMaskComposite: 'source-in',
                  maskComposite: 'intersect',
                }}
              />
              {/* Vầng sáng trên sàn: ellipse tan dần, nằm gọn trong khoảng đệm dưới poster */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-1/2 h-6 w-[96%] -translate-x-1/2 bg-[radial-gradient(ellipse_50%_50%_at_50%_50%,rgba(255,207,134,0.3),transparent_75%)]"
              />
              <Link
                href={`/nghe-si/${a.slug}`}
                className="group relative block aspect-[3/4] overflow-hidden rounded-sm border border-amber/50 bg-ink shadow-[0_18px_40px_rgba(0,0,0,0.6)] transition-colors hover:border-gold/70 focus-visible:border-gold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
              >
                {/* Một màu chung cho cả bộ: đen trắng + ám nâu ấm (filter tĩnh, không animate) */}
                <Image
                  src={a.photoSrc}
                  alt={`Ảnh nghệ sĩ ${a.name}`}
                  fill
                  sizes="(min-width: 768px) 22vw, 46vw"
                  className="object-cover grayscale-100 sepia-[0.3] contrast-105 brightness-95 transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                <span aria-hidden="true" className="absolute inset-0 bg-amber/35 mix-blend-multiply" />
                {/* Hover/focus: lớp tối dần tan (cross-fade opacity) để lộ màu đầy đủ hơn */}
                <span aria-hidden="true" className="absolute inset-0 bg-umber/40 opacity-100 transition-opacity duration-500 group-hover:opacity-0 group-focus-visible:opacity-0 motion-reduce:transition-none" />
                <span aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(255,214,150,0.55),transparent_68%)] mix-blend-soft-light" />
                <span aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_42%,transparent_38%,rgba(5,4,3,0.88)_100%)]" />
                <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink/95 to-transparent" />
                <span className="absolute inset-x-0 bottom-0 p-3 md:p-4">
                  <span className="block font-serif text-base leading-tight text-cream md:text-lg">{a.name}</span>
                  <span className="mt-1 block text-[0.7rem] tracking-[0.2em] text-gold uppercase">{a.country}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="mt-20 text-center md:mt-28">
          <Link
            href="/nghe-si"
            className="inline-flex h-11 items-center rounded-full border border-gold/70 px-6 font-serif text-sm tracking-[0.14em] text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
          >
            {l('Xem tất cả nghệ sĩ', 'Explore all artists')}
          </Link>
        </p>
      </div>
    </section>
  );
}
