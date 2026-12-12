'use client';

/**
 * Cảnh ② — "Lật sang Mặt B" (spec đợt chỉnh sửa §3; thay cảnh máy quay đĩa cũ, KHÔNG còn máy quay đĩa ở trang chủ).
 *
 * Hai ScrollTrigger (đều scrub, đều chạy ngược mượt khi cuộn lên):
 * 1. Dẫn vào: trong lúc hero cuộn ra (section đi từ đáy lên đỉnh) — chữ hero + dòng "CUỘN" mờ đi, đĩa thôi nhấp nhô/nghiêng
 *    (`rig.hero` -> 0), nền bắt đầu tiến lại.
 * 2. Ghim ~150vh: rèm dạt ra hai bên, giàn đèn kéo lên, camera tiến lại; đĩa vẫn quay chậm rồi LẬT 180° (nhóm `vinyl` xoay quanh
 *    trục ngang) để lộ nhãn vàng "MẶT B" ở mặt sau. Chữ hiện từng dòng: tiêu đề chữ viết tay vàng, "Mặt A ai cũng biết." (trái),
 *    "Mặt B mới là của bạn." (phải, sau khi lật). Cuối cảnh chữ mờ đi, camera trả về góc thẳng và đĩa trượt + thu nhỏ tới đúng vị
 *    trí/kích thước của đĩa đang chọn trong vòng nổi bật (`rig.ringRecord*`) để chuyển sang cảnh ③ liền mạch.
 *
 * Lớp nền là DOM `[data-stage-layer]` (xem HeroStage): GSAP tween wrapper ngoài, parallax chuột chạy ở div trong.
 * Mọi tween chỉ chạm transform/opacity (không filter/box-shadow/layout). Bóng chữ là `text-shadow` tĩnh; tiêu đề có `filter`
 * tĩnh ở phần tử con còn hoạt cảnh nằm ở phần tử bọc ngoài.
 * Không có WebGL / giảm chuyển động: builder không chạy -> section hiện bản tĩnh (đĩa đã lật bằng SVG + chữ) và chữ fade vào
 * khi tới viewport, không ghim.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef, useState } from 'react';
import { useL } from '@/hooks/useLocale';
import { useHome } from './HomeExperience';

const TITLE = 'Lật sang Mặt B';
const LINE_A = 'Mặt A ai cũng biết.';
const LINE_B = 'Mặt B mới là của bạn.';

/** Đĩa đã lật (mặt B) bằng SVG cho bản tĩnh. */
function StaticFlippedRecord() {
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true" className="mx-auto w-[min(72vw,26rem)] drop-shadow-[0_24px_40px_rgba(0,0,0,0.7)]">
      <defs>
        <radialGradient id="sc-disc" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#2a2622" />
          <stop offset="1" stopColor="#0a0908" />
        </radialGradient>
        <radialGradient id="sc-label" cx="0.4" cy="0.35" r="0.9">
          <stop offset="0" stopColor="#7a1c24" />
          <stop offset="1" stopColor="#240609" />
        </radialGradient>
        <path id="sc-ring" d="M200 200 m-62 0 a62 62 0 1 1 124 0 a62 62 0 1 1 -124 0" />
      </defs>
      <circle cx="200" cy="200" r="190" fill="url(#sc-disc)" stroke="#ffcf86" strokeOpacity="0.28" strokeWidth="2" />
      {[170, 150, 130, 110, 92].map((r) => (
        <circle key={r} cx="200" cy="200" r={r} fill="none" stroke="#ffcf86" strokeOpacity="0.07" />
      ))}
      <circle cx="200" cy="200" r="76" fill="url(#sc-label)" stroke="#ffcf86" strokeOpacity="0.8" strokeWidth="2" />
      <text fontSize="9" letterSpacing="2.2" fill="#ffcf86" style={{ fontFamily: 'var(--font-serif), Georgia, serif', fontWeight: 600 }}>
        <textPath href="#sc-ring" startOffset="0" textLength="380" lengthAdjust="spacing">
          MẶT B · TIỆM ĐĨA THAN · SIDE B ·
        </textPath>
      </text>
      <text x="200" y="176" textAnchor="middle" fontSize="27" fill="#f3cd80" style={{ fontFamily: 'var(--font-serif), Georgia, serif', fontWeight: 700 }}>
        MẶT B
      </text>
      <circle cx="200" cy="200" r="5" fill="#d9b36a" />
    </svg>
  );
}

