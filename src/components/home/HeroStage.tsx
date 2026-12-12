'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { Component, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useL } from '@/hooks/useLocale';
import { noopSubscribe, webglSnapshot } from '@/lib/webgl';
import type { SceneHost } from './HomeExperience';

const HeroScene = dynamic(() => import('./HeroScene'), { ssr: false });

/** Bắt lỗi tạo Canvas (GPU blocklist, mất context, lỗi tải chunk) -> chuyển sang ảnh tĩnh. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export interface PointerState {
  x: number; // -1..1 (đã làm mượt)
  y: number;
}

type Layer = { key: string; src: string; depth: number; scale: number; dx: number };
/** `depth`: px lệch theo chuột (lớp càng gần càng lệch); `dx`: hướng X (rèm hai bên trôi ngược chiều nhau). */
const LAYERS: Layer[] = [
  { key: 'backdrop', src: '/stage/g-backdrop.webp', depth: 7, scale: 1.05, dx: -1 },
  { key: 'truss', src: '/stage/g-truss.webp', depth: 14, scale: 1.06, dx: -1 },
  { key: 'curtain-left', src: '/stage/g-curtain-left.webp', depth: 26, scale: 1.08, dx: -1 },
  { key: 'curtain-right', src: '/stage/g-curtain-right.webp', depth: 26, scale: 1.08, dx: 1 },
  { key: 'beams', src: '/stage/beams.webp', depth: 14, scale: 1.06, dx: -1 },
];

function HeroText({ hidden, subtitle }: { hidden: boolean; subtitle: string }) {
  // Khi dùng ảnh dự phòng (đã in sẵn chữ) thì chữ HTML chỉ dành cho trình đọc màn hình.
  return (
    <div
      className={
        hidden
          ? 'sr-only'
          : 'pointer-events-none absolute inset-x-0 top-[11vh] flex flex-col items-center text-center max-md:top-[max(11vh,calc(var(--header-h)+0.75rem))]'
      }
      data-hero-text
    >
      <h1 className="title-gold-script select-none" style={{ fontSize: 'clamp(4rem, 11.4vw, 10.5rem)' }}>
        Mặt B
      </h1>
      <p className="-mt-[1.6vw] flex items-center gap-[1.2vw] font-serif text-[clamp(0.8rem,1.9vw,1.7rem)] tracking-[0.28em] text-[#e9cf9d]">
        <span aria-hidden className="h-px w-[min(11vw,9rem)] bg-gradient-to-r from-transparent to-gold/80" />
        <span aria-hidden className="text-[0.55em] text-gold">◆</span>
        <span>{subtitle}</span>
        <span aria-hidden className="text-[0.55em] text-gold">◆</span>
        <span aria-hidden className="h-px w-[min(11vw,9rem)] bg-gradient-to-l from-transparent to-gold/80" />
      </p>
    </div>
  );
}

