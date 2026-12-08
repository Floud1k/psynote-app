import type { ReactNode } from 'react';

import { cn } from './cn.js';
import { moveWithArrows } from './segmented.js';

export interface RadioCardOption<T extends string> {
  value: T;
  title: string;
  hint?: string;
}

interface RadioCardsProps<T extends string> {
  /** The group's accessible name. */
  label: string;
  options: readonly RadioCardOption<T>[];
  value: T | undefined;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Two to four cards, one picked: a kind of change, a way to fill an edge.
 * Stacked on a phone, side by side once there is room for them.
 */
export function RadioCards<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: RadioCardsProps<T>): ReactNode {
  const values = options.map((option) => option.value);
  const focusable = value ?? values[0];
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('grid gap-2 sm:auto-cols-fr sm:grid-flow-col', className)}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={option.value === focusable ? 0 : -1}
            className={cn(
              'rounded-well gap-0.75 flex flex-col px-3.5 py-3 text-left transition-colors',
              on ? 'bg-cta/12' : 'bg-paper-sunk hover:bg-glass-fill',
            )}
            onClick={() => {
              onChange(option.value);
            }}
            onKeyDown={(event) => {
              moveWithArrows(event, values, value, onChange);
            }}
          >
            <b className={cn('text-body font-semibold', on && 'text-cta')}>{option.title}</b>
            {option.hint ? (
              <i className="text-label text-muted-foreground not-italic">{option.hint}</i>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
