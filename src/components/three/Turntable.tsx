'use client';

import { RoundedBox } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type Ref } from 'react';
import { BoxGeometry, CylinderGeometry, Group, MathUtils, MeshStandardMaterial, Object3D } from 'three';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { getBrushedMetalTexture, getWoodTexture } from './procedural';

export type TurntableState = 'idle' | 'armMoving' | 'playing';

export interface TurntableProps {
  state: TurntableState;
  /** Gọi một lần khi đầu kim chạm tới đĩa. */
  onArmDown?: () => void;
  /**
   * Neo (không quay) đặt đúng tâm đĩa trên mâm. Vinyl đặt vào đây sẽ nằm khít trên thảm
   * (gốc của <Vinyl> = mặt phẳng giữa của đĩa). Mâm tự quay khi state === 'playing'.
   */
  platterRef?: Ref<Object3D>;
  /**
   * Đổi giá trị (khác 0 -> khác 0) khi cần đọc đang trên đĩa thì cần nhấc lên và đặt lại ("giật nhẹ", đổi bài).
   * 0 / undefined = không có bài.
   */
  jumpKey?: number;
}

// Kích thước (đơn vị cảnh; đĩa 12″ bán kính 1).
const PLINTH = { w: 3.5, h: 0.26, d: 2.7 };
const FEET = 0.03;
const TOP = FEET + PLINTH.h; // mặt trên đế = 0.29
const PLATTER_R = 1.06;
const MAT_TOP = TOP + 0.08; // mặt trên thảm = 0.37
const SEAT_Y = MAT_TOP + 0.01; // tâm đĩa (dày 0.02)

// Cần đọc
const PIVOT = { x: 1.3, z: -0.9 };
const ARM_Y = TOP + 0.15; // độ cao ống cần tại trục
const ARM_LEN = 1.5;
/**
 * Góc quay quanh trục Y của cần (0 = cần chỉ +Z).
 * REST: đầu kim nằm ngoài mâm (khoảng (1.51, 0.59), cách tâm ~1.6 > 1.06).
 * PLAY: đầu kim ở bán kính ~0.75 so với tâm đĩa ((0.61, 0.43)) = trên vùng rãnh.
 */
const REST_YAW = 0.14;
const PLAY_YAW = -0.48;
const LIFT = 0.06; // rad quanh trục X: nâng đầu kim khi ở nghỉ / khi quét qua
const ARM_TIME = 0.8; // giây cho một lần quét (nghỉ <-> đĩa)
const ARM_TIME_REDUCED = 0.35; // prefers-reduced-motion: quét nhanh hơn, không rung

