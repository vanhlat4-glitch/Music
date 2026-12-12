import { notFound } from 'next/navigation';
import ThreeSandbox from '@/components/three/dev/ThreeSandbox';

export const metadata = { title: 'Thử thành phần 3D' };

/** Trang thử nội bộ: chỉ chạy ở môi trường phát triển, production trả 404. */
export default function DevThreePage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <ThreeSandbox />;
}
