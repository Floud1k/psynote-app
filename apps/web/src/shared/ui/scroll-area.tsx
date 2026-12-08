import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area';
import type { ReactNode, Ref } from 'react';

import { cn } from './cn.js';

type Orientation = 'vertical' | 'horizontal';

/**
 * Radix only lets the viewport scroll on an axis whose scrollbar is mounted, so the bar
 * stays in the tree — just invisible and zero-sized (scrollbars are hidden app-wide).
 */
function HiddenScrollbar({ orientation }: { orientation: Orientation }): ReactNode {
  return (
    <ScrollAreaPrimitive.Scrollbar
      orientation={orientation}
      className="pointer-events-none size-0 opacity-0"
    >
      <ScrollAreaPrimitive.Thumb />
    </ScrollAreaPrimitive.Scrollbar>
  );
}

interface ScrollAreaProps {
  children: ReactNode;
  /**
   * The box: where it sits and how tall it is — `h-*`, `flex-1 min-h-0`, a
   * background.
   */
  className?: string;
  /**
   * The part that scrolls. A `max-h-*` goes here, not on the box, so the box
   * is as tall as its content up to that; padding goes here too, so the
   * content scrolls under the edge rather than being clipped at it.
   */
  viewportClassName?: string;
  /** Sideways as well, for a table or a strip wider than the screen. */
  orientation?: Orientation | 'both';
  viewportRef?: Ref<HTMLDivElement>;
}

/**
 * A box that scrolls with the kit's own scrollbar: the platform's is hidden,
 * and a thin thumb shows while the pointer is over the box or it is moving.
 * Keyboard, wheel and touch scrolling stay the browser's, so nothing about how
 * it scrolls changes — only how it looks, the same on every system.
 */
export function ScrollArea({
  children,
  className,
  viewportClassName,
  orientation = 'vertical',
  viewportRef,
}: ScrollAreaProps): ReactNode {
  return (
    <ScrollAreaPrimitive.Root
      type="always"
      scrollHideDelay={600}
      // Scrollbars are hidden app-wide, so no gutter is reserved for them.
      className={cn('relative overflow-hidden', className)}
    >
      <ScrollAreaPrimitive.Viewport
        ref={viewportRef}
        className={cn(
          'size-full overscroll-contain',
          // Radix wraps the content in a `display: table` box so a horizontal
          // scroll can measure it, which also lets a long word or a
          // `truncate` push the box wider than the screen. Vertical-only
          // boxes take a plain block instead.
          orientation === 'vertical' && '[&>div]:block!',
          viewportClassName,
        )}
      >
        {children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollAreaPrimitive.Corner />
      {orientation !== 'horizontal' ? <HiddenScrollbar orientation="vertical" /> : null}
      {orientation !== 'vertical' ? <HiddenScrollbar orientation="horizontal" /> : null}
    </ScrollAreaPrimitive.Root>
  );
}
