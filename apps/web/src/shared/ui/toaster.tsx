import { Toaster as Sonner, toast } from 'sonner';
import type { ReactNode } from 'react';

/**
 * Toasts inherit the app's tokens rather than shipping their own palette, so
 * they stay correct in both themes without a second colour system to maintain.
 */
export function Toaster(): ReactNode {
  return (
    <Sonner
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast: 'bg-card text-card-foreground border border-border shadow-lg rounded-md',
          description: 'text-muted-foreground',
          actionButton: 'bg-primary text-primary-foreground',
          error: 'border-destructive/40',
        },
      }}
    />
  );
}

export { toast };
