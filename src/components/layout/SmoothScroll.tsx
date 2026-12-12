'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/**
 * Lenis (cuộn mượt) đồng bộ với GSAP ScrollTrigger: lenis.on('scroll') -> ScrollTrigger.update,
 * gsap.ticker điều khiển lenis.raf. Tắt hoàn toàn khi prefers-reduced-motion.
 * Chỉ dùng ở trang chủ (các trang shop/giỏ/thanh toán không scroll-jacking).
 */
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    if (reduced) return;
    const lenis = new Lenis({ autoRaf: false, lerp: 0.085, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, [reduced]);

  return <>{children}</>;
}
