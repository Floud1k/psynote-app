import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from './cn.js';

interface FilterChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Picked: the filter is applied. */
  on?: boolean;
}

/** A pill that narrows a list — a topic, a saved view, a dropdown filter. */
export function FilterChip({
  on = false,
  className,
  children,
  ...props
}: FilterChipProps): ReactNode {
  return (
    <button
      type="button"
      className={cn(
        'text-meta inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full pl-3 pr-2.5 font-medium transition-colors sm:h-8',
        on ? 'bg-cta/10 text-cta' : 'bg-paper text-ink hover:text-cta',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
