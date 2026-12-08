import type { ReactNode } from 'react';
import { cn } from '@/shared/ui';

export interface Bar {
  label: string;
  value: number;
  /** Text above the bar (formatted value); defaults to the number. */
  caption?: string;
  highlight?: boolean;
  color?: string;
}

/** Vertical bars in plain SVG-free CSS: accessible as a list, no chart library. */
export function BarChart({
  bars,
  height = 120,
  className,
  ariaLabel,
}: {
  bars: Bar[];
  height?: number;
  className?: string;
  ariaLabel: string;
}): ReactNode {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ul
      aria-label={ariaLabel}
      className={cn('flex items-end gap-1.5', className)}
      style={{ height: height + 36 }}
    >
      {bars.map((b, i) => (
        <li
          key={i}
          className="flex min-w-0 flex-1 flex-col items-center gap-1"
          title={`${b.label}: ${b.caption ?? b.value}`}
        >
          <span className="text-caption text-muted-foreground tabular-nums">
            {b.value ? (b.caption ?? b.value) : ''}
          </span>
          <span
            className={cn(
              'rounded-tile w-full max-w-10 transition-[height]',
              b.highlight ? 'bg-cta' : 'bg-cta/35',
            )}
            style={{
              height: Math.max(b.value ? 4 : 2, (b.value / max) * height),
              ...(b.color ? { background: b.color } : {}),
            }}
          />
          <span className="text-caption text-muted-foreground truncate">{b.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Horizontal bars (categories). */
export function HBarList({
  rows,
  format,
}: {
  rows: { label: ReactNode; value: number; color?: string }[];
  format: (v: number) => string;
}): ReactNode {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r, i) => (
        <li key={i} className="flex flex-col gap-1">
          <div className="text-meta flex justify-between gap-2">
            <span className="truncate">{r.label}</span>
            <b className="tabular-nums">{format(r.value)}</b>
          </div>
          <span className="bg-paper-sunk h-2 overflow-hidden rounded-full">
            <span
              className="bg-cta block h-full rounded-full"
              style={{ width: `${(r.value / max) * 100}%`, ...(r.color ? { background: r.color } : {}) }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
