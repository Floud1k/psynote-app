import { cva } from 'class-variance-authority';
import type { KeyboardEvent, ReactNode } from 'react';

import { cn } from './cn.js';
import { useSlidingPill } from './sliding-pill.js';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** A count beside the label, as on "Spy 9". */
  count?: number;
}

interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  size?: 'sm' | 'md' | 'lg';
  /** Tabs switch what is shown below; a radio group sets a value. */
  kind?: 'tabs' | 'radio';
  className?: string;
}

const segmentVariants = cva(
  'relative inline-flex items-center gap-2 whitespace-nowrap rounded-full transition-colors',
  {
    variants: {
      size: {
        sm: 'h-6.5 px-2.5 text-xs font-medium',
        md: 'h-7.5 px-3.5 text-label font-medium',
        lg: 'h-9.5 px-4.5 text-title font-semibold',
      },
      on: {
        true: 'text-ink',
        false: 'text-muted-foreground hover:text-ink',
      },
    },
  },
);

const NEXT_KEYS = new Set(['ArrowRight', 'ArrowDown']);
const PREVIOUS_KEYS = new Set(['ArrowLeft', 'ArrowUp']);

/**
 * Arrow keys on one of a group of tabs or radios: pick the neighbour and move focus
 * to it, wrapping at the ends — the keyboard pattern both roles promise. Only
 * the picked item is in the tab order, so Tab leaves the group in one press.
 */
export function moveWithArrows<T extends string>(
  event: KeyboardEvent<HTMLElement>,
  values: readonly T[],
  value: T | undefined,
  onChange: (value: T) => void,
): void {
  const step = NEXT_KEYS.has(event.key) ? 1 : PREVIOUS_KEYS.has(event.key) ? -1 : 0;
  if (step === 0 || values.length === 0) return;
  event.preventDefault();
  const group = event.currentTarget.closest('[role="tablist"],[role="radiogroup"]');
  const items = [...(group?.querySelectorAll<HTMLElement>('[role="tab"],[role="radio"]') ?? [])];
  // From the item that has focus, which is the picked one unless nothing is picked yet.
  const focused = items.indexOf(event.currentTarget);
  const at = focused >= 0 ? focused : value === undefined ? 0 : values.indexOf(value);
  const index = (at + step + values.length) % values.length;
  const next = values[index];
  if (next === undefined) return;
  onChange(next);
  items[index]?.focus();
}

/** The pill switch of Appgroo Glass: "All · Winners · Saved", "Spy · Library". */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
  kind = 'tabs',
  className,
}: SegmentedProps<T>): ReactNode {
  const { ref, pill, placed } = useSlidingPill<HTMLDivElement>({
    picked: '[aria-selected="true"],[aria-checked="true"]',
    watch: value,
    className: size === 'lg' ? 'inset-y-1' : 'inset-y-0.75',
  });

  return (
    <div
      ref={ref}
      role={kind === 'tabs' ? 'tablist' : 'radiogroup'}
      aria-label={label}
      className={cn(
        'bg-paper-sunk relative inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full',
        size === 'lg' ? 'p-1' : 'p-0.75',
        className,
      )}
    >
      {pill}
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role={kind === 'tabs' ? 'tab' : 'radio'}
            {...(kind === 'tabs' ? { 'aria-selected': on } : { 'aria-checked': on })}
            tabIndex={on ? 0 : -1}
            onKeyDown={(event) => {
              moveWithArrows(
                event,
                options.map((item) => item.value),
                value,
                onChange,
              );
            }}
            className={cn(segmentVariants({ size, on }), on && !placed && 'bg-paper shadow-seg')}
            onClick={() => {
              onChange(option.value);
            }}
          >
            {option.label}
            {option.count === undefined ? null : (
              <span
                className={cn(
                  'px-1.75 rounded-full text-xs font-semibold tabular-nums',
                  on ? 'bg-cta/12 text-cta' : 'bg-paper-sunk text-muted-foreground',
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
