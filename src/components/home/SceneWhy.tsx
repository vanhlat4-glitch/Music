'use client';

/**
 * Cảnh ⑥ — "Vì sao Mặt B" (spec §7.6, Ruling R9).
 *
 * Đĩa than bằng DOM/CSS (Canvas WebGL đã ẩn sau vùng sân khấu): đĩa đen, rãnh đồng tâm (repeating-radial-gradient),
 * hai thuỳ ánh sáng (conic-gradient, đứng yên khi đĩa quay), nhãn giữa là bìa album, lỗ trục, viền vàng.
 * Section ghim 100svh trong ~240% chiều cao màn; ScrollTrigger scrub bay đĩa trái <-> phải (transform) và quay,
 * 4 khối chữ luân phiên hiện bên đối diện. Giảm chuyển động / chưa có JS: không ghim — đĩa tĩnh và 4 khối xếp thường.
 */
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Image from 'next/image';
import { useRef } from 'react';
import { useL } from '@/hooks/useLocale';
import { getAlbum } from '@/lib/catalog';
import SceneLabel from './SceneLabel';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const BLOCKS = [
  {
    title: 'Đĩa chính hãng',
    enTitle: 'Authentic Pressings',
    text: 'Mỗi tấm đĩa được chọn từ nhà phát hành, còn nguyên niêm phong và đúng phiên bản bạn đặt.',
    enText: 'Every record is sourced from official labels, factory-sealed and verified to match the edition you ordered.',
  },
  {
    title: 'Nghe thử trước khi mua',
    enTitle: 'Preview Before You Own',
    text: 'Một đoạn nghe thử ngay trên trang đĩa, để tai bạn quyết định trước khi ví bạn quyết định.',
    enText: 'Drop the needle on a curated preview right on each release page, so your ears decide first.',
  },
  {
    title: 'Đóng gói chống cong vênh',
    enTitle: 'Warp-Proof Packaging',
    text: 'Hộp cứng, tấm lót hai mặt và ép phẳng từng đơn, để đĩa đến tay vẫn thẳng và sạch rãnh.',
    enText: 'Stiffened mailers, anti-static sleeves, and dual-board bracing keep every record flat and pristine.',
  },
  {
    title: 'Giao hàng toàn quốc',
    enTitle: 'Nationwide Delivery',
    text: 'Từ Hà Nội đến Cà Mau, đĩa được gửi cẩn thận và miễn phí vận chuyển từ 1.500.000 ₫.',
    enText: 'Carefully dispatched across Vietnam with complimentary standard shipping on orders from 1,500,000 ₫.',
  },
] as const;

const GROOVES =
  'repeating-radial-gradient(circle at 50% 50%, #0a0908 0 1.2px, #181513 1.2px 2.4px)';
const BANDS =
  'radial-gradient(circle at 50% 50%, transparent 0 40%, rgba(0,0,0,.55) 40.4% 41.2%, transparent 41.6% 58%, rgba(0,0,0,.55) 58.4% 59.2%, transparent 59.6% 78%, rgba(0,0,0,.55) 78.4% 79.2%, transparent 79.6%)';
const SHEEN =
  'conic-gradient(from 25deg, transparent 0 6%, rgba(255,226,170,.34) 13%, transparent 21% 56%, rgba(255,226,170,.26) 63%, transparent 71%)';
const RING_MASK = 'radial-gradient(circle, transparent 0 32%, #000 33.5% 97%, transparent 98%)';

function Vinyl({ cover, discRef }: { cover: string; discRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div
      aria-hidden="true"
      className="relative aspect-square w-[clamp(15rem,34vw,32rem)] rounded-full shadow-[0_30px_80px_rgba(0,0,0,0.7),0_0_70px_rgba(255,207,134,0.14)]"
    >
      <div
        ref={discRef}
        className="absolute inset-0 rounded-full will-change-transform"
        style={{ backgroundImage: `${BANDS}, ${GROOVES}`, boxShadow: 'inset 0 0 0 2px rgba(255,207,134,.28), inset 0 0 0 6px #0b0a09' }}
      >
        <div className="absolute inset-[33%] overflow-hidden rounded-full border-2 border-amber/80">
          <Image src={cover} alt="" fill sizes="12rem" className="object-cover" />
          <span className="absolute inset-0 bg-[radial-gradient(circle,transparent_55%,rgba(5,4,3,0.5)_100%)]" />
        </div>
        <span className="absolute top-1/2 left-1/2 size-[4.5%] -translate-1/2 rounded-full bg-ink shadow-[0_0_0_2px_rgba(255,207,134,0.5)]" />
      </div>
      {/* Ánh sáng hai thuỳ: không xoay theo đĩa, như đèn phản chiếu trên mặt đĩa. */}
      <span
        className="absolute inset-0 rounded-full"
        style={{ backgroundImage: SHEEN, WebkitMaskImage: RING_MASK, maskImage: RING_MASK }}
      />
    </div>
  );
}

