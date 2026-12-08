import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cn } from './cn.js';

interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  checked: boolean;
  label: string;
  onCheckedChange: (checked: boolean) => void;
}

export function Switch({
  checked,
  label,
  className,
  onCheckedChange,
  ...props
}: SwitchProps): ReactNode {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-checked={checked || undefined}
      onClick={() => {
        onCheckedChange(!checked);
      }}
      className={cn(
        'bg-ink/15 data-checked:bg-cta relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          'bg-paper inline-block size-3 rounded-full shadow transition-transform',
          checked ? 'translate-x-3.5' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}
