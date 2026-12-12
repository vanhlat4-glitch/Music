'use client';

/**
 * HomeExperience — khung trang chủ.
 *
 * ## Đăng ký cảnh (Task 11, 13, 14)
 *
 *   const { registerScene } = useHome();
 *   useEffect(() => registerScene('curtain', ({ timeline, vinyl, camera }) => {
 *     timeline.to(vinyl.current!.position, { y: 1, scrollTrigger: {...} });
 *   }), [registerScene]);
 *
 * - `registerScene(id, build)` trả về hàm huỷ đăng ký (dùng làm cleanup của useEffect).
 * - `build(ctx)` chạy MỘT lần khi cảnh 3D sẵn sàng (hoặc ngay nếu đã sẵn sàng), bên trong một `gsap.context()`
 *   riêng của cảnh; `ctx.timeline` là gsap.core.Timeline mới (paused), `ctx.vinyl` là ref tới <group> ngoài cùng
 *   của đĩa (vị trí/xoay/scale do cảnh điều khiển; nghiêng theo chuột + lơ lửng nằm ở group con),
 *   `ctx.camera` là camera của Canvas, `ctx.rig` là StageRig (rèm/giàn là lớp DOM `[data-stage-layer="…"]`, tween trực tiếp).
 * - Huỷ đăng ký / Canvas bị gỡ => `context.revert()`: mọi tween, ScrollTrigger con bị kill VÀ đĩa/camera trả về
 *   trạng thái ban đầu, nên StrictMode / gắn lại không bị chồng tween. Sau mỗi lần build có ScrollTrigger.refresh().
 * - Không có WebGL / reduced-motion / Canvas lỗi: build không bao giờ được gọi — cảnh cần bản HTML dự phòng.
 *
 * ## Vùng sân khấu (Ruling R7)
 *
 * Sân khấu cố định (lớp DOM + Canvas) hiện và chạy frameloop suốt "vùng sân khấu": từ đầu hero tới phần tử
 * `<div data-stage-end />` do HomeExperience render SAU mọi cảnh sân khấu. Các cảnh sân khấu (rèm mở, carousel
 * nổi bật...) phải truyền section của mình làm `children` của <HomeExperience> (được render trong vùng, trước
 * sentinel). Các section sau sentinel (thể loại, nghệ sĩ, vì sao, kết) truyền qua prop `after` và cuộn như trang
 * thường (sân khấu ẩn + frameloop dừng). Cảnh ② (SceneCurtain = "Lật sang Mặt B") luôn là cảnh sân khấu đầu tiên, rồi tới cảnh ③ (SceneFeatured); `children` nối tiếp sau đó.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type * as THREE from 'three';
import { createContext, useEffect, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { maybeStartFpsMeter } from '@/lib/fpsMeter';
import SmoothScroll from '@/components/layout/SmoothScroll';
import HeroStage from './HeroStage';
import Loader from './Loader';
import SceneCurtain from './SceneCurtain';
import SceneFeatured from './SceneFeatured';

/**
 * Trạng thái "nền" của rig 3D mà cảnh có thể tween (số thường, không phải React state; HeroScene đọc mỗi khung hình).
 * - `hero`: 1 = đĩa lơ lửng tự do (nhấp nhô + nghiêng theo chuột + bóng sàn); 0 = cảnh toàn quyền điều khiển nhóm `vinyl`.
 * - `dolly`: 0..1 camera tiến lại (z giảm ~22%).
 * - `settle`: 0..1 do cảnh ③ dùng: đĩa hero chìm xuống (vòng bìa trồi lên thế chỗ), camera trả về góc thẳng (hệ số nhân lên `dolly`).
 * - `ringRecordY` / `ringRecordScale`: Y thế giới + tỉ lệ của đĩa đang chọn trong vòng nổi bật — đích để cảnh ② đưa đĩa hero tới
 *   (`vinyl.position.y = ringRecordY - vinylY`, `vinyl.scale = ringRecordScale`) cho khớp liền mạch với cảnh ③.
 */
