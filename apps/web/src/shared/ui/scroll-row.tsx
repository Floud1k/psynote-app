import type { HTMLAttributes, ReactNode } from 'react';

import { cn } from './cn.js';

/**
 * A row of chips or cards. On a phone it scrolls sideways instead of wrapping
 * into a wall of rows above the content; from `sm` up it wraps, as there is
 * room to see it all.
 */
export function ScrollRow({ className, ...props }: HTMLAttributes<HTMLDivElement>): ReactNode {
  return (
    <div
      className={cn(
        'scrollbar-none flex snap-x gap-2 overflow-x-auto pb-0.5 max-sm:*:shrink-0 max-sm:*:snap-start sm:flex-wrap',
        className,
      )}
      {...props}
    />
  );
}
