import type { InputHTMLAttributes, ReactNode } from 'react';

import { cn } from './cn.js';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Draws the error state and is wired to aria-invalid by the form field. */
  invalid?: boolean;
}

export function Input({ className, invalid, ...props }: InputProps): ReactNode {
  return (
    <input
      className={cn(
        'bg-paper-sunk text-ink rounded-field text-control flex h-10 w-full px-3 py-2 transition-shadow',
        'placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-1',
        invalid && 'bg-bad-wash',
        className,
      )}
      aria-invalid={invalid ?? undefined}
      {...props}
    />
  );
}