export default function SceneWhy() {
  const l = useL();
  const section = useRef<HTMLElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  const cover = getAlbum('link-hoang-thuy-linh')?.coverSrc ?? '/covers/link-hoang-thuy-linh.jpg';

  useGSAP(
    () => {
      const sec = section.current;
      if (!sec) return;
      const mm = gsap.matchMedia();
      mm.add({ motion: '(prefers-reduced-motion: no-preference)', wide: '(min-width: 768px)' }, (ctx) => {
        if (!ctx.conditions?.motion) return; // matchMedia kiểu object chạy khi BẤT KỲ điều kiện nào khớp
        const amp = ctx.conditions.wide ? 27 : 14; // vw
        const sideX = (i: number) => `${i % 2 === 0 ? -amp : amp}vw`;
        const blocks = gsap.utils.toArray<HTMLElement>('[data-why-block]', sec);
        sec.setAttribute('data-live', '');

        const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
        tl.set(wrap.current, { x: sideX(0) }, 0).set(blocks, { opacity: 0, y: 30 }, 0);
        tl.to(disc.current, { rotation: 360 * 4, ease: 'none', duration: BLOCKS.length }, 0);
        blocks.forEach((b, i) => {
          if (i > 0) {
            tl.to(blocks[i - 1], { opacity: 0, y: -30, duration: 0.3 }, i - 0.5);
            tl.to(wrap.current, { x: sideX(i), duration: 0.8 }, i - 0.45);
          }
          tl.to(b, { opacity: 1, y: 0, duration: 0.35 }, i - 0.1 + (i === 0 ? 0.1 : 0));
        });
        tl.set({}, {}, BLOCKS.length);

        const st = ScrollTrigger.create({
          trigger: sec,
          start: 'top top',
          end: '+=155%',
          pin: true,
          scrub: 0.25,
          anticipatePin: 1,
          animation: tl,
          invalidateOnRefresh: true,
        });
        ScrollTrigger.refresh();
        return () => {
          st.kill();
          tl.kill();
          gsap.set([wrap.current, disc.current, ...blocks], { clearProps: 'all' });
          sec.removeAttribute('data-live');
        };
      });
      return () => mm.revert();
    },
    { scope: section },
  );

  return (
    <section
      ref={section}
      data-scene="why"
      aria-labelledby="why-title"
      className="home-grain relative z-10 overflow-hidden bg-ink px-6 py-24 md:px-14"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_60%_at_50%_50%,rgba(138,90,34,0.3),transparent_72%),linear-gradient(180deg,#050403,#120a04_50%,#050403)]"
      />
      <header className="why-head relative z-10 flex flex-col items-center text-center">
        <SceneLabel>{l('Vì sao Mặt B', 'Why Mặt B')}</SceneLabel>
        <h2 id="why-title" className="mt-5 font-serif text-[clamp(1.8rem,3.6vw,3rem)] tracking-[0.02em] text-cream">
          {l('Bốn lời hứa của tiệm', 'Our four promises')}
        </h2>
      </header>

      <div
        ref={wrap}
        className="why-disc-wrap pointer-events-none z-0 my-12 flex justify-center"
      >
        <Vinyl cover={cover} discRef={disc} />
      </div>

      <ol className="mx-auto grid max-w-5xl gap-10 md:grid-cols-2">
        {BLOCKS.map((b, i) => (
          <li
            key={b.title}
            data-why-block
            data-side={i % 2 === 0 ? 'right' : 'left'}
            className="why-block border-t border-gold/50 pt-4"
          >
            <span aria-hidden="true" className="font-serif text-sm tracking-[0.3em] text-gold">
              {String(i + 1).padStart(2, '0')}
            </span>
            <h3 className="mt-2 font-serif text-[clamp(1.6rem,3vw,2.6rem)] leading-tight text-cream">
              {l(b.title, b.enTitle)}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-cream/75 md:text-base">{l(b.text, b.enText)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