export interface StageRig {
  hero: number;
  dolly: number;
  settle: number;
  /** Y thế giới của nhóm bọc đĩa (đổi theo tỉ lệ khung); `vinyl.position` là độ lệch tương đối so với nó. */
  readonly vinylY: number;
  readonly ringRecordY: number;
  readonly ringRecordScale: number;
}
export interface SceneContext {
  timeline: gsap.core.Timeline;
  vinyl: React.RefObject<THREE.Group | null>;
  camera: THREE.Camera;
  rig: StageRig;
}
/** Có thể trả về hàm dọn dẹp, chạy khi cảnh bị revert (huỷ đăng ký / Canvas gỡ). */
export type SceneBuilder = (ctx: SceneContext) => void | (() => void);
export interface HomeApi {
  registerScene: (id: string, build: SceneBuilder) => () => void;
}
/** Dùng nội bộ bởi HeroStage khi Canvas sẵn sàng. */
export interface SceneHost {
  vinyl: React.RefObject<THREE.Group | null>;
  camera: THREE.Camera;
  rig: StageRig;
}

const HomeContext = createContext<HomeApi | null>(null);
export function useHome(): HomeApi {
  const v = useContext(HomeContext);
  if (!v) throw new Error('useHome phải nằm trong <HomeExperience>');
  return v;
}

export default function HomeExperience({
  children,
  after,
}: {
  /** Section của các cảnh sân khấu (render trong vùng sân khấu). */
  children?: React.ReactNode;
  /** Section sau vùng sân khấu (trang thường). */
  after?: React.ReactNode;
}) {
  const builders = useRef(new Map<string, SceneBuilder>());
  const contexts = useRef(new Map<string, gsap.Context>());
  const host = useRef<SceneHost | null>(null);
  const [ready, setReady] = useState(false);
  const [skipLoader, setSkipLoader] = useState(false);
  const zone = useRef<HTMLDivElement>(null);

  const run = useCallback((id: string) => {
    const h = host.current;
    const build = builders.current.get(id);
    if (!h || !build || contexts.current.has(id)) return;
    const ctx = gsap.context(() => {
      const timeline = gsap.timeline({ paused: true });
      return build({ timeline, vinyl: h.vinyl, camera: h.camera, rig: h.rig });
    });
    contexts.current.set(id, ctx);
    ScrollTrigger.refresh();
  }, []);

  const registerScene = useCallback(
    (id: string, build: SceneBuilder) => {
      builders.current.set(id, build);
      run(id);
      return () => {
        builders.current.delete(id);
        contexts.current.get(id)?.revert();
        contexts.current.delete(id);
      };
    },
    [run],
  );

  const attachHost = useCallback(
    (h: SceneHost | null) => {
      host.current = h;
      if (h) builders.current.forEach((_, id) => run(id));
      else {
        contexts.current.forEach((c) => c.revert());
        contexts.current.clear();
      }
    },
    [run],
  );

  // Header cố định: nền mờ dần khi cuộn; ScrollTrigger làm mới sau khi font tải xong (đổi chiều cao chữ => lệch vị trí ghim).
  useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });
    let on = false;
    const onScroll = () => {
      const next = window.scrollY > 80;
      if (next === on) return;
      on = next;
      document.body.toggleAttribute('data-home-scrolled', next);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    void document.fonts.ready.then(() => ScrollTrigger.refresh());
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.body.removeAttribute('data-home-scrolled');
    };
  }, []);

  useEffect(() => maybeStartFpsMeter(), []); // chỉ chạy khi URL có ?fps=1

  const handleReady = useCallback(() => setReady(true), []);
  const handleNoCanvas = useCallback(() => setSkipLoader(true), []);
  const api = useMemo<HomeApi>(() => ({ registerScene }), [registerScene]);

  return (
    <SmoothScroll>
      <HomeContext.Provider value={api}>
        <div data-home-hero>
          <div ref={zone} data-stage-zone>
            <HeroStage zoneRef={zone} onHost={attachHost} onReady={handleReady} onNoCanvas={handleNoCanvas} />
            <SceneCurtain />
            <SceneFeatured />
            {children}
            <div data-stage-end aria-hidden="true" />
          </div>
          {after}
          <Loader ready={ready} skip={skipLoader} />
        </div>
      </HomeContext.Provider>
    </SmoothScroll>
  );
}
