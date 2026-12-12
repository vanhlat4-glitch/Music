'use client';

import Image from 'next/image';
import { useState } from 'react';

interface Shot { src: string; alt: string; label: string }

/** Khu ảnh tĩnh bên trái trang đĩa: poster album (ảnh bìa) + ảnh nghệ sĩ, đổi bằng bộ ảnh nhỏ. Không Canvas, không kéo thả. */
export default function ProductGallery({ shots, className = '' }: { shots: Shot[]; className?: string }) {
  const [idx, setIdx] = useState(0);
  const shot = shots[idx] ?? shots[0];
  return (
    <div data-testid="product-gallery" className={`flex flex-col gap-4 ${className}`}>
      <div className="relative isolate aspect-square w-full overflow-hidden rounded-md border border-amber/40 bg-gradient-to-b from-umber to-ink">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,207,134,0.22),transparent_65%)]"
        />
        <Image
          key={shot.src}
          src={shot.src}
          alt={shot.alt}
          fill
          preload={idx === 0}
          loading={idx === 0 ? 'eager' : undefined}
          sizes="(min-width: 1024px) 40vw, 90vw"
          className="animate-gallery-fade object-cover transition-transform duration-500 ease-out hover:scale-[1.03] motion-reduce:transition-none motion-reduce:hover:scale-100"
        />
      </div>
      {shots.length > 1 && (
        <ul className="flex gap-3" aria-label="Bộ ảnh sản phẩm">
          {shots.map((s, i) => (
            <li key={s.src}>
              <button
                type="button"
                onClick={() => setIdx(i)}
                aria-label={s.label}
                aria-pressed={i === idx}
                className={`relative block h-16 w-16 overflow-hidden rounded-sm border-2 transition-all duration-200 hover:scale-105 motion-reduce:hover:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                  i === idx ? 'border-gold shadow-[0_0_12px_rgba(255,207,134,0.35)]' : 'border-amber/40 hover:border-gold/60'
                }`}
              >
                <Image src={s.src} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
