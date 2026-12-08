import { Minus, Plus } from 'lucide-react';
import { useRef, type ReactNode } from 'react';

import { Button } from './button.js';
import { cn } from './cn.js';

interface NumberStepperProps {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** The buttons' names, given by the caller as this package has no translations. */
  labels: { decrease: string; increase: string };
  className?: string;
}

/** A small count, stepped by one, that cannot leave its range. */
export function NumberStepper({
  value,
  min,
  max,
  onChange,
  labels,
  className,
}: NumberStepperProps): ReactNode {
  // A button that reaches the limit is disabled and drops keyboard focus to
  // the page; the other button, which can still act, takes it instead.
  const less = useRef<HTMLButtonElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const step = (by: number): void => {
    const next = value + by;
    onChange(next);
    if (next <= min) more.current?.focus();
    if (next >= max) less.current?.focus();
  };

  return (
    <span className={cn('flex items-center gap-2', className)}>
      <Button
        ref={less}
        variant="outline"
        size="icon-sm"
        aria-label={labels.decrease}
        disabled={value <= min}
        onClick={() => {
          step(-1);
        }}
      >
        <Minus className="size-3.5" aria-hidden />
      </Button>
      <output aria-live="polite" className="text-title w-6 text-center font-bold tabular-nums">
        {value}
      </output>
      <Button
        ref={more}
        variant="outline"
        size="icon-sm"
        aria-label={labels.increase}
        disabled={value >= max}
        onClick={() => {
          step(1);
        }}
      >
        <Plus className="size-3.5" aria-hidden />
      </Button>
    </span>
  );
}
