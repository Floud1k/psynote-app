import type { ReactNode } from 'react';
import { cn } from '@/shared/ui';
import { isSnowSeason } from './Snowfall';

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

/**
 * Wraps a heading so a small Santa hat sits on its first letter during the new-year season.
 * Sized in em: it follows the heading's font size.
 */
export function Hatted({ children }: { children: ReactNode }): ReactNode {
  if (!isSnowSeason()) return children;
  return (
    <span className="relative inline-block">
      <SantaHat className="absolute -top-[0.34em] -left-[0.16em] w-[0.66em] max-w-none -rotate-[18deg]" />
      {children}
    </span>
  );
}
