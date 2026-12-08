import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from './cn.js';

interface ToggleChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  on: boolean;
}

/** A pill that is on or off: a format to make, a part of a video to translate. */
export function ToggleChip({ on, className, ...props }: ToggleChipProps): ReactNode {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        'text-label sm:h-7.5 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 font-medium transition-colors',
        on ? 'bg-cta text-on-cta' : 'bg-paper text-ink hover:text-cta',
        className,
      )}
      {...props}
    />
  );
}
