'use client';

import dynamic from 'next/dynamic';

const SandboxCanvas = dynamic(() => import('./SandboxCanvas'), {
  ssr: false,
  loading: () => <div className="h-[60vh] w-full bg-ink" />,
});

export default function ThreeSandbox() {
  return <SandboxCanvas />;
}
