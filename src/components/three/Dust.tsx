'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, type Vector3Tuple } from 'three';

const DEFAULT_AREA: Vector3Tuple = [9, 5, 7];
const DEFAULT_POS: Vector3Tuple = [0, 2.6, -0.5];

export interface DustProps {
  count?: number;
  /** Vùng bay (x, y, z). */
  area?: Vector3Tuple;
  position?: Vector3Tuple;
  color?: string;
  /** Kích thước hạt tính bằng pixel ở khoảng cách 10 đơn vị. */
  size?: number;
  /** Tốc độ trôi (đơn vị / giây). */
  speed?: number;
  /**
   * false: hạt đứng yên và không invalidate (cảnh dùng frameloop="demand" được nghỉ hẳn).
   * Thời gian chỉ tích lũy khi đang chạy nên bật lại không làm hạt "nhảy". Mặc định true.
   */
  animated?: boolean;
}

const VERT = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uSize;
  uniform float uSpeed;
  uniform vec3 uArea;
  uniform float uPixelRatio;
  varying float vTwinkle;
  void main() {
    // Trôi chậm lên trên + lắc ngang nhẹ; bọc vòng trong vùng bay (mod) nên không cần cập nhật CPU.
    vec3 p = position;
    p.y = mod(p.y + uTime * uSpeed * (0.4 + aSeed) + uArea.y * 0.5, uArea.y) - uArea.y * 0.5;
    p.x += sin(uTime * 0.35 + aSeed * 40.0) * 0.25;
    p.z += cos(uTime * 0.28 + aSeed * 23.0) * 0.25;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(-mv.z, 0.5);
    gl_PointSize = clamp(uSize * uPixelRatio * (10.0 / dist) * (0.5 + aSeed), 1.0, 14.0 * uPixelRatio);
    vTwinkle = 0.45 + 0.55 * sin(uTime * (0.8 + aSeed * 2.4) + aSeed * 60.0);
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vTwinkle;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a *= a * vTwinkle;
    gl_FragColor = vec4(uColor * a, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Bụi sáng trong chùm đèn: một Points + shader nhỏ (trôi chậm, nhấp nháy, additive).
 * Gọi invalidate() mỗi khung khi đang chuyển động (kể cả frameloop="demand"); đứng yên nếu reduced-motion.
 * Toàn bộ chuyển động tính trên GPU, không có cấp phát / cập nhật buffer mỗi khung.
 */
export default function Dust({
  count = 140,
  area = DEFAULT_AREA,
  position = DEFAULT_POS,
  color = '#ffcf86',
  size = 3,
  speed = 0.08,
  animated = true,
}: DustProps) {
  const clock = useRef(0);
  const points = useRef<Points>(null);
  const reduced = useReducedMotion();
  const [ax, ay, az] = area;

  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    // Xáo trộn xác định (không dùng Math.random để kết quả ổn định giữa các lần render)
    let s = 1234567;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rnd() - 0.5) * ax;
      pos[i * 3 + 1] = (rnd() - 0.5) * ay;
      pos[i * 3 + 2] = (rnd() - 0.5) * az;
      seed[i] = rnd();
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 1));
    return g;
  }, [count, ax, ay, az]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSize: { value: size },
          uSpeed: { value: speed },
          uArea: { value: [ax, ay, az] },
          uColor: { value: new Color(color) },
          uPixelRatio: { value: 1 },
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        fog: false,
      }),
    [size, speed, ax, ay, az, color],
  );

  useFrame((state, delta) => {
    const m = points.current?.material as ShaderMaterial | undefined;
    if (!m) return;
    m.uniforms.uPixelRatio.value = state.gl.getPixelRatio();
    // prefers-reduced-motion / animated=false: giữ hạt đứng yên (không cập nhật thời gian, không invalidate).
    if (reduced || !animated) return;
    clock.current += Math.min(delta, 0.1);
    m.uniforms.uTime.value = clock.current;
    state.invalidate(); // giữ vòng lặp chạy khi frameloop="demand"
  });

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);


  return <points ref={points} geometry={geometry} material={material} position={position} frustumCulled={false} renderOrder={3} />;
}
