'use client';

import { MeshReflectorMaterial } from '@react-three/drei';
import { useMemo } from 'react';
import { getWoodTexture } from './procedural';

export interface StageFloorProps {
  /** Kích thước cạnh sàn (đủ lớn để mép xa chìm hẳn vào sương). */
  size?: number;
  /** Cao độ mặt sàn. */
  y?: number;
  /** Gắn sương màu umber để mép xa mờ dần (tắt nếu cảnh đã tự có fog). */
  fog?: boolean;
  fogNear?: number;
  fogFar?: number;
  /**
   * Phản chiếu: 'low' (mặc định, 256², render lại cảnh mỗi khung), 'off' (vật liệu thường, rẻ nhất).
   * Beams/Dust cũng sẽ có trong ảnh phản chiếu (rất ít draw call).
   */
  reflect?: 'low' | 'off';
}

export const FOG_COLOR = '#1a0e05';

/**
 * Sàn gỗ ván ghép, phản chiếu nhẹ (độ phân giải thấp + mờ nhiều để rẻ).
 * Sàn nhận bóng (receiveShadow); đèn trong cảnh quyết định ai đổ bóng.
 */
export default function StageFloor({ size = 40, y = 0, fog = true, fogNear = 7, fogFar = 20, reflect = 'low' }: StageFloorProps) {
  const map = useMemo(() => {
    const t = getWoodTexture({
      key: 'floor',
      base: [128, 78, 44],
      planks: 8,
      size: [1024, 1024],
      repeat: [size / 5, size / 5],
    });
    return t;
  }, [size]);

  return (
    <>
      {fog && <fog attach="fog" args={[FOG_COLOR, fogNear, fogFar]} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
        <planeGeometry args={[size, size]} />
        {reflect === 'off' ? (
          <meshStandardMaterial map={map} color="#8c7358" roughness={0.75} metalness={0} />
        ) : (
        <MeshReflectorMaterial
          map={map}
          color="#8c7358"
          roughness={0.7}
          metalness={0}
          resolution={256}
          blur={[200, 60]}
          mixBlur={1.2}
          mixStrength={0.9}
          mirror={0}
          depthScale={0}
          minDepthThreshold={0.9}
          maxDepthThreshold={1}
        />
        )}
      </mesh>
    </>
  );
}
