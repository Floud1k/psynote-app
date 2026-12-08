import type { ReactNode, TextareaHTMLAttributes } from 'react';

import { cn } from './cn.js';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

/** Multi-line field in the kit's sunk style; grows with content where supported. */
export function Textarea({ className, invalid, ...props }: TextareaProps): ReactNode {
  return (
    <textarea
      className={cn(
        'bg-paper-sunk text-ink rounded-field text-control field-sizing-content flex min-h-24 w-full px-3 py-2.5',
        'placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:ring-ring resize-y transition-shadow focus-visible:ring-1 focus-visible:outline-none',
        invalid && 'bg-bad-wash',
        className,
      )}
      aria-invalid={invalid ?? undefined}
      {...props}
    />
  );
}
