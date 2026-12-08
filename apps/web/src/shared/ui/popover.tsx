import * as PopoverPrimitive from '@radix-ui/react-popover';
import type { ComponentProps, ReactNode } from 'react';

import { cn } from './cn.js';

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverClose = PopoverPrimitive.Close;

/** A paper card that floats under its trigger: a form or a picker, not a menu of commands. */
export function PopoverContent({
  className,
  align = 'start',
  sideOffset = 8,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>): ReactNode {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        className={cn(
          'bg-paper text-ink rounded-menu shadow-pop w-75 max-w-(--radix-popover-content-available-width) z-50 p-2 outline-none',
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}