export default function HeroStage({
  zoneRef,
  onHost,
  onReady,
  onNoCanvas,
}: {
  /** Vùng sân khấu: từ đầu hero tới sentinel `data-stage-end`. */
  zoneRef: React.RefObject<HTMLElement | null>;
  onHost: (h: SceneHost | null) => void;
  onReady: () => void;
  onNoCanvas: () => void;
}) {
  const reduced = useReducedMotion();
  const l = useL();
  const webgl = useSyncExternalStore(noopSubscribe, webglSnapshot, () => true);
  const [canvasFailed, setCanvasFailed] = useState(false);
  const fallback = reduced || !webgl || canvasFailed;
  // Mobile (<768px): bỏ giàn đèn + parallax chuột, giữ nền, rèm, đĩa và sàn 3D để nhẹ và vẫn đúng không khí.
  const compact = useMediaQuery('(max-width: 767px)');
  const layers = compact ? LAYERS.filter((L) => L.key !== 'truss') : LAYERS;

  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pointer = useRef<PointerState>({ x: 0, y: 0 });
  const [inZone, setInZone] = useState(true);

  useEffect(() => {
    if (fallback) onNoCanvas();
  }, [fallback, onNoCanvas]);

  useEffect(() => {
    const el = zoneRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInZone(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [zoneRef]);

  // Parallax: chuột -> lerp trong rAF -> translate/scale từng lớp. Vòng rAF tự dừng khi đã hội tụ, pointermove đánh thức lại.
  useEffect(() => {
    if (fallback || compact || !inZone) return;
    const target = { x: pointer.current.x, y: pointer.current.y };
    let raf = 0;
    let last = performance.now();
    const apply = () => {
      const p = pointer.current;
      layerRefs.current.forEach((el, i) => {
        if (!el) return;
        const L = layers[i];
        el.style.transform = `translate3d(${p.x * L.depth * L.dx}px,${-p.y * L.depth * 0.5}px,0) scale(${L.scale})`;
      });
    };
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const k = 1 - Math.exp(-7 * dt);
      const p = pointer.current;
      p.x += (target.x - p.x) * k;
      p.y += (target.y - p.y) * k;
      apply();
      if (Math.abs(target.x - p.x) < 0.0008 && Math.abs(target.y - p.y) < 0.0008) {
        p.x = target.x;
        p.y = target.y;
        apply();
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    const onMove = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    apply();
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [fallback, compact, inZone, layers]);

  const layerEl = (L: Layer, i: number) => (
    // Bọc ngoài `data-stage-layer` do cảnh cuộn (GSAP) điều khiển; div trong do parallax chuột điều khiển (không giẫm transform nhau).
    <div key={L.key} data-stage-layer={L.key} className="absolute inset-0 will-change-transform">
      <div
        ref={(el) => {
          layerRefs.current[i] = el;
        }}
        className="absolute inset-0 will-change-transform"
        style={{ transform: `scale(${L.scale})` }}
      >
        <Image src={L.src} alt="" fill preload={i === 0} loading="eager" unoptimized sizes="100vw" className="object-cover" />
      </div>
    </div>
  );

  return (
    <>
      {/* Sân khấu cố định; chỉ hiện (và chạy frameloop) khi còn trong vùng sân khấu. */}
      <div
        aria-hidden="true"
        data-testid="stage"
        className="fixed inset-0 z-0 overflow-hidden bg-ink"
        style={{ visibility: inZone ? 'visible' : 'hidden' }}
      >
        {fallback ? (
          <Image
            src="/stage/hero-fallback.webp"
            alt=""
            fill
            preload
            loading="eager"
            unoptimized
            sizes="100vw"
            className="object-cover"
            style={{ objectPosition: '50% 100%', transform: 'translateY(-3%) scale(1.07)', transformOrigin: '50% 100%' }}
          />
        ) : (
          <>
            {layers.map(layerEl)}
            {/* Cảnh ③: lớp màu loang theo accent của đĩa đang chọn (opacity/--feat-accent do SceneFeatured điều khiển). */}
            <div
              data-featured-wash
              className="pointer-events-none absolute inset-0 opacity-0"
              style={{ background: 'radial-gradient(ellipse 62% 58% at 50% 46%, var(--feat-accent, #ffcf86) 0%, transparent 75%)' }}
            />
            <div className="absolute inset-0">
              <SceneBoundary onError={() => setCanvasFailed(true)}>
                <HeroScene inView={inZone} pointer={pointer} onHost={onHost} onReady={onReady} />
              </SceneBoundary>
            </div>
            {/* Vignette tĩnh (gradient, không blur/blend): rìa chìm vào bóng, giữa ấm. */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 75% 80% at 50% 50%, transparent 50%, rgba(5,4,3,0.62) 100%), linear-gradient(180deg, rgba(5,4,3,0.45) 0%, transparent 26%, transparent 86%, rgba(5,4,3,0.25) 100%)',
              }}
            />
          </>
        )}
      </div>

      <section aria-label={l('Mở màn', 'Opening stage')} className="relative z-10 h-[100svh] min-h-[640px] w-full">
        <HeroText hidden={fallback} subtitle={l('TIỆM ĐĨA THAN', 'VINYL RECORD SHOP')} />
        {!fallback && (
          <p data-hero-cue className="pointer-events-none absolute inset-x-0 bottom-[5.5vh] text-center font-serif text-[clamp(0.85rem,1.55vw,1.4rem)] tracking-[0.22em] text-[#e9cf9d]">
            {l('CUỘN ĐỂ BƯỚC VÀO', 'SCROLL TO ENTER')} <span className="font-sans">↓</span>
          </p>
        )}
        <Link
          href="/cua-hang"
          className="absolute bottom-[5vh] right-6 max-md:bottom-[12vh] max-md:left-1/2 max-md:right-auto max-md:-translate-x-1/2 rounded-full border border-gold/70 bg-ink/55 px-6 py-2.5 font-serif text-xs tracking-[0.2em] text-gold transition-colors hover:bg-gold hover:text-ink focus-visible:bg-gold focus-visible:text-ink md:right-12 md:text-sm"
        >
          {l('Vào cửa hàng', 'Enter the shop')}
        </Link>
      </section>
    </>
  );
}
