'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useCallback, useRef, useState } from 'react';
import Dust from '../Dust';
import LightBeams from '../LightBeams';
import StageEnvironment from '../StageEnvironment';
import StageFloor from '../StageFloor';
import Turntable, { TURNTABLE_SEAT_Y, type TurntableState } from '../Turntable';
import Vinyl from '../Vinyl';

declare global {
  interface Window {
    __fps?: number;
  }
}

/** Đếm FPS trung bình mỗi 500ms, ghi thẳng vào DOM (không re-render React) và window.__fps. */
function FpsMeter() {
  const el = useRef<HTMLElement | null>(null);
  const acc = useRef({ frames: 0, t: 0 });
  useFrame((_, delta) => {
    const a = acc.current;
    a.frames++;
    a.t += delta;
    if (a.t >= 0.5) {
      const fps = a.frames / a.t;
      window.__fps = fps;
      el.current ??= document.getElementById('fps-readout');
      if (el.current) el.current.textContent = `${fps.toFixed(0)} fps`;
      a.frames = 0;
      a.t = 0;
    }
  });
  return null;
}

const BTN =
  'border border-gold/60 px-4 py-2 font-serif text-xs tracking-[0.18em] uppercase transition-colors';

export default function SandboxCanvas() {
  const [state, setState] = useState<TurntableState>('idle');
  const [spinning, setSpinning] = useState(true);
  const onArmDown = useCallback(() => setState((s) => (s === 'armMoving' ? 'playing' : s)), []);

  const states: [TurntableState, string][] = [
    ['idle', 'Nghỉ'],
    ['armMoving', 'Hạ cần'],
    ['playing', 'Đang phát'],
  ];

  return (
    <div className="relative h-[calc(100vh-4rem)] min-h-[560px] w-full bg-ink">
      <Canvas
        dpr={[1, 1.5]}
        shadows
        camera={{ position: [0.4, 3.4, 9.2], fov: 38 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#1a0e05']} />
        <StageEnvironment intensity={0.9} />
        <ambientLight intensity={0.06} color="#ffcf86" />
        <spotLight
          position={[0, 8, 3]}
          angle={0.42}
          penumbra={1}
          intensity={170}
          decay={2}
          color="#ffcf86"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
          shadow-camera-far={20}
        />

        <StageFloor />
        <LightBeams count={5} />
        <Dust />

        {/* 12″ nghiêng để thấy dải sáng trên rãnh */}
        <Vinyl coverSrc="/covers/link-hoang-thuy-linh.jpg" size={12} spinning={spinning} rpm={33} position={[-3.3, 1.5, 0.4]} rotation={[0.9, 0, 0.12]} />
        {/* 7″ */}
        <Vinyl coverSrc="/covers/21-adele.jpg" size={7} spinning={spinning} rpm={45} position={[-0.9, 1.1, 1.6]} rotation={[0.75, 0, -0.1]} />

        <group position={[2.4, 0, -0.6]}>
          <Turntable state={state} onArmDown={onArmDown} />
          <Vinyl
            coverSrc="/covers/come-away-with-me-norah-jones.jpg"
            position={[0, TURNTABLE_SEAT_Y, 0]}
            spinning={state === 'playing'}
          />
        </group>

        <OrbitControls
          target={[0.3, 0.9, 0]}
          enableDamping
          minDistance={3}
          maxDistance={16}
          maxPolarAngle={Math.PI / 2.05}
        />
        <FpsMeter />
      </Canvas>

      <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-1 font-sans text-xs text-cream/80">
        <span className="font-serif text-sm tracking-[0.2em] text-gold">THÀNH PHẦN 3D · THỬ NGHIỆM</span>
        <span id="fps-readout" data-testid="fps">-- fps</span>
        <span>Kéo để xoay, cuộn để phóng to.</span>
      </div>

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2">
        {states.map(([s, label]) => (
          <button
            key={s}
            type="button"
            onClick={() => setState(s)}
            aria-pressed={state === s}
            className={`${BTN} ${state === s ? 'bg-gold text-ink' : 'bg-ink/70 text-gold hover:bg-gold/20'}`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setSpinning((v) => !v)}
          aria-pressed={spinning}
          className={`${BTN} ml-2 ${spinning ? 'bg-gold text-ink' : 'bg-ink/70 text-gold hover:bg-gold/20'}`}
        >
          Đĩa quay: {spinning ? 'Bật' : 'Tắt'}
        </button>
      </div>
    </div>
  );
}
