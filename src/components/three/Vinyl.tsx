'use client';

import { useFrame, useThree, type ThreeElements } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import {
  BufferGeometry,
  CylinderGeometry,
  Group,
  MathUtils,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RingGeometry,
  TorusGeometry,
  Vector2,
} from 'three';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { getGrooveTextures } from './procedural';
import { useCoverTexture } from './useCoverTexture';

export type VinylSize = 12 | 7;

/** Độ dày đĩa (đơn vị cảnh). Gốc của <Vinyl> nằm ở mặt phẳng giữa của đĩa. */
export const VINYL_THICKNESS = 0.02;

/**
 * Tốc độ quay hiển thị = tốc độ thật × VISUAL_SPEED.
 * 33⅓ rpm thật = 3.49 rad/s; nhân 0.6 -> ~2.1 rad/s (một vòng ~3 giây): đủ chậm để ánh sáng
 * trượt trên rãnh nhìn "sang", không bị cảm giác máy quay nhanh/giật ở 60fps.
 */
const VISUAL_SPEED = 0.6;
/** Hệ số làm mượt (càng lớn càng nhanh): tăng tốc nhanh hơn một chút so với giảm tốc (đĩa trôi dừng). */
/** prefers-reduced-motion: quay rất chậm (không tắt hẳn vì người dùng chủ động bật quay). */
const REDUCED_FACTOR = 0.2;
const SPIN_UP = 2.4;
const SPIN_DOWN = 1.5;

interface Dims {
  radius: number;
  label: number; // bán kính nhãn
  hole: number;
}

const DIMS: Record<VinylSize, Dims> = {
  12: { radius: 1, label: 0.34, hole: 0.025 },
  // 7″: nhãn lớn hơn theo tỉ lệ (≈ 55% bán kính), lỗ tâm to hơn một chút.
  7: { radius: 0.58, label: 0.32, hole: 0.03 },
};

interface Assets {
  body: BufferGeometry;
  hole: BufferGeometry;
  face: BufferGeometry;
  rim: BufferGeometry;
  label: BufferGeometry;
  faceMat: MeshPhysicalMaterial;
  edgeMat: MeshStandardMaterial;
  backLabelMat: MeshStandardMaterial;
}

// Hình học + vật liệu dùng chung cho mọi <Vinyl> cùng kích thước.
const assetCache = new Map<VinylSize, Assets>();

function getAssets(size: VinylSize): Assets {
  const hit = assetCache.get(size);
  if (hit) return hit;
  const { radius: R, label, hole } = DIMS[size];
  const half = VINYL_THICKNESS / 2;

  const body = new CylinderGeometry(R, R, VINYL_THICKNESS, 128, 1, true);
  const holeG = new CylinderGeometry(hole, hole, VINYL_THICKNESS, 24, 1, true);
  // Mặt rãnh: ring phẳng nằm ngang, UV phẳng để texture đồng tâm khớp bán kính.
  const face = new RingGeometry(hole, R * 0.985, 128, 1);
  face.rotateX(-Math.PI / 2);
  face.translate(0, half + 0.0004, 0);
  const rim = new TorusGeometry(R * 0.988, 0.0045, 8, 128);
  rim.rotateX(Math.PI / 2);
  rim.translate(0, half, 0);
  // Vành khuyên (không phải hình tròn đầy) để lỗ tâm vẫn nhìn xuyên được.
  const labelG = new RingGeometry(hole, label, 72, 1);
  labelG.rotateX(-Math.PI / 2);
  labelG.translate(0, half + 0.0016, 0);

  const grooves = getGrooveTextures(label / R, size === 12 ? 1024 : 512);
  const faceMat = new MeshPhysicalMaterial({
    color: '#0c0c0d',
    roughness: 1, // nhân với roughnessMap (kênh G)
    roughnessMap: grooves.roughnessMap,
    metalness: 0,
    normalMap: grooves.normalMap,
    normalScale: new Vector2(0.8, 0.8),
    anisotropy: 0.5,
    anisotropyMap: grooves.anisotropyMap,
    specularIntensity: 0.5,
  });
  const edgeMat = new MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.32, metalness: 0.15 });
  const backLabelMat = new MeshStandardMaterial({ color: '#5a1414', roughness: 0.6 });

  const assets: Assets = {
    body,
    hole: holeG,
    face,
    rim,
    label: labelG,
    faceMat,
    edgeMat,
    backLabelMat,
  };
  assetCache.set(size, assets);
  return assets;
}

