import type { ReactNode } from 'react';

import { cn } from './cn.js';

interface StatTileProps {
  value: ReactNode;
  label: string;
  /** Green for the figure worth acting on: winners, new this week. */
  tone?: 'default' | 'win';
  className?: string;
}

/** A figure over its caption, in a sunk well inside a card. */
export function StatTile({ value, label, tone = 'default', className }: StatTileProps): ReactNode {
  return (
    <span
      className={cn(
        'bg-paper-sunk rounded-well flex min-w-0 flex-col gap-0.5 px-3 py-2.5',
        className,
      )}
    >
      <b
        className={cn(
          'text-section font-semibold tabular-nums',
          tone === 'win' ? 'text-win' : 'text-ink',
        )}
      >
        {value}
      </b>
      <span className="text-caption text-muted-foreground truncate">{label}</span>
    </span>
  );
}
