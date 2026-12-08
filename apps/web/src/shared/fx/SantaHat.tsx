import type { ReactNode } from 'react';
import { cn } from '@/shared/ui';

/**
 * Santa hat artwork: "Santa Claus Hat" by erics, Openclipart (public domain / CC0),
 * https://openclipart.org/detail/20855 — optimized copy in public/fx/santa-hat.svg.
 */
export function SantaHat({ className }: { className?: string }): ReactNode {
  return (
    <img
      src="/fx/santa-hat.svg"
      alt=""
      aria-hidden
      draggable={false}
      className={cn('pointer-events-none select-none drop-shadow-[0_2px_3px_rgb(0_0_0/0.35)]', className)}
    />
  );
}
