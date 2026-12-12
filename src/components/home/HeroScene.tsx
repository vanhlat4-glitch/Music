'use client';

import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Preload } from '@react-three/drei';
import { AdditiveBlending, CanvasTexture, MathUtils, SRGBColorSpace, type Group, type Mesh, type Texture } from 'three';
import Vinyl from '@/components/three/Vinyl';
import LightBeams from '@/components/three/LightBeams';
import Dust from '@/components/three/Dust';
import StageEnvironment from '@/components/three/StageEnvironment';
import FrameCounter from '@/components/three/FrameCounter';
import FeaturedRing, { scheduleFeaturedPrewarm } from './FeaturedRing';
import { RING, featuredBridge, ringBaseY, ringScale } from './featuredBridge';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { drawBackLabel, drawHeroLabel, redrawBackLabelWhenFontReady, redrawHeroLabelWhenFontReady } from './heroLabel';
import type { PointerState } from './HeroStage';
import type { SceneHost, StageRig } from './HomeExperience';

const FOV = 30;
const TAN = Math.tan((FOV * Math.PI) / 360);
const TILT = (8 * Math.PI) / 180;
const CAM_DOLLY = 0.22; // cảnh ②: z giảm tối đa 22%
const SETTLE_DROP = 4.5; // cảnh ③: đĩa hero chìm xuống (đơn vị cảnh) khi settle = 1

/**
 * Lớp phủ đĩa (đứng yên; chỉ nhãn + rãnh quay bên dưới, giống phản chiếu thật):
 * - sheen: hai thùy sáng đối diện nhau, cos² mượt, alpha tối đa ~0.22, trắng ấm (cộng sáng);
 * - rings: nhiều vòng rãnh mảnh (xen kẽ tối/sáng, độ tương phản thấp) vẽ ở độ phân giải cao + mipmap để không răng cưa;
 * - rim: viền vàng sáng ở phía đèn.
 */
function useDiscTextures() {
  const tex = useMemo(() => {
    const SZ = 1024;
    const mk = (n = SZ) => {
      const c = document.createElement('canvas');
      c.width = c.height = n;
      return c;
    };
    // Thùy sáng: góc trên-trái và dưới-phải (đối xứng qua tâm).
    const sheen = mk(512);
    const sg = sheen.getContext('2d')!;
    const img = sg.createImageData(512, 512);
    const A0 = Math.atan2(-1, -0.8); // hướng thùy chính (canvas y xuống)
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 512; x++) {
        const dx = (x - 255.5) / 256;
        const dy = (y - 255.5) / 256;
        const r = Math.hypot(dx, dy);
        const i = (y * 512 + x) * 4;
        const lobe = Math.pow(0.5 + 0.5 * Math.cos(2 * (Math.atan2(dy, dx) - A0)), 4); // cos² mượt
        const radial = Math.min(1, Math.max(0, (r - 0.34) / 0.12)) * (0.55 + 0.45 * r);
        const a = r > 1 ? 0 : 0.26 * lobe * radial;
        img.data[i] = 255;
        img.data[i + 1] = 238;
        img.data[i + 2] = 205;
        img.data[i + 3] = Math.round(a * 255);
      }
    sg.putImageData(img, 0, 0);

    // Rãnh: vòng mảnh tối/sáng xen kẽ, ~3-4px ở kích thước hiển thị hero.
    const rings = mk(2048);
    const rg = rings.getContext('2d')!;
    rg.translate(1024, 1024);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let r = 0.37 * 1024; r < 1024 * 0.985; r += 9) {
      const dark = 0.3 + rnd() * 0.3;
      rg.lineWidth = 3.2;
      rg.strokeStyle = `rgba(0,0,0,${dark})`;
      rg.beginPath();
      rg.arc(0, 0, r, 0, Math.PI * 2);
      rg.stroke();
      rg.lineWidth = 2.2;
      rg.strokeStyle = `rgba(255,236,200,${0.02 + rnd() * 0.04})`;
      rg.beginPath();
      rg.arc(0, 0, r + 4.6, 0, Math.PI * 2);
      rg.stroke();
    }

    const rim = mk(512);
    const h = rim.getContext('2d')!;
    const rc = h.createConicGradient(-2.4, 256, 256);
    for (const [o, a] of [[0, 0.15], [0.12, 1], [0.3, 0.2], [0.5, 0.06], [0.75, 0.25], [0.9, 0.7], [1, 0.15]] as [number, number][])
      rc.addColorStop(o, `rgba(255,206,120,${a})`);
    h.fillStyle = rc;
    h.fillRect(0, 0, 512, 512);
    const t = { sheen: new CanvasTexture(sheen), rings: new CanvasTexture(rings), rim: new CanvasTexture(rim) };
    t.rings.anisotropy = 8;
    for (const x of Object.values(t)) x.colorSpace = SRGBColorSpace; // texture màu: giải mã sRGB cho đúng
    return t;
  }, []);
  useEffect(
    () => () => {
      tex.sheen.dispose();
      tex.rings.dispose();
      tex.rim.dispose();
    },
    [tex],
  );
  return tex;
}

