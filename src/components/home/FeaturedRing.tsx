'use client';

/**
 * Vòng 6 bìa nổi bật (cảnh ③) trong Canvas của sân khấu. Mọi trạng thái đến từ `featuredBridge` (gsap tween,
 * không React state theo khung hình): `enter`/`leave` (xuất hiện/rời đi), `pos` (vị trí vòng), `tint` (màu đèn).
 * Chia sẻ: một hình hộp bìa, một vật liệu cạnh/lưng, đĩa 12″ dùng chung geometry; texture bìa dùng chung với nhãn <Vinyl> (useCoverTexture, tối đa 2048px; ảnh gốc 1200px).
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { useCoverTexture } from '@/components/three/useCoverTexture';
import { Suspense, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import {
  Box3,
  BoxGeometry,
  Color,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Vector2,
  Vector3,
  type Group,
  type Object3D,
  type Texture,
} from 'three';
import Vinyl from '@/components/three/Vinyl';
import LightBeams from '@/components/three/LightBeams';
import {
  BASE_LIGHT,
  FEATURED,
  RING,
  TINT_MIX,
  armFeatured,
  featuredBridge,
  getFeaturedArmed,
  getFeaturedIndex,
  ringBaseY,
  ringScale,
  subscribeFeatured,
} from './featuredBridge';

const N = FEATURED.length;
const SLEEVE = 1.6;
const DEPTH = 0.06;
const { REC, OUT_IDLE, OUT_SEL } = RING;
const RX = 3.5;
const RZ = 2.6;
const FOV_TAN = Math.tan((30 * Math.PI) / 360);

const URLS = FEATURED.map((a) => a.coverSrc);
const wrap = (d: number) => ((((d + N / 2) % N) + N) % N) - N / 2;

const IDLE_FIRST_MS = 1200; // chờ hero ổn định rồi mới làm việc nền
const idle = (fn: () => void) => {
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 250 });
  else window.setTimeout(fn, 120);
};

// Số bìa đang được "làm nóng" (0 = chưa bắt đầu). Mỗi bìa được dựng thành một <WarmOne> riêng, mỗi lượt rảnh một bìa.
let warmCount = 0;
const warmListeners = new Set<() => void>();
function setWarm(n: number) {
  warmCount = n;
  warmListeners.forEach((l) => l());
}
const subscribeWarm = (cb: () => void) => {
  warmListeners.add(cb);
  return () => {
    warmListeners.delete(cb);
  };
};

/**
 * Chuẩn bị vòng bìa lúc nhàn rỗi, khi người dùng còn đang xem hero (vòng vẫn ẩn). Mỗi lượt rảnh làm MỘT bìa: tải ảnh, tạo
 * texture và đẩy lên GPU (qua chính `useCoverTexture`/drei, nên cùng khoá cache với nhãn <Vinyl> và vòng bìa sau này);
 * xong cả sáu bìa mới "lên đạn" để Ring dựng (texture đã có sẵn, không còn tải/upload đồng loạt) rồi biên dịch shader ở lượt riêng.
 * Trả về hàm huỷ. ScrollTrigger của cảnh ③ vẫn "lên đạn" như dự phòng (cuộn rất nhanh); `saveData` thì không tải trước.
 */
export function scheduleFeaturedPrewarm(): () => void {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return () => {};
  const timer = window.setTimeout(() => setWarm(1), IDLE_FIRST_MS);
  return () => {
    window.clearTimeout(timer);
    setWarm(0);
  };
}

/** Tải + upload một bìa (suspend tới khi sẵn sàng), rồi hẹn lượt rảnh kế tiếp. */
function WarmOne({ index }: { index: number }) {
  useCoverTexture(URLS[index]);
  useEffect(() => {
    let id = 0;
    const t = window.setTimeout(() => {
      id = window.requestAnimationFrame(() =>
        idle(() => {
          if (index + 1 < N) setWarm(index + 2);
          else armFeatured();
        }),
      );
    }, 160);
    return () => {
      window.clearTimeout(t);
      window.cancelAnimationFrame(id);
    };
  }, [index]);
  return null;
}

/** Chỉ dựng vòng bìa khi đã "lên đạn" (idle sau hero, hoặc cuộn tới gần cảnh ③). */
export default function FeaturedRing() {
  const armed = useSyncExternalStore(subscribeFeatured, getFeaturedArmed, () => false);
  const warm = useSyncExternalStore(subscribeWarm, () => warmCount, () => 0);
  if (armed) return <Ring />;
  return (
    <>
      {URLS.slice(0, warm).map((u, i) => (
        <Suspense key={u} fallback={null}>
          <WarmOne index={i} />
        </Suspense>
      ))}
    </>
  );
}