const PLATTER_SPEED = ((33.333 * Math.PI * 2) / 60) * 0.6; // cùng quy ước với Vinyl
const SPIN_UP = 2.4;
const SPIN_DOWN = 1.5;

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smoothstep = (a: number, b: number, x: number) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export default function Turntable({ state, onArmDown, platterRef, jumpKey = 0 }: TurntableProps) {
  const woodMap = useMemo(
    () => getWoodTexture({ key: 'walnut', base: [96, 58, 34], size: [1024, 512], repeat: [1, 1] }),
    [],
  );
  const metalMap = useMemo(() => getBrushedMetalTexture(), []);

  const armYaw = useRef<Group>(null);
  const armLift = useRef<Group>(null);
  const platter = useRef<Group>(null);
  const progress = useRef(state === 'idle' ? 0 : 1); // 0 = nghỉ, 1 = trên đĩa
  const arrived = useRef(state !== 'idle'); // đã báo onArmDown cho lần hạ này chưa
  const platterSpeed = useRef(0);
  const jump = useRef(1); // 0..1 tiến trình cú giật; 1 = không chạy
  const prevJumpKey = useRef(jumpKey);
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();
  const shared = useMemo(
    () => ({
      footGeo: new CylinderGeometry(0.09, 0.1, FEET, 16),
      footMat: new MeshStandardMaterial({ color: '#141210', roughness: 0.6 }),
      markGeo: new BoxGeometry(0.03, 0.002, 0.012),
      markMat: new MeshStandardMaterial({ color: '#1a1612', roughness: 0.6 }),
    }),
    [],
  );
  useEffect(
    () => () => {
      shared.footGeo.dispose();
      shared.footMat.dispose();
      shared.markGeo.dispose();
      shared.markMat.dispose();
    },
    [shared],
  );
  // Đánh thức frameloop="demand" khi đổi state.
  useEffect(() => {
    invalidate();
  }, [state, invalidate]);

  useEffect(() => {
    if (jumpKey !== prevJumpKey.current && prevJumpKey.current > 0 && jumpKey > 0) {
      jump.current = 0;
      invalidate();
    }
    prevJumpKey.current = jumpKey;
  }, [jumpKey, invalidate]);

  // Giữ callback mới nhất mà không phải đưa vào dependency của useFrame.
  const onArmDownRef = useRef(onArmDown);
  useEffect(() => {
    onArmDownRef.current = onArmDown;
  }, [onArmDown]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // --- Cần đọc ---
    const target = state === 'idle' ? 0 : 1;
    let p = progress.current;
    if (p !== target) {
      const step = dt / (reduced ? ARM_TIME_REDUCED : ARM_TIME);
      p = target > p ? Math.min(target, p + step) : Math.max(target, p - step);
      progress.current = p;
      if (p < 1) arrived.current = false;
      if (p === 1 && !arrived.current) {
        arrived.current = true;
        onArmDownRef.current?.();
      }
      invalidate();
    }
    const e = easeInOutCubic(p);
    const yaw = armYaw.current;
    const lift = armLift.current;
    if (yaw && lift) {
      // Rung rất nhẹ khi đang phát để cần "sống".
      const wob = state === 'playing' && !reduced ? Math.sin(performance.now() * 0.0021) * 0.0012 : 0;
      // Giật đổi bài: nhấc đầu kim lên, nhích vào trong một chút rồi hạ xuống.
      let jumpLift = 0;
      let jumpYaw = 0;
      if (jump.current < 1) {
        jump.current = Math.min(1, jump.current + dt / (reduced ? 0.25 : 0.55));
        const s = Math.sin(Math.PI * jump.current);
        jumpLift = s * 0.1;
        jumpYaw = s * 0.05 * (jump.current < 0.5 ? 1 : -1) * (reduced ? 0 : 1);
        invalidate();
      }
      yaw.rotation.y = MathUtils.lerp(REST_YAW, PLAY_YAW, e) + wob + jumpYaw;
      // Nâng đầu kim ở nghỉ, hạ xuống trong 25% cuối khi tới đĩa (và nhấc lên ngay khi rời).
      lift.rotation.x = -LIFT * (1 - smoothstep(0.72, 1, p)) - jumpLift;
    }

    // --- Mâm quay ---
    const spinTarget = state === 'playing' ? PLATTER_SPEED : 0;
    if (platterSpeed.current !== 0 || spinTarget !== 0) {
      platterSpeed.current = MathUtils.damp(platterSpeed.current, spinTarget, spinTarget ? SPIN_UP : SPIN_DOWN, dt);
      if (spinTarget === 0 && platterSpeed.current < 0.01) platterSpeed.current = 0;
      if (platter.current) platter.current.rotation.y -= platterSpeed.current * dt;
      invalidate();
    }
  });

  return (
    <group name="turntable">
      {/* Chân đế */}
      {[
        [-1.5, -1.15],
        [1.5, -1.15],
        [-1.5, 1.15],
        [1.5, 1.15],
      ].map(([x, z]) => (
        <mesh key={`${x},${z}`} position={[x, FEET / 2, z]} geometry={shared.footGeo} material={shared.footMat} />
      ))}

      {/* Đế gỗ óc chó */}
      <RoundedBox
        args={[PLINTH.w, PLINTH.h, PLINTH.d]}
        radius={0.045}
        smoothness={3}
        position={[0, FEET + PLINTH.h / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial map={woodMap} roughness={0.5} metalness={0.02} />
      </RoundedBox>

      {/* Mâm kim loại + thảm; chỉ nhóm này quay */}
      <group ref={platter} position={[0, 0, 0]}>
        <mesh position={[0, TOP + 0.01, 0]} castShadow>
          <cylinderGeometry args={[PLATTER_R, PLATTER_R, 0.12, 96]} />
          <meshStandardMaterial map={metalMap} metalness={0.9} roughness={0.32} />
        </mesh>
        {/* vạch mốc trên vành mâm: thấy mâm quay dù mặt kim loại đối xứng */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <mesh
            key={i}
            position={[Math.cos((i * Math.PI) / 4) * (PLATTER_R - 0.025), TOP + 0.0705, Math.sin((i * Math.PI) / 4) * (PLATTER_R - 0.025)]}
            rotation={[0, -(i * Math.PI) / 4, 0]}
            geometry={shared.markGeo}
            material={shared.markMat}
          />
        ))}
        <mesh position={[0, MAT_TOP - 0.01, 0]}>
          <cylinderGeometry args={[PLATTER_R - 0.05, PLATTER_R - 0.05, 0.02, 96]} />
          <meshStandardMaterial color="#0d0c0b" roughness={0.9} metalness={0} />
        </mesh>
      </group>

      {/* Neo cho đĩa (không quay) + trục */}
      <group ref={platterRef} position={[0, SEAT_Y, 0]}>
        <mesh position={[0, 0.045, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.1, 16]} />
          <meshStandardMaterial color="#d9d4ca" metalness={1} roughness={0.2} />
        </mesh>
      </group>

      {/* Núm xoay + công tắc trang trí */}
      <mesh position={[-1.38, TOP + 0.03, 0.95]}>
        <cylinderGeometry args={[0.1, 0.11, 0.06, 24]} />
        <meshStandardMaterial color="#cfc8ba" metalness={0.95} roughness={0.28} />
      </mesh>
      <mesh position={[-1.38, TOP + 0.003, 0.5]}>
        <boxGeometry args={[0.08, 0.008, 0.45]} />
        <meshStandardMaterial color="#050403" roughness={0.6} />
      </mesh>
      <mesh position={[-1.38, TOP + 0.014, 0.65]}>
        <boxGeometry args={[0.14, 0.03, 0.07]} />
        <meshStandardMaterial color="#cfc8ba" metalness={0.9} roughness={0.3} />
      </mesh>

      {/* Cần đọc: trụ -> yaw -> lift -> ống/đầu kim */}
      <group position={[PIVOT.x, 0, PIVOT.z]}>
        <mesh position={[0, TOP + 0.04, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.17, 0.08, 32]} />
          <meshStandardMaterial color="#1b1a18" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, ARM_Y - 0.07, 0]}>
          <cylinderGeometry args={[0.07, 0.07, ARM_Y - TOP - 0.08, 20]} />
          <meshStandardMaterial color="#cfc8ba" metalness={0.95} roughness={0.25} />
        </mesh>
        <group ref={armYaw} position={[0, ARM_Y, 0]} rotation={[0, REST_YAW, 0]}>
          <group ref={armLift}>
            {/* ống cần */}
            <mesh position={[0, 0, ARM_LEN / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.018, 0.018, ARM_LEN, 12]} />
              <meshStandardMaterial color="#d9d4ca" metalness={1} roughness={0.18} />
            </mesh>
            {/* đối trọng */}
            <mesh position={[0, 0, -0.18]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 0.2, 20]} />
              <meshStandardMaterial color="#1b1a18" metalness={0.7} roughness={0.3} />
            </mesh>
            {/* đầu kim (headshell) lệch góc nhẹ + cartridge + kim */}
            <group position={[0, 0, ARM_LEN]} rotation={[0, 0.32, 0]}>
              <mesh position={[0, 0, 0.05]}>
                <boxGeometry args={[0.07, 0.014, 0.17]} />
                <meshStandardMaterial color="#1b1a18" metalness={0.5} roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.02, 0.07]}>
                <boxGeometry args={[0.055, 0.035, 0.1]} />
                <meshStandardMaterial color="#8a5a22" roughness={0.45} metalness={0.2} />
              </mesh>
              <mesh position={[0, -0.04, 0.1]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.006, 0.02, 8]} />
                <meshStandardMaterial color="#d9d4ca" metalness={1} roughness={0.2} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* Giá đỡ nghỉ cho cần */}
      <mesh position={[1.51, TOP + 0.08, 0.59]}>
        <cylinderGeometry args={[0.03, 0.04, 0.16, 12]} />
        <meshStandardMaterial color="#1b1a18" metalness={0.6} roughness={0.35} />
      </mesh>
    </group>
  );
}

/** Vị trí tâm đĩa trên mâm so với gốc <Turntable> (dùng khi muốn đặt Vinyl mà không cần platterRef). */
export const TURNTABLE_SEAT_Y = SEAT_Y;
