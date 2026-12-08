import type { ReactNode } from 'react';

import { cn } from './cn.js';

interface FieldRowProps {
  label: string;
  children: ReactNode;
  className?: string;
}

/**
 * A grey well holding one setting: its name on the left, its controls beside
 * it, wrapping under the name when the screen is too narrow for both.
 */
export function FieldRow({ label, children, className }: FieldRowProps): ReactNode {
  return (
    <div
      className={cn(
        'bg-paper-sunk rounded-well flex flex-wrap items-center gap-2 py-2 pl-3.5 pr-2.5',
        className,
      )}
    >
      <span className="text-meta min-w-16 font-semibold">{label}</span>
      {children}
    </div>
  );
}
