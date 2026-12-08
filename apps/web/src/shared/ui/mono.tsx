import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from './cn.js';

/**
 * The Appgroo Glass palette a product or a topic is marked with, as the fill
 * each colour paints: what the marks here and a colour picker's swatches read.
 * Its washed and text forms follow; each colour lives in these three maps only.
 */
export const MONO_FILL = {
  violet: 'bg-topic-violet',
  magenta: 'bg-topic-magenta',
  teal: 'bg-topic-teal',
  orange: 'bg-topic-orange',
  blue: 'bg-topic-blue',
  green: 'bg-topic-green',
  ink: 'bg-topic-ink',
} as const;
export type MonoTone = keyof typeof MONO_FILL;

/** The palette washed out, for a chip whose text is in the full colour. */
export const MONO_WASH: Record<MonoTone, string> = {
  violet: 'bg-topic-violet/12',
  magenta: 'bg-topic-magenta/12',
  teal: 'bg-topic-teal/12',
  orange: 'bg-topic-orange/12',
  blue: 'bg-topic-blue/12',
  green: 'bg-topic-green/12',
  // The ink fill is near-black in both themes; washed and as text it uses the
  // page's own ink, which flips with the theme and stays readable on paper.
  ink: 'bg-ink/12',
};

/** The same palette as a text colour: what an SVG drawn in `currentColor` takes. */
export const MONO_INK: Record<MonoTone, string> = {
  violet: 'text-topic-violet',
  magenta: 'text-topic-magenta',
  teal: 'text-topic-teal',
  orange: 'text-topic-orange',
  blue: 'text-topic-blue',
  green: 'text-topic-green',
  ink: 'text-ink',
};

const monoVariants = cva(
  'inline-grid shrink-0 place-items-center font-bold text-on-media select-none',
  {
    variants: {
      tone: MONO_FILL,
      size: {
        sm: 'size-8 rounded-tile text-xs',
        lg: 'size-10 rounded-field text-meta',
      },
      round: { true: 'rounded-full' },
    },
    defaultVariants: { tone: 'ink', size: 'sm' },
  },
);

interface MonoProps extends VariantProps<typeof monoVariants> {
  name: string;
  className?: string;
  /**
   * The same name on the mark of one thing on two screens — a topic's card and
   * its sidebar — makes a page transition move the mark from one to the other.
   * Unique on a page, or the browser skips the transition.
   */
  transitionName?: string;
}

/** Up to two initials on a colour: how a product or a topic is told apart at a glance. */
export function Mono({ name, tone, size, round, className, transitionName }: MonoProps): ReactNode {
  return (
    <span
      aria-hidden
      className={cn(monoVariants({ tone, size, round }), className)}
      // eslint-disable-next-line no-restricted-syntax -- a name per topic, from data; not a design value.
      style={transitionName ? { viewTransitionName: transitionName } : undefined}
    >
      {monoOf(name)}
    </span>
  );
}

/** "Brain age" → "BA", "TrueIQ" → "TR"; the first letters of the first two words. */
export function monoOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    words.length > 1
      ? words
          .slice(0, 2)
          .map((word) => word.charAt(0))
          .join('')
      : (words[0] ?? '?').slice(0, 2);
  return initials.toUpperCase();
}
