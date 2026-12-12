'use client';

/**
 * Cảnh ⑦ — Kết (spec §7.7, Ruling R10): dòng chữ lớn + form đăng ký nhận tin, nối thẳng vào Footer của layout
 * (không render Footer ở đây).
 *
 * Hoạt cảnh khi cuộn tới (một lần, ScrollTrigger `top 70%`): hai đường kẻ của nhãn kéo dài ra, chữ "Mặt B" mờ vào, từng dòng
 * tiêu đề trồi lên + hiện dần, một vệt sáng vàng quét ngang qua dòng chữ vàng (animate `background-position` của gradient — chỉ
 * repaint chữ, không layout), form nổi lên sau cùng. Mọi thứ khác chỉ transform/opacity. Giảm chuyển động: cả khối chỉ fade.
 */
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef } from 'react';
import { useL } from '@/hooks/useLocale';
import NewsletterForm from './NewsletterForm';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const GOLD_TEXT =
  'linear-gradient(180deg,#fff6dc 0%,#ffe0a0 28%,#e2ac55 52%,#b27a30 66%,#f3cd80 84%,#ffe9bb 100%)';
/** Vệt sáng chéo (trong suốt ở trạng thái nghỉ) xếp TRÊN gradient vàng; vị trí được tween bằng JS. */
const SHEEN =
  'linear-gradient(104deg, transparent 38%, rgba(255,255,255,0.0) 42%, rgba(255,250,232,0.95) 50%, rgba(255,255,255,0.0) 58%, transparent 62%)';

export default function SceneOutro() {
  const l = useL();
  const section = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const trigger = { trigger: section.current, start: 'top 70%', once: true } as const;
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const sheen = section.current?.querySelector<HTMLElement>('[data-outro-sheen]');
        const sweep = { p: 130 };
        const paintSheen = () => {
          if (sheen) sheen.style.backgroundPosition = `${sweep.p}% 0, 0 0`;
        };
        paintSheen();
        gsap.set('[data-outro-rule]', { scaleX: 0 });
        gsap.set('[data-outro-label]', { opacity: 0, y: 12 });
        gsap.set('[data-outro-line]', { opacity: 0, y: 56 });
        gsap.set('[data-outro-form]', { opacity: 0, y: 34 });
        gsap
          .timeline({ scrollTrigger: trigger, defaults: { ease: 'power3.out' } })
          .to('[data-outro-rule]', { scaleX: 1, duration: 1, ease: 'power2.inOut' }, 0)
          .to('[data-outro-label]', { opacity: 1, y: 0, duration: 0.8 }, 0.1)
          .to('[data-outro-line]', { opacity: 1, y: 0, duration: 1.1, stagger: 0.22 }, 0.35)
          .to(sweep, { p: -40, duration: 1.5, ease: 'power2.inOut', onUpdate: paintSheen }, 0.95)
          .to('[data-outro-form]', { opacity: 1, y: 0, duration: 0.9 }, 1.45);
      });
      mm.add('(prefers-reduced-motion: reduce)', () => {
        gsap.fromTo('[data-outro-fade]', { opacity: 0 }, { opacity: 1, duration: 0.6, ease: 'none', scrollTrigger: trigger });
      });
      return () => mm.revert();
    },
    { scope: section },
  );

  return (
    <section
      ref={section}
      data-scene="outro"
      aria-labelledby="outro-title"
      className="home-grain relative z-10 flex min-h-[90svh] flex-col items-center justify-center overflow-hidden bg-ink px-6 py-28 text-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_50%_at_50%_38%,rgba(255,207,134,0.2),transparent_70%),linear-gradient(180deg,#050403_0%,#1a0e05_60%,#050403_100%)]"
      />
      <div data-outro-fade className="relative flex w-full flex-col items-center">
        <p
          data-outro-label
          className="flex items-center gap-4 font-serif text-xs tracking-[0.4em] text-gold uppercase md:text-sm"
        >
          <span aria-hidden="true" data-outro-rule className="h-px w-10 origin-right bg-gold/60 md:w-16" />
          Mặt B
          <span aria-hidden="true" data-outro-rule className="h-px w-10 origin-left bg-gold/60 md:w-16" />
        </p>
        <h2
          id="outro-title"
          className="mt-8 max-w-5xl font-serif text-[clamp(2.6rem,7.5vw,6.5rem)] leading-[1.08] tracking-[0.01em]"
        >
          <span data-outro-line className="block">
            <span
              data-outro-sheen
              className="bg-clip-text text-transparent"
              style={{
                backgroundImage: `${SHEEN}, ${GOLD_TEXT}`,
                backgroundSize: '260% 100%, 100% 100%',
                backgroundRepeat: 'no-repeat',
                backgroundPosition: '130% 0, 0 0',
              }}
            >
              {l('Lật mặt đĩa,', 'Flip the record,')}
            </span>
          </span>{' '}
          <span data-outro-line className="block font-script text-[1.2em] text-cream">
            {l('nghe điều chưa kể', 'hear the untold')}
          </span>
        </h2>
        <div data-outro-form className="mt-14 w-full">
          <NewsletterForm />
        </div>
      </div>
    </section>
  );
}
