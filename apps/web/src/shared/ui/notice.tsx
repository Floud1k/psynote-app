import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from './cn.js';

const noticeVariants = cva('text-meta flex flex-wrap items-center gap-x-3 gap-y-2', {
  variants: {
    /** On the page, a card of its own; inside a card or a dialog, a sunk well. */
    surface: {
      card: 'bg-paper rounded-card shadow-paper p-5',
      well: 'bg-paper-sunk rounded-well p-4',
    },
    tone: {
      muted: 'text-muted-foreground',
      error: 'text-bad',
    },
  },
  defaultVariants: { surface: 'card', tone: 'muted' },
});

interface NoticeProps extends VariantProps<typeof noticeVariants> {
  children: ReactNode;
  /** What to do about it: try again, add the first one. */
  action?: ReactNode;
  className?: string;
}

/**
 * The one line a list shows in place of its items: nothing yet, nothing
 * matches, it could not be loaded. An error is announced, so a screen reader
 * hears that the list failed rather than that it is empty.
 */
export function Notice({ surface, tone, children, action, className }: NoticeProps): ReactNode {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cn(noticeVariants({ surface, tone }), className)}
    >
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  );
}
