'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { AdditiveBlending, Color, ConeGeometry, BackSide, ShaderMaterial, type Mesh } from 'three';

export interface LightBeamsProps {
  count?: number;
  /** Độ cao nguồn sáng (đỉnh nón). */
  height?: number;
  /** Bán kính đáy nón. */
  radius?: number;
  /** Tản các chùm theo trục X. */
  spread?: number;
  color?: string;
  intensity?: number;
  /**
   * Nhịp thở nhẹ của độ sáng. Khi bật, component gọi invalidate() mỗi khung (giữ vòng lặp
   * chạy kể cả frameloop="demand"); tắt `animated` để cảnh có thể nghỉ. Tự tắt khi prefers-reduced-motion.
   */
  animated?: boolean;
  /**
   * Màu động: nếu có, uniform màu được sao chép từ `colorRef.current` mỗi khung (cảnh tween màu mà không
   * dựng lại material). Màu đen = chùm tắt hẳn (additive).
   */
  colorRef?: { current: Color | null };
}

const VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  varying float vT;
  varying float vPhase;
  uniform float uHeight;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * normal;
    vV = -mv.xyz;
    vT = clamp(-position.y / uHeight, 0.0, 1.0); // 0 ở đỉnh nón, 1 ở đáy
    vPhase = modelMatrix[3].x * 1.7 + modelMatrix[3].z;
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uTime;
  uniform float uBreath;
  varying vec3 vN;
  varying vec3 vV;
  varying float vT;
  varying float vPhase;
  void main() {
    // Viền mềm: sáng nhất ở giữa chùm (pháp tuyến vuông góc hướng nhìn), tắt dần ở mép silhouette.
    float facing = abs(dot(normalize(vN), normalize(vV + vec3(0.0, 0.0, 1e-4))));
    float soft = pow(max(facing, 1e-3), 1.6);
    // Dọc theo chùm: sáng gần nguồn, tan dần xuống sàn; tắt hẳn ở đỉnh để không thấy điểm nhọn.
    float along = pow(max(1.0 - vT, 1e-3), 0.9) * smoothstep(0.0, 0.06, vT);
    float breath = 1.0 + uBreath * (0.12 * sin(uTime * 0.9 + vPhase) + 0.05 * sin(uTime * 2.3 + vPhase * 2.1));
    float a = soft * along * uIntensity * breath;
    gl_FragColor = vec4(uColor * a, a); // additive: màu đã nhân alpha
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Hình học dùng chung: đỉnh ở gốc, mở xuống -Y. */
function makeConeGeometry(height: number, radius: number) {
  const g = new ConeGeometry(radius, height, 48, 1, true);
  g.translate(0, -height / 2, 0);
  return g;
}

/**
 * Chùm sáng vàng từ trên cao: nón additive + gradient alpha (shader nhỏ, 1 material dùng chung).
 * Đặt trong cảnh; mỗi chùm nghiêng nhẹ về trung tâm. Không ghi depth nên không che vật thể.
 */
export default function LightBeams({
  count = 5,
  height = 9,
  radius = 1.6,
  spread = 6,
  color = '#ffcf86',
  intensity = 0.6,
  animated = true,
  colorRef,
}: LightBeamsProps) {
  const reduced = useReducedMotion();
  const live = animated && !reduced;
  const geometry = useMemo(() => makeConeGeometry(height, radius), [height, radius]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uColor: { value: new Color(color) },
          uIntensity: { value: intensity },
          uTime: { value: 0 },
          uBreath: { value: live ? 1 : 0 },
          uHeight: { value: height },
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: BackSide,
        fog: false,
      }),
    [color, intensity, live, height],
  );

  const beams = useMemo(() => {
    const out: { x: number; z: number; tiltZ: number; tiltX: number; scale: number }[] = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5; // -0.5..0.5
      const x = t * spread * 2;
      const z = -1.5 - Math.abs(t) * 2.5; // hai bên lùi ra sau
      out.push({
        x,
        z,
        tiltZ: -t * 0.55, // nghiêng về giữa
        tiltX: 0.12,
        scale: 1 - Math.abs(t) * 0.35,
      });
    }
    return out;
  }, [count, spread]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  // Material dùng chung: cập nhật uTime một lần/khung qua mesh đầu tiên.
  const first = useRef<Mesh>(null);
  useFrame((state) => {
    const m = first.current?.material as ShaderMaterial | undefined;
    if (m && colorRef?.current) m.uniforms.uColor.value.copy(colorRef.current);
    if (live && m) {
      m.uniforms.uTime.value = state.clock.elapsedTime;
      state.invalidate();
    }
  });

  return (
    <group>
      {beams.map((b, i) => (
        <mesh
          key={i}
          ref={i === 0 ? first : undefined}
          geometry={geometry}
          material={material}
          position={[b.x, height, b.z]}
          rotation={[b.tiltX, 0, b.tiltZ]}
          scale={[b.scale, 1, b.scale]}
          renderOrder={2}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}