export interface VinylProps extends Omit<ThreeElements['group'], 'children'> {
  /** URL hoặc data URL của ảnh nhãn giữa (được cắt tròn bằng UV của CircleGeometry). */
  coverSrc: string;
  size?: VinylSize;
  spinning?: boolean;
  rpm?: 33 | 45;
  /** Nhãn mặt sau (URL/data URL). Không có -> nhãn trơn màu nhung như trước. */
  backCoverSrc?: string;
  /** Nhóm quay (xoay quanh trục đĩa) — để cảnh ngoài đưa nhãn về đúng góc (vd. trước khi lật). */
  onSpinGroup?: (g: Group | null) => void;
}

/** Nhãn mặt sau có texture riêng (vật liệu cùng loại nhãn trước -> dùng chung chương trình shader, không biên dịch thêm). */
function BackLabel({ src, geometry }: { src: string; geometry: BufferGeometry }) {
  const map = useCoverTexture(src);
  const gl = useThree((s) => s.gl);
  // Đẩy texture lên GPU sớm để lần lật đầu tiên không giật.
  useEffect(() => {
    gl.initTexture(map);
  }, [gl, map]);
  return (
    <mesh geometry={geometry} rotation={[Math.PI, 0, 0]}>
      <meshStandardMaterial map={map} roughness={0.55} metalness={0} />
    </mesh>
  );
}

/**
 * Đĩa than thủ tục. Nằm phẳng (pháp tuyến +Y), quay quanh trục Y; xoay/nghiêng bằng props của group.
 * Bán kính: 12″ = 1, 7″ = 0.58. Bật/tắt `spinning` sẽ tăng/giảm tốc mượt (không giật).
 */
export default function Vinyl({
  coverSrc,
  size = 12,
  spinning = false,
  rpm = 33,
  backCoverSrc,
  onSpinGroup,
  ...groupProps
}: VinylProps) {
  const a = getAssets(size);
  const cover = useCoverTexture(coverSrc);
  const spinRef = useRef<Group | null>(null);
  const speed = useRef(0); // rad/s hiện tại
  const invalidate = useThree((s) => s.invalidate);
  const reduced = useReducedMotion();

  // Đánh thức frameloop="demand" khi bật/tắt quay.
  useEffect(() => {
    invalidate();
  }, [spinning, invalidate]);

  useFrame((_, delta) => {
    const g = spinRef.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const target = spinning ? ((rpm * Math.PI * 2) / 60) * VISUAL_SPEED * (reduced ? REDUCED_FACTOR : 1) : 0;
    if (speed.current === 0 && target === 0) return;
    speed.current = MathUtils.damp(speed.current, target, spinning ? SPIN_UP : SPIN_DOWN, dt);
    if (target === 0 && speed.current < 0.01) speed.current = 0;
    g.rotation.y -= speed.current * dt; // chiều kim đồng hồ khi nhìn từ trên xuống
    invalidate(); // giữ chạy khi frameloop="demand"
  });

  return (
    <group {...groupProps}>
      <group
        ref={(g) => {
          spinRef.current = g;
          onSpinGroup?.(g);
        }}
      >
        <mesh geometry={a.body} material={a.edgeMat} castShadow />
        <mesh geometry={a.hole} material={a.edgeMat} />
        <mesh geometry={a.face} material={a.faceMat} receiveShadow />
        <mesh geometry={a.rim} material={a.edgeMat} />
        <mesh geometry={a.label}>
          <meshStandardMaterial map={cover} roughness={0.55} metalness={0} />
        </mesh>
        {/* Mặt dưới: rãnh như mặt trên + nhãn (trơn, hoặc nhãn riêng nếu có backCoverSrc) để đĩa không rỗng khi lật. */}
        <mesh geometry={a.face} material={a.faceMat} rotation={[Math.PI, 0, 0]} />
        {backCoverSrc ? (
          <BackLabel src={backCoverSrc} geometry={a.label} />
        ) : (
          <mesh geometry={a.label} material={a.backLabelMat} rotation={[Math.PI, 0, 0]} />
        )}
      </group>
    </group>
  );
}
