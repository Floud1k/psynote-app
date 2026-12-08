import type React from 'react';
import { cn } from '@/shared/ui';

/** Rail button: a round 40px icon, label in a tooltip on the right. */
export const RAIL_BUTTON =
  'relative grid size-10 shrink-0 place-items-center rounded-full transition-colors outline-offset-2 active:opacity-80';

/** Section button: neutral glass backgrounds; the section colour only tints the icon. */
export function railSectionClass(selected: boolean): string {
  return cn(
    RAIL_BUTTON,
    selected
      ? 'bg-ink/8 text-(--section) dark:bg-ink/10'
      : 'text-[color-mix(in_oklab,var(--section)_65%,var(--color-muted-foreground))] hover:bg-glass-fill hover:text-(--section)',
  );
}

export function sectionVar(section: string): React.CSSProperties {
  return { '--section': `var(--section-${section})` } as React.CSSProperties;
}