/** Bóng mềm trên sàn (không dùng StageFloor: sàn đã có trong ảnh nền, bóng chỉ cần đúng chỗ). */
function useShadowTexture() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.translate(256, 64);
    g.scale(1, 0.25);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(0,0,0,0.92)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(-256, -256, 512, 512);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Lớp phủ đĩa (rãnh / ánh / viền) cho một mặt; `back` = mặt dưới (cùng texture, đảo hướng) để lật đĩa vẫn "sang". */
function DiscOverlays({ tex, back = false }: { tex: ReturnType<typeof useDiscTextures>; back?: boolean }) {
  const sgn = back ? -1 : 1;
  const rot: [number, number, number] = [(-sgn * Math.PI) / 2, 0, 0];
  return (
    <>
      <mesh position={[0, 0.0125 * sgn, 0]} rotation={rot}>
        <circleGeometry args={[0.99, 96]} />
        <meshBasicMaterial map={tex.rings} transparent depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.0135 * sgn, 0]} rotation={rot}>
        <circleGeometry args={[0.99, 64]} />
        <meshBasicMaterial map={tex.sheen} transparent depthWrite={false} blending={AdditiveBlending} />
      </mesh>
      <mesh position={[0, 0.011 * sgn, 0]} rotation={rot}>
        <ringGeometry args={[0.968, 1.012, 96]} />
        <meshBasicMaterial map={tex.rim} transparent depthWrite={false} blending={AdditiveBlending} opacity={0.95} />
      </mesh>
    </>
  );
}

/** Chỉ mount khi cả đĩa lẫn texture nhãn đã sẵn sàng (cùng Suspense); báo sau khung hình thật đầu tiên. */
function FirstFrame({ onFrame }: { onFrame: () => void }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    onFrame();
  });
  return null;
}

