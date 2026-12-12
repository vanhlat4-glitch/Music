'use client';

import Image from 'next/image';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { computeMatrix3d, type Point2D } from '@/lib/homography';

/** Tọa độ chuẩn hóa (0..1) của 4 góc bìa đĩa trên giá đỡ đồng trong ảnh nền 1344×756. */
const SLEEVE_CORNERS: readonly [Point2D, Point2D, Point2D, Point2D] = [
  { x: 0.3125, y: 0.3492 }, // trên-trái
  { x: 0.5409, y: 0.3201 }, // trên-phải
  { x: 0.5528, y: 0.6812 }, // dưới-phải
  { x: 0.3475, y: 0.7354 }, // dưới-trái
];

/** Tâm và tỷ lệ mâm đĩa than / nhãn đĩa trên máy hát trong ảnh nền 1344×756. */
const PLATTER = {
  cx: '70.68%',
  cy: '56.61%',
  discCx: '70.98%',
  discCy: '57.14%',
  discWidth: '19.94%',
  discSquashY: 0.39,
  labelWidth: '6.65%',
  squashY: 0.4,
} as const;

const SPIN_UP = 2.8;
const SPIN_DOWN = 1.6;
const REDUCED_FACTOR = 0.25;

export interface ListeningStageProps {
  coverSrc: string;
  albumTitle: string;
  artistName: string;
  rpm: 33 | 45;
  playing: boolean;
  /** 'fullscreen' phủ kín 100vw × 100dvh kiểu cover (desktop); 'inline' vừa khít khung 16:9 (mobile). */
  variant?: 'fullscreen' | 'inline';
  onReady?: () => void;
}

/**
 * Sân khấu phòng nghe dùng ảnh nền phòng máy hát loa kèn tĩnh, ghép động bìa album lên giá đỡ
 * theo ma trận phối cảnh 3D (homography) và quay đĩa than mang nhãn của chính album đó.
 */
