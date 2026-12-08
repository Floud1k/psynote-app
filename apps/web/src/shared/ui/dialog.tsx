import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ComponentProps, HTMLAttributes, ReactNode } from 'react';

import { cn } from './cn.js';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>): ReactNode {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out bg-overlay fixed inset-0 z-50" />
      <DialogPrimitive.Content
        className={cn(
          // Unprefixed, so a caller's `max-w-3xl` replaces it; a `sm:` width
          // would sit in another variant, outlive the merge and win from 640px.
          'bg-paper shadow-dialog fixed z-50 w-full max-w-lg overflow-y-auto p-6',
          // A phone gets a sheet from the bottom edge, where the thumb is; it
          // scrolls inside itself, spans the screen whatever width was asked
          // for, and keeps clear of the home indicator.
          'max-sm:max-h-sheet max-sm:rounded-t-glass max-sm:pb-safe max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-w-none',
          'motion-safe:max-sm:data-[state=open]:animate-sheet-in',
          // Wider screens get a card in the middle.
          'sm:max-h-dialog sm:rounded-glass sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2',
          className,
        )}
        {...props}
      >
        <span
          aria-hidden
          className="bg-line absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full sm:hidden"
        />
        {children}
        <DialogPrimitive.Close className="text-muted-foreground hover:bg-glass-fill hover:text-ink size-7.5 absolute right-4 top-4 grid place-items-center rounded-full transition-colors">
          <X className="size-4" aria-hidden />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>): ReactNode {
  return <div className={cn('flex flex-col space-y-1.5 text-left', className)} {...props} />;
}

export function DialogFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>): ReactNode {
  return (
    <div
      className={cn('mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

export function DialogTitle({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>): ReactNode {
  return (
    <DialogPrimitive.Title
      className={cn('text-section font-semibold tracking-tight', className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>): ReactNode {
  return (
    <DialogPrimitive.Description
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  );
}