function Rig({
  pointer,
  onHost,
  onReady,
}: {
  pointer: React.RefObject<PointerState>;
  onHost: (h: SceneHost | null) => void;
  onReady: () => void;
}) {
  if (typeof window !== 'undefined' && window.__MATB_FAIL_CANVAS) throw new Error('MATB_FAIL_CANVAS (test hook)');
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const label = useMemo(() => drawHeroLabel(), []);
  const backLabel = useMemo(() => drawBackLabel(), []);
  const shadowTex = useShadowTexture();
  const sheenTex = useDiscTextures();
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);

  // Móc kiểm thử (chỉ đọc): đếm đèn trong scene để e2e kiểm số đèn không đổi lúc vòng bìa dựng.
  useEffect(() => {
    window.__MATB_LIGHT_COUNT = () => {
      let n = 0;
      scene.traverse((o) => {
        if ((o as { isLight?: boolean }).isLight) n++;
      });
      return n;
    };
    return () => {
      delete window.__MATB_LIGHT_COUNT;
    };
  }, [scene]);

  // Móc kiểm thử (chỉ đọc): tiến độ lật đĩa (0..1), có máy quay đĩa trong scene không.
  useEffect(() => {
    window.__MATB_VINYL = () => {
      const g = sceneRef.current;
      return {
        flip: g ? g.rotation.x / Math.PI : 0,
        scale: g ? g.scale.x : 1,
        y: g ? g.position.y : 0,
        turntable: !!scene.getObjectByName('turntable'),
      };
    };
    return () => {
      delete window.__MATB_VINYL;
    };
  }, [scene]);

  const sceneRef = useRef<Group>(null); // do các cảnh sau điều khiển

  // Nhãn được vẽ ngay (không chặn khung đầu); nếu phông Playfair (subset tiếng Việt) chưa sẵn sàng thì
  // vẽ lại khi tải xong và thay ảnh của texture nhãn tại chỗ (không đổi URL -> không Suspense lại).
  useEffect(() => {
    let alive = true;
    const swap = (from: string, redraw: () => Promise<string | null>) =>
      void redraw().then((url) => {
        if (!alive || !url) return;
        const img = new Image();
        img.onload = () => {
          if (!alive) return;
          sceneRef.current?.traverse((o) => {
            const m = (o as Mesh).material as { map?: Texture | null } | undefined;
            const map = m?.map;
            if (map && (map.image as HTMLImageElement | undefined)?.src === from) {
              map.image = img;
              map.needsUpdate = true;
            }
          });
          invalidate();
        };
        img.src = url;
      });
    swap(label, redrawHeroLabelWhenFontReady);
    swap(backLabel, redrawBackLabelWhenFontReady);
    return () => {
      alive = false;
    };
  }, [label, backLabel, invalidate]);
  const wrapRef = useRef<Group>(null);
  const vinylYRef = useRef(0);
  const spinRef = useRef<Group | null>(null); // nhóm quay của đĩa (để đưa nhãn về đúng góc trước khi lật)
  const onSpinGroup = useCallback((g: Group | null) => {
    spinRef.current = g;
  }, []);
  const heroSpin = useRef(true);
  const [heroSpinning, setHeroSpinning] = useState(true); // đĩa quay chậm tới khi bắt đầu lật
  // Kích thước khung (đổi theo tỉ lệ) cho các getter của rig; cập nhật mỗi lần render.
  const frame = useRef({ z: 9, visH: 4.82, aspect: 1.6 });
  const rig = useMemo<StageRig>(
    () => ({
      hero: 1,
      dolly: 0,
      settle: 0,
      get vinylY() {
        return vinylYRef.current;
      },
      // Tâm + tỉ lệ của bìa-đĩa đang chọn trong vòng nổi bật (cùng công thức FeaturedRing) -> đích của đĩa hero.
      get ringRecordY() {
        const { visH, aspect } = frame.current;
        const s = ringScale(visH, aspect);
        return ringBaseY(s, visH) + RING.OUT_SEL * s;
      },
      get ringRecordScale() {
        const { visH, aspect } = frame.current;
        return RING.REC * ringScale(visH, aspect);
      },
    }),
    [],
  );
  const tiltRef = useRef<Group>(null);
  const bobRef = useRef<Group>(null);
  const shadowRef = useRef<Group>(null);
  const shown = useRef(false); // đĩa đã render khung đầu tiên
  const prewarmCancel = useRef<(() => void) | null>(null);
  useEffect(() => () => prewarmCancel.current?.(), []);
  const appear = useRef(0); // 0..1: làm hiện đĩa + bóng mượt, không bật ra đột ngột
  const shadowMat = useRef<{ opacity: number } | null>(null);

  const aspect = size.width / (size.height || 1);
  const z = Math.max(9, 2.8 / (2 * TAN * aspect));
  const visH = 2 * TAN * z;
  const vinylY = -0.07 * visH;
  const shadowY = -0.356 * visH;

  useEffect(() => {
    camera.position.set(0, 0, z);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, z, invalidate]);

  useEffect(() => {
    vinylYRef.current = vinylY;
    frame.current = { z, visH, aspect };
  }, [vinylY, z, visH, aspect]);

  useEffect(() => {
    onHost({ vinyl: sceneRef, camera, rig });
    return () => onHost(null);
  }, [onHost, camera, rig]);

  useFrame(({ clock, camera: cam }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    const p = pointer.current;
    appear.current = MathUtils.damp(appear.current, shown.current ? 1 : 0, 3.2, dt);
    const ap = appear.current;
    if (bobRef.current) bobRef.current.scale.setScalar(0.88 + 0.12 * ap);
    const hero = rig.hero;
    // Đĩa quay chậm tới khi bắt đầu lật; lúc lật nhãn được đưa về đúng góc để chữ "MẶT B" đứng thẳng (cảnh ② tween nhóm ngoài).
    const g = sceneRef.current;
    const flipping = !!g && g.rotation.x > 0.02;
    const wantSpin = !flipping && rig.settle < 0.5;
    if (wantSpin !== heroSpin.current) {
      heroSpin.current = wantSpin;
      setHeroSpinning(wantSpin); // chỉ đổi ở ngưỡng, không theo khung hình
    }
    const sp = spinRef.current;
    if (sp && flipping) sp.rotation.y = MathUtils.damp(sp.rotation.y, Math.round(sp.rotation.y / (Math.PI * 2)) * Math.PI * 2, 5, dt);
    const bob = Math.sin(t * 0.9) * 0.05 * (reduced ? 0 : 1) * hero;
    if (bobRef.current) bobRef.current.position.y = bob;
    if (tiltRef.current) {
      tiltRef.current.rotation.y = MathUtils.clamp(p.x, -1, 1) * TILT * hero;
      tiltRef.current.rotation.x = MathUtils.clamp(p.y, -1, 1) * TILT * hero;
    }
    if (shadowRef.current) {
      const s = 1 - bob * 1.2;
      shadowRef.current.scale.set(s, 1, 1);
    }
    if (shadowMat.current) shadowMat.current.opacity = (1 - bob * 1.5) * ap * hero;

    // Cảnh ③: `settle` đẩy đĩa hero chìm xuống (vòng bìa trồi lên thế chỗ) và trả camera về góc thẳng.
    const settle = rig.settle;
    if (wrapRef.current) {
      wrapRef.current.position.y = vinylYRef.current - SETTLE_DROP * settle * settle * settle;
      wrapRef.current.visible = settle < 0.995;
    }

    // Camera: chỉ tiến lại (cảnh ②); hero = camera ban đầu.
    cam.position.z = z * (1 - CAM_DOLLY * rig.dolly * (1 - settle));
  });

  return (
    <>
      <ambientLight intensity={0.05} color="#ffd9a0" />
      <directionalLight position={[0, 6, 5]} intensity={0.5} color="#ffd9a0" />
      <directionalLight position={[-5, 1, 4]} intensity={0.4} color="#ffb070" />
      <StageEnvironment intensity={0.18} />
      <pointLight position={[0, 3.5, 3]} intensity={7} color="#ffe0a8" />

      <group ref={shadowRef} position={[0, shadowY, -0.1]}>
        <mesh scale={[3.5, 0.62, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={shadowTex}
            transparent
            depthWrite={false}
            ref={(m) => {
              shadowMat.current = m;
            }}
          />
        </mesh>
      </group>

      <group ref={wrapRef} position={[0, vinylY, 0]}>
      <group ref={sceneRef}>
        <group ref={tiltRef}>
          <group ref={bobRef}>
            <group rotation={[Math.PI / 2 - 0.1, 0, 0]}>
              <Suspense fallback={null}>
              <Vinyl coverSrc={label} backCoverSrc={backLabel} onSpinGroup={onSpinGroup} size={12} spinning={heroSpinning} rpm={33} />
              <DiscOverlays tex={sheenTex} />
              <DiscOverlays tex={sheenTex} back />
              <FirstFrame
                onFrame={() => {
                  shown.current = true;
                  onReady();
                  // Biên dịch trước shader + đẩy texture nhãn mặt sau lên GPU trước khi cảnh ② cần lật (không giật lần đầu).
                  void gl.compileAsync(scene, camera).catch(() => {});
                  // Lúc nhàn rỗi: tải/giải mã bìa + dựng vòng nổi bật (còn ẩn) sớm, để cuộn tới cảnh ③ không giật.
                  prewarmCancel.current?.();
                  prewarmCancel.current = scheduleFeaturedPrewarm();
                }}
              />
              </Suspense>
            </group>
          </group>
        </group>
      </group>
      </group>

      <group position={[0, 0.6, -1]}>
        <LightBeams count={5} height={9} radius={1.6} spread={3} intensity={0.35} animated colorRef={featuredBridge.heroBeam} />
      </group>
      {/* Hai đèn của cảnh ③ dựng sẵn từ khung đầu (cường độ 0): số đèn không đổi khi vòng bìa dựng. */}
      <pointLight ref={(l) => { featuredBridge.lights.key.current = l; }} position={[0, 1.2, 4.6]} distance={14} decay={1.6} intensity={0} />
      <pointLight ref={(l) => { featuredBridge.lights.rim.current = l; }} position={[0, 2.4, -3.5]} distance={12} decay={1.6} intensity={0} />
      <Suspense fallback={null}>
        <FeaturedRing />
      </Suspense>
      <FrameCounter />
      <Preload all />
      <Dust count={120} area={[9, 5, 4]} position={[0, 0.2, 0.5]} size={2.5} />
    </>
  );
}

export default function HeroScene({
  inView,
  pointer,
  onHost,
  onReady,
}: {
  inView: boolean;
  pointer: React.RefObject<PointerState>;
  onHost: (h: SceneHost | null) => void;
  onReady: () => void;
}) {
  // Store R3F lấy qua onCreated; vòng lặp được bật/tắt bằng effect ở cây React NGOÀI: khi route bị ẩn
  // (Activity của cacheComponents) cleanup chạy -> 'never'; khi hiện lại effect chạy lại -> khôi phục.
  const store = useRef<RootState | null>(null);
  const want = useRef<'always' | 'never'>('never');
  useEffect(() => {
    want.current = inView ? 'always' : 'never';
    store.current?.setFrameloop(want.current);
    if (inView) store.current?.invalidate();
    return () => store.current?.setFrameloop('never');
  }, [inView]);
  return (
    <Canvas
      dpr={[1, 1.5]}
      onCreated={(s) => {
        store.current = s;
        s.setFrameloop(want.current);
      }}
      frameloop={inView ? 'always' : 'never'}
      camera={{ fov: FOV, position: [0, 0, 9], near: 0.1, far: 50 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      style={{ background: 'transparent' }}
    >
      <Rig pointer={pointer} onHost={onHost} onReady={onReady} />
    </Canvas>
  );
}
