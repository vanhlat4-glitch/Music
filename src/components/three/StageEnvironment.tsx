'use client';

import { Environment, Lightformer } from '@react-three/drei';
import { memo } from 'react';

/**
 * Môi trường phản chiếu offline (không tải HDR): vài tấm Lightformer ấm để rãnh đĩa / kim loại có
 * chỗ phản sáng. Render cube map đúng 1 lần (frames=1).
 *
 * Bọc `memo`: drei dựng lại cube map + PMREM (đồng bộ, ~1s+ trên GPU phần mềm) mỗi khi `children` đổi tham chiếu, mà
 * các Lightformer ở đây là JSX nội tuyến (mới ở mỗi lần render). Cha (Rig của trang chủ) render lại khi đổi trạng thái
 * (bắt đầu lật đĩa, font nhãn tải xong...) thì môi trường bị làm lại giữa lúc cuộn -> cú giật. Với memo, props không đổi
 * thì không render lại, cube map chỉ dựng đúng một lần.
 */
function StageEnvironmentImpl({ intensity = 1 }: { intensity?: number }) {
  return (
    <Environment resolution={128} frames={1} environmentIntensity={intensity}>
      <color attach="background" args={['#050403']} />
      <Lightformer form="rect" intensity={1.8} color="#ffcf86" position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
      <Lightformer form="rect" intensity={1.6} color="#ffb060" position={[-5, 2, 3]} rotation-y={Math.PI / 2.4} scale={[6, 2, 1]} />
      <Lightformer form="rect" intensity={1.2} color="#ffe2b0" position={[5, 3, -2]} rotation-y={-Math.PI / 2.4} scale={[5, 2, 1]} />
      <Lightformer form="ring" intensity={1.5} color="#fff0d8" position={[0, 3, -6]} scale={3} />
    </Environment>
  );
}

const StageEnvironment = memo(StageEnvironmentImpl);
export default StageEnvironment;
