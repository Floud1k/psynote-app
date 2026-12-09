import { Loader2 } from 'lucide-react';
import type { HTMLAttributes, ReactNode } from 'react';

import { cn } from './cn.js';

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>): ReactNode {
  return <div className={cn('bg-muted animate-pulse rounded-md', className)} {...props} />;
}

export function Spinner({ className }: { className?: string }): ReactNode {
  return <Loader2 className={cn('text-muted-foreground h-4 w-4 animate-spin', className)} aria-hidden />;
}

export function Separator({ className, ...props }: HTMLAttributes<HTMLDivElement>): ReactNode {
  return <div role="separator" className={cn('bg-border h-px w-full', className)} {...props} />;
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

/**
 * An empty list is a moment of doubt — "is it loading, broken, or genuinely
 * empty?" — so the empty state always says which, and offers the next step.
 */
export function EmptyState({ icon, title, description, action }: EmptyStateProps): ReactNode {
  return (
    <div className="border-border flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-12 text-center">
      {/* The icon sits in a soft disc of the theme's accent: friendlier than a grey glyph. */}
      {icon ? (
        <div className="bg-cta/10 text-cta grid size-12 place-items-center rounded-full" aria-hidden>
          {icon}
        </div>
      ) : null}
      <div className="max-w-sm space-y-1">
        <p className="text-sm font-medium">{title}</p>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