function Ring() {
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  // Một texture cho mỗi bìa, dùng chung với nhãn của <Vinyl> (cùng khoá cache theo URL trong useCoverTexture): 6 texture trên GPU, không phải 12.
  // N cố định theo catalog nên số hook không đổi giữa các lần render.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const loaded: Texture[] = URLS.map((u) => useCoverTexture(u));
  // Mảng mới ở mỗi lần render: giữ tham chiếu ổn định (theo uuid) để vật liệu/effect dọn dẹp không chạy lại khi đổi đĩa chọn.
  const coversKey = loaded.map((t) => t.uuid).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const covers = useMemo(() => loaded, [coversKey]);
  const selected = useSyncExternalStore(subscribeFeatured, getFeaturedIndex, () => 0);

  const root = useRef<Group>(null);
  const items = useRef<(Group | null)[]>([]);
  const recs = useRef<(Group | null)[]>([]);
  const beamsGroup = useRef<Group>(null);
  const raycaster = useMemo(() => new Raycaster(), []);
  const ndc = useMemo(() => new Vector2(), []);
  const box = useMemo(() => new Box3(), []);

  // Chọn bìa bằng chuột/chạm: canvas nằm dưới các section DOM nên SceneFeatured chuyển toạ độ con trỏ sang đây (tia từ camera).
  useEffect(() => {
    featuredBridge.pick = (cx, cy) => {
      const g = root.current;
      if (!g || !g.visible) return null;
      const r = gl.domElement.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -(((cy - r.top) / r.height) * 2 - 1));
      raycaster.setFromCamera(ndc, camera);
      // Tiền kiểm bằng hộp bao (rẻ) rồi mới giao tia sâu với các nhóm bị trúng.
      const list = (items.current.filter(Boolean) as Group[]).filter((it) => raycaster.ray.intersectsBox(box.setFromObject(it)));
      const hit = raycaster.intersectObjects(list, true)[0];
      if (!hit) return null;
      for (let o: Object3D | null = hit.object; o; o = o.parent) {
        const idx = list.indexOf(o as Group);
        if (idx >= 0) return items.current.indexOf(o as Group);
      }
      return null;
    };
    function coverPos(i: number) {
      const it = items.current[i];
      const g = root.current;
      if (!it || !g?.visible) return null;
      const r = gl.domElement.getBoundingClientRect();
      const v = it.getWorldPosition(new Vector3()).project(camera);
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    }
    window.__MATB_COVER_POS = coverPos;
    return () => {
      featuredBridge.pick = null;
      delete window.__MATB_COVER_POS;
    };
  }, [gl, camera, raycaster, ndc, box]);

  const geo = useMemo(() => new BoxGeometry(SLEEVE, SLEEVE, DEPTH), []);
  const edge = useMemo(() => new MeshStandardMaterial({ color: '#15110d', roughness: 0.8 }), []);
  const fronts = useMemo(
    () =>
      covers.map(
        (map) =>
          new MeshStandardMaterial({ map, emissiveMap: map, emissive: new Color('#ffffff'), emissiveIntensity: 0.3, roughness: 0.55, metalness: 0 }),
      ),
    [covers],
  );

  useEffect(() => {
    window.__MATB_GL = gl; // móc kiểm thử (gl.info)
    return () => {
      // Không giữ renderer sau khi Canvas bị gỡ (tránh ghim GPU context).
      if (window.__MATB_GL === gl) delete window.__MATB_GL;
    };
  }, [gl]);

  // Biên dịch shader ở lượt rảnh riêng (texture đã được WarmOne tải + upload từ trước, nên bước này chỉ còn là liên kết chương trình):
  // lượt này biên dịch shader (đồng bộ, vòng hiện tạm đúng lúc gọi vì `compile` chỉ duyệt đối tượng đang hiện; try/finally để không
  // bao giờ kẹt ở trạng thái hiện), Số đèn đã cố định nên không biên dịch lại.
  useEffect(() => {
    let cancelled = false;
    // Mỗi chương trình shader mới một lượt (liên kết là đồng bộ và nặng trên GPU yếu): cạnh bìa, mặt bìa, rồi phần còn lại của scene
    // (nhãn đĩa, tia sáng: thường đã có sẵn trong cache chương trình). Dùng mesh tạm (không gắn vào scene) với `scene` làm nguồn đèn.
    const safe = (fn: () => void) => () => {
      try {
        fn();
      } catch {
        /* compile ném đồng bộ: bỏ qua, shader sẽ biên dịch lúc hiện */
      }
    };
    const compileObj = (o: Object3D) => void gl.compileAsync(o, camera, scene).catch(() => {});
    const steps: (() => void)[] = [
      safe(() => compileObj(new Mesh(geo, edge))),
      safe(() => compileObj(new Mesh(geo, fronts[0]))),
      () => {
        const g = root.current;
        const was = g?.visible ?? false;
        if (g) g.visible = true;
        try {
          void gl.compileAsync(scene, camera).catch(() => {});
        } catch {
          /* bỏ qua */
        } finally {
          if (g) g.visible = was; // luôn trả lại: vòng không được kẹt ở trạng thái hiện
        }
      },
    ];
    // Cách nhau ≥160ms (và chờ lượt rảnh): requestIdleCallback có thể chạy dồn nhiều việc trong cùng một khoảng rảnh.
    let timer = 0;
    const next = (i: number) => {
      if (cancelled || i >= steps.length) return;
      timer = window.setTimeout(() => {
        idle(() => {
          if (cancelled) return;
          steps[i]();
          next(i + 1);
        });
      }, 160);
    };
    next(0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [gl, scene, camera, geo, edge, fronts]);

  useEffect(
    () => () => {
      // Đèn nằm lại trong Rig: tắt khi vòng bìa gỡ đi.
      if (featuredBridge.lights.key.current) featuredBridge.lights.key.current.intensity = 0;
      if (featuredBridge.lights.rim.current) featuredBridge.lights.rim.current.intensity = 0;
      geo.dispose();
      edge.dispose();
      fronts.forEach((m) => m.dispose());
      covers.forEach((t) => t.dispose());
      URLS.forEach((u) => useTexture.clear(u));
    },
    [geo, edge, fronts, covers],
  );

  const frontsRef = useRef<MeshStandardMaterial[]>([]);
  const tmp = useRef(new Color());
  useEffect(() => {
    frontsRef.current = fronts;
  }, [fronts]);
  useFrame(() => {
    const b = featuredBridge;
    const light = b.lights.key; // đèn do Rig dựng sẵn (xem featuredBridge.lights)
    const rim = b.lights.rim;
    const g = root.current;
    if (!g) return;
    const vis = b.enter > 0.002 && b.leave < 0.998;
    g.visible = vis;
    const heroMix = b.enter * (1 - b.leave);
    b.heroBeam.current.set(BASE_LIGHT).lerp(b.tint, heroMix * TINT_MIX);
    b.ringBeam.current.copy(b.tint).multiplyScalar(heroMix);
    if (!vis) {
      // Đèn luôn nằm trong scene (chỉ hạ cường độ): số đèn đổi sẽ làm three biên dịch lại mọi shader có ánh sáng.
      if (light.current) light.current.intensity = 0;
      if (rim.current) rim.current.intensity = 0;
      return;
    }

    const aspect = size.width / (size.height || 1);
    const z0 = Math.max(9, 2.8 / (2 * FOV_TAN * aspect));
    const visH = 2 * FOV_TAN * z0;
    const s = ringScale(visH, aspect);
    const e = 1 - Math.pow(1 - b.enter, 3);
    g.scale.setScalar(s * (0.78 + 0.22 * e));
    g.position.y = ringBaseY(s, visH) + (1 - e) * -5.5 + b.leave * 5.2;
    g.rotation.y = (1 - e) * -1.7;

    for (let i = 0; i < N; i++) {
      const it = items.current[i];
      const rc = recs.current[i];
      if (!it || !rc) continue;
      const d = wrap(i - b.pos);
      const th = (d * Math.PI * 2) / N;
      const sel = 1 - MathUtils.smoothstep(Math.abs(d), 0, 1);
      it.position.set(Math.sin(th) * RX, (1 - Math.cos(th)) * 0.32, (Math.cos(th) - 1) * RZ);
      it.rotation.y = th * 0.5;
      it.scale.setScalar(0.86 + 0.14 * sel);
      // Đĩa cũ tụt vào bìa sớm, đĩa mới chỉ trượt ra ở nửa sau của vòng xoay (sel² mềm): hai đĩa không đè nhau giữa chừng.
      rc.position.y = MathUtils.lerp(OUT_IDLE, OUT_SEL, MathUtils.smoothstep(sel, 0.3, 1));
      const k = 0.32 + 0.68 * sel;
      const m = frontsRef.current[i];
      if (m) {
        m.color.setScalar(k);
        m.emissiveIntensity = 0.3 * k;
      }
    }
    if (light.current) {
      light.current.color.copy(tmp.current.set(BASE_LIGHT).lerp(b.tint, TINT_MIX + 0.2));
      light.current.intensity = 14 * heroMix;
    }
    if (rim.current) {
      rim.current.color.copy(b.tint);
      rim.current.intensity = 10 * heroMix;
    }
    if (beamsGroup.current) beamsGroup.current.visible = heroMix > 0.01;
    invalidate();
  });

  return (
    <>
    <group ref={root} visible={false}>
      <group ref={beamsGroup} position={[0, 0.4, -4]}>
        <LightBeams count={3} height={8} radius={1.5} spread={1.7} intensity={0.9} animated colorRef={featuredBridge.ringBeam} />
      </group>
      {FEATURED.map((a, i) => (
        <group key={a.slug} ref={(el) => { items.current[i] = el; }}>
          <group ref={(el) => { recs.current[i] = el; }} position={[0, OUT_IDLE, 0]}>
            <Vinyl
              coverSrc={a.coverSrc}
              size={12}
              spinning={i === selected}
              rpm={33}
              rotation={[Math.PI / 2, 0, 0]}
              scale={REC}
            />
          </group>
          <mesh geometry={geo} material={[edge, edge, edge, edge, fronts[i], edge]} />
        </group>
      ))}
    </group>
    </>
  );
}
