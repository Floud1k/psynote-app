import type { ReactElement, ReactNode } from 'react';

import { cn } from './cn.js';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from './dialog.js';
import { useCompact } from './media.js';
import { Popover, PopoverContent, PopoverTrigger } from './popover.js';

interface ResponsivePopoverProps {
  /** One element, which opens it: a button, a chip. */
  trigger: ReactElement;
  /** Heads the sheet on a phone, and names the popover elsewhere. */
  title: string;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: 'start' | 'center' | 'end';
  /** Above the trigger, for one that sits at the bottom of the screen. */
  side?: 'top' | 'bottom';
  /** For the popover only: its width, its padding. */
  className?: string;
}

/**
 * A popover on a screen with room for one, a sheet from the bottom on a phone.
 * A popover there opens under a thumb, half off the screen, with its trigger
 * scrolled away behind the keyboard; a sheet is where the hand already is.
 */
export function ResponsivePopover({
  trigger,
  title,
  children,
  open,
  onOpenChange,
  align = 'start',
  side = 'bottom',
  className,
}: ResponsivePopoverProps): ReactNode {
  const compact = useCompact();

  if (compact) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        {/* The sheet does not scroll as a whole: its title and close stay put
            while a long list scrolls inside it. */}
        <DialogContent className="flex flex-col gap-3 overflow-hidden px-4 pt-6">
          <DialogTitle className="text-title shrink-0 px-2.5 pr-10">{title}</DialogTitle>
          <div className="-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 pt-0.5">{children}</div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    // Modal: inside a dialog, the dialog's scroll lock would otherwise eat the
    // wheel over the list, and Tab would leave the popover for the page's end.
    <Popover modal open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align={align}
        side={side}
        aria-label={title}
        className={cn('p-1.5', className)}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}
