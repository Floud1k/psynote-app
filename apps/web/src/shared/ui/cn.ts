import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * Tailwind 4 writes a size from a CSS variable as `w-(--name)`, which this
 * version of tailwind-merge does not know: `w-75 w-(--radix-…)` would keep both.
 */
const isCssVariable = (value: string): boolean => /^\(--[\w-]+\)$/.test(value);

/**
 * The named tokens styles.css adds to Tailwind's scales. tailwind-merge only
 * knows the stock ones, and an unknown `rounded-card` next to `rounded-full`
 * is kept twice and left to CSS order — the override silently does nothing.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      borderRadius: ['tile', 'field', 'well', 'pop', 'card', 'menu', 'block', 'sheet', 'glass'],
    },
    classGroups: {
      w: [{ w: [isCssVariable] }],
      'min-w': [{ 'min-w': [isCssVariable] }],
      'max-w': [{ 'max-w': [isCssVariable] }],
      'max-h': [{ 'max-h': [isCssVariable] }],
      // Unregistered, `text-label` reads as a colour and would knock out `text-ink`.
      'font-size': [
        {
          text: [
            'tag',
            'caption',
            'label',
            'meta',
            'control',
            'body',
            'item',
            'title',
            'lead',
            'section',
            'hero',
          ],
        },
      ],
      shadow: [
        {
          shadow: [
            'paper',
            'pill',
            'pop',
            'seg',
            'cta',
            'send',
            'banner',
            'lift',
            'tile',
            'account',
            'ring-paper',
            'ring-line',
            'ring-cta',
            'focus-cta',
            'dialog',
            'glass',
          ],
        },
      ],
    },
  },
});

/**
 * Merges class names, with later Tailwind utilities winning over earlier ones.
 *
 * Plain concatenation would leave `px-2 px-4` both in the class list and let
 * CSS source order decide — which is not what the caller passing `px-4` meant.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