export default function ListeningStage({
  coverSrc,
  albumTitle,
  artistName,
  rpm,
  playing,
  variant = 'fullscreen',
  onReady,
}: ListeningStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const discSpinRef = useRef<HTMLDivElement>(null);
  const labelSpinRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setBox({ w: r.width, h: r.height });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const matrix = useMemo(() => {
    if (box.w <= 0 || box.h <= 0) return null;
    const dst: [Point2D, Point2D, Point2D, Point2D] = [
      { x: SLEEVE_CORNERS[0].x * box.w, y: SLEEVE_CORNERS[0].y * box.h },
      { x: SLEEVE_CORNERS[1].x * box.w, y: SLEEVE_CORNERS[1].y * box.h },
      { x: SLEEVE_CORNERS[2].x * box.w, y: SLEEVE_CORNERS[2].y * box.h },
      { x: SLEEVE_CORNERS[3].x * box.w, y: SLEEVE_CORNERS[3].y * box.h },
    ];
    return computeMatrix3d(100, 100, dst);
  }, [box]);

  // Quay đĩa mượt theo thời gian thực với gia tốc tăng/giảm dần (33⅓ hoặc 45 RPM).
  const spinState = useRef({ angle: 0, speed: 0, playing, rpm, reduced });
  useEffect(() => {
    spinState.current.playing = playing;
    spinState.current.rpm = rpm;
    spinState.current.reduced = reduced;
  }, [playing, rpm, reduced]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const st = spinState.current;
      const targetDegPerSec = st.playing
        ? ((st.rpm * 360) / 60) * 0.42 * (st.reduced ? REDUCED_FACTOR : 1)
        : 0;
      const lambda = st.playing ? SPIN_UP : SPIN_DOWN;
      st.speed += (targetDegPerSec - st.speed) * (1 - Math.exp(-lambda * dt));
      if (!st.playing && Math.abs(st.speed) < 0.4) st.speed = 0;
      if (st.speed > 0) {
        st.angle = (st.angle + st.speed * dt) % 360;
        const rot = `rotate(${st.angle.toFixed(2)}deg)`;
        if (discSpinRef.current) discSpinRef.current.style.transform = rot;
        if (labelSpinRef.current) labelSpinRef.current.style.transform = rot;
      }
      if (st.playing || st.speed > 0) raf = requestAnimationFrame(tick);
      else raf = 0;
    };
    if (playing || spinState.current.speed > 0) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [playing]);

  return (
    <div
      data-testid="listening-stage"
      className="relative flex h-full w-full items-center justify-center overflow-hidden select-none"
    >
      <div
        ref={stageRef}
        className={
          variant === 'fullscreen'
            ? 'relative aspect-[16/9] h-[max(100dvh,calc(100vw*9/16))] w-[max(100vw,calc(100dvh*16/9))] shrink-0'
            : 'relative aspect-[16/9] w-full'
        }
      >
        <Image
          src="/stage/listening-room.webp"
          alt=""
          fill
          loading="eager"
          sizes="100vw"
          className="object-cover"
          onLoad={() => onReady?.()}
        />

        {/* Bìa album ghép lên giá đỡ đồng theo đúng phối cảnh */}
        {matrix && (
          <div
            aria-hidden="true"
            data-testid="stage-cover"
            className="pointer-events-none absolute left-0 top-0 overflow-hidden shadow-[0_6px_22px_rgba(0,0,0,0.45)]"
            style={{
              width: 100,
              height: 100,
              transformOrigin: '0 0',
              transform: matrix,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={coverSrc}
              alt={`Bìa đĩa ${albumTitle} — ${artistName}`}
              className="h-full w-full object-cover"
            />
            <span
              className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,236,195,0.12)_0%,transparent_48%,rgba(5,4,3,0.24)_100%)] ring-1 ring-inset ring-black/25"
            />
          </div>
        )}

        {/* Hai ngàm đồng phía trước của giá đỡ giữ mép dưới bìa đĩa */}
        <Image
          src="/stage/listening-prongs.webp"
          alt=""
          width={150}
          height={60}
          unoptimized
          aria-hidden="true"
          className="pointer-events-none absolute z-10"
          style={{
            left: '40.18%',
            top: '66.14%',
            width: '11.16%',
            height: '7.94%',
          }}
        />

        {/* Lớp vân xoay nhẹ trên mặt rãnh đĩa than (che vùng cần đọc ở góc dưới-phải) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 aspect-square"
          style={{
            left: PLATTER.discCx,
            top: PLATTER.discCy,
            width: PLATTER.discWidth,
            transform: `translate(-50%, -50%) scaleY(${PLATTER.discSquashY})`,
            WebkitMaskImage:
              'conic-gradient(from 92deg, transparent 0deg, transparent 48deg, black 64deg, black 352deg, transparent 360deg)',
            maskImage:
              'conic-gradient(from 92deg, transparent 0deg, transparent 48deg, black 64deg, black 352deg, transparent 360deg)',
          }}
        >
          <div
            ref={discSpinRef}
            className="h-full w-full rounded-full opacity-35 will-change-transform"
            style={{
              backgroundImage:
                'conic-gradient(from 0deg, rgba(255,220,165,0.22) 0deg, transparent 35deg, transparent 150deg, rgba(255,220,165,0.18) 185deg, transparent 225deg, transparent 340deg)',
              WebkitMaskImage: 'radial-gradient(circle, transparent 0 33%, black 34% 98%, transparent 100%)',
              maskImage: 'radial-gradient(circle, transparent 0 33%, black 34% 98%, transparent 100%)',
            }}
          />
        </div>

        {/* Nhãn giữa đĩa than xoay theo nhạc trên mâm máy hát */}
        <div
          aria-hidden="true"
          data-testid="stage-vinyl-label"
          className="pointer-events-none absolute z-20 aspect-square"
          style={{
            left: PLATTER.cx,
            top: PLATTER.cy,
            width: PLATTER.labelWidth,
            transform: `translate(-50%, -50%) scaleY(${PLATTER.squashY})`,
          }}
        >
          <div
            ref={labelSpinRef}
            className="relative h-full w-full overflow-hidden rounded-full border border-gold/45 bg-ink shadow-[inset_0_0_8px_rgba(0,0,0,0.65)] will-change-transform"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverSrc} alt="" className="h-full w-full object-cover" />
            <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,transparent_58%,rgba(5,4,3,0.45)_100%)]" />
            <span className="absolute inset-[14%] rounded-full border border-gold/35" />
            {/* Trục giữ đĩa */}
            <span className="absolute left-1/2 top-1/2 size-[14%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber/70 bg-gradient-to-br from-cream to-gold shadow-sm" />
          </div>
        </div>
      </div>
    </div>
  );
}