export default function SceneCurtain() {
  const l = useL();
  const { registerScene } = useHome();
  const section = useRef<HTMLElement>(null);
  const [live, setLive] = useState(false); // true khi cảnh 3D thật đã dựng (có Canvas)
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    return registerScene('curtain', ({ timeline, vinyl, rig }) => {
      const sec = section.current;
      const v = vinyl.current;
      if (!sec || !v) return;
      setLive(true);
      const q = gsap.utils.selector(document);
      const layer = (k: string) => q(`[data-stage-layer="${k}"]`);
      const title = sec.querySelector<HTMLElement>('[data-flip-title]');
      const lineA = sec.querySelector<HTMLElement>('[data-flip-line="a"]');
      const lineB = sec.querySelector<HTMLElement>('[data-flip-line="b"]');
      const heroText = q('[data-hero-text]');
      const heroCue = q('[data-hero-cue]');

      // Trạng thái đầu rõ ràng (build chạy một lần; revert của context trả lại nguyên trạng).
      gsap.set([title, lineA, lineB], { opacity: 0, y: 26 });

      // 1) Dẫn vào: hero cuộn ra. Lenis đã làm mượt cuộn nên scrub nhẹ để không có độ trễ kép.
      const lead = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top top', scrub: 0.15, invalidateOnRefresh: true },
      });
      lead
        .to(heroText, { opacity: 0, yPercent: -18, ease: 'power1.in', duration: 0.55 }, 0)
        .to(heroCue, { opacity: 0, duration: 0.3 }, 0)
        .to(rig, { hero: 0, duration: 0.7 }, 0.3)
        .fromTo(layer('backdrop'), { scale: 1 }, { scale: 1.08, duration: 1 }, 0);

      // 2) Ghim 105vh (gọn và bám tay hơn).
      const D = 10;
      const tl = timeline;
      const truss = layer('truss'); // mobile: lớp giàn đèn không được render
      tl.to(layer('curtain-left'), { xPercent: -78, ease: 'power2.inOut', duration: 4.2 }, 0)
        .to(layer('curtain-right'), { xPercent: 78, ease: 'power2.inOut', duration: 4.2 }, 0)
        .to(layer('beams'), { yPercent: -12, scale: 1.12, ease: 'none', duration: D }, 0)
        .fromTo(layer('backdrop'), { scale: 1.08 }, { scale: 1.3, ease: 'none', duration: D, immediateRender: false }, 0)
        // camera tiến lại, rồi trả về góc thẳng ở đoạn trao tay sang cảnh ③
        .to(rig, { dolly: 1, ease: 'power2.inOut', duration: 4.4 }, 0.2)
        .to(rig, { dolly: 0, ease: 'power2.inOut', duration: 1.8 }, 8)
        // chữ từng dòng
        .to(title, { opacity: 1, y: 0, ease: 'power2.out', duration: 1.2 }, 1)
        .to(lineA, { opacity: 1, y: 0, ease: 'power2.out', duration: 1 }, 2.3)
        // đĩa: nhấc nhẹ + lật 180° quanh trục ngang (đĩa vẫn quay chậm tới khi bắt đầu lật), hạ lại
        .to(v.rotation, { x: Math.PI, ease: 'power2.inOut', duration: 2.8 }, 3.4)
        .to(v.position, { y: 0.32, ease: 'power1.out', duration: 1.4 }, 3.4)
        .to(v.position, { y: 0, ease: 'power1.in', duration: 1.4 }, 4.8)
        .to(lineA, { opacity: 0.5, ease: 'none', duration: 0.8 }, 6)
        .to(lineB, { opacity: 1, y: 0, ease: 'power2.out', duration: 1 }, 6.2)
        // trao tay: chữ mờ đi, đĩa trượt + thu nhỏ tới vị trí/kích thước của đĩa đang chọn trong vòng nổi bật
        .to([title, lineA, lineB], { opacity: 0, ease: 'power1.in', duration: 0.8 }, 7.8)
        .to(v.position, { y: () => rig.ringRecordY - rig.vinylY, ease: 'power2.inOut', duration: 2 }, 8)
        .to(v.scale, { x: () => rig.ringRecordScale, y: () => rig.ringRecordScale, z: () => rig.ringRecordScale, ease: 'power2.inOut', duration: 2 }, 8)
        .set({}, {}, D); // giữ độ dài D

      if (truss.length) tl.to(truss, { yPercent: -70, ease: 'power2.inOut', duration: 4.6 }, 0.2);

      ScrollTrigger.create({
        trigger: sec,
        start: 'top top',
        end: '+=105%',
        pin: true,
        scrub: 0.2,
        animation: tl,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      });
      return () => setLive(false); // revert (huỷ đăng ký / Canvas lỗi) -> quay về bản tĩnh
    });
  }, [registerScene]);

  // Bản tĩnh (reduced-motion / không WebGL / Canvas lỗi): chỉ fade chữ + đĩa khi tới viewport.
  useEffect(() => {
    if (live) return;
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [live]);

  const fade = !live; // trạng thái đầu bằng CSS (opacity-0) nên không nháy khi hydrate
  const fadeCls = (delay: number) => ({
    className: `transition-opacity duration-[900ms] ease-out motion-reduce:duration-500! ${fade && !seen ? 'opacity-0' : 'opacity-100'}`,
    style: fade ? { transitionDelay: `${delay}ms` } : undefined,
  });
  const lineBase =
    'pointer-events-none absolute font-serif text-[clamp(1.35rem,2.5vw,2.3rem)] leading-snug tracking-[0.04em] [text-shadow:0_4px_18px_rgba(0,0,0,0.9)] max-md:inset-x-6 max-md:text-center md:top-[47%] md:w-[26vw]';

  return (
    <section
      ref={section}
      aria-label="Lật sang Mặt B"
      data-scene="curtain"
      className={`relative z-10 w-full h-[100svh] min-h-[640px] overflow-hidden ${
        live ? '' : 'bg-ink bg-[radial-gradient(ellipse_70%_55%_at_50%_62%,rgba(138,90,34,0.35),transparent_70%)]'
      }`}
    >
      {!live && (
        <div className={`absolute inset-x-0 top-[34%] ${fadeCls(150).className}`} style={fadeCls(150).style}>
          <StaticFlippedRecord />
        </div>
      )}
      <div
        data-flip-title
        className={`pointer-events-none absolute inset-x-0 top-[11vh] px-6 text-center max-md:top-[max(11vh,calc(var(--header-h)+0.75rem))] ${live ? '' : fadeCls(0).className}`}
        style={live ? undefined : fadeCls(0).style}
      >
        <h2 data-testid="flip-title" className="title-gold-script inline-block select-none whitespace-nowrap text-[clamp(2.6rem,8.6vw,7.6rem)]">
          {l(TITLE, 'Flip to Side B')}
        </h2>
      </div>
      <p
        data-flip-line="a"
        data-testid="flip-line-a"
        className={`${lineBase} text-cream/80 md:left-[4vw] md:text-right max-md:bottom-[11vh] ${live ? '' : fadeCls(450).className}`}
        style={live ? undefined : fadeCls(450).style}
      >
        {l(LINE_A, 'Everyone knows Side A.')}
      </p>
      <p
        data-flip-line="b"
        data-testid="flip-line-b"
        className={`${lineBase} text-gold md:right-[4vw] md:text-left max-md:bottom-[4.5vh] ${live ? '' : fadeCls(800).className}`}
        style={live ? undefined : fadeCls(800).style}
      >
        {l(LINE_B, 'Side B belongs to you.')}
      </p>
    </section>
  );
}
