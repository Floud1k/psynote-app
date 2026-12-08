import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area';
import type { ReactNode, Ref } from 'react';

import { cn } from './cn.js';

type Orientation = 'vertical' | 'horizontal';

function Scrollbar({ orientation }: { orientation: Orientation }): ReactNode {
  return (
    <ScrollAreaPrimitive.Scrollbar
      orientation={orientation}
      className="z-10 flex touch-none select-none p-0.5 transition-opacity data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:w-2.5 data-[orientation=horizontal]:flex-col"
    >
      <ScrollAreaPrimitive.Thumb className="bg-scrollbar hover:bg-scrollbar-hover relative flex-1 rounded-full" />
    </ScrollAreaPrimitive.Scrollbar>
  );
}

interface ScrollAreaProps {
  children: ReactNode;
  /**
   * The box: where it sits and how tall it is — `h-*`, `flex-1 min-h-0`, a
   * background. It keeps a gutter on the scrolling side for the bar to run in;
   * `pr-0` or `pb-0` here gives it back where nothing can overflow.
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
      type="hover"
      scrollHideDelay={600}
      // The bar runs in a gutter of its own rather than over the content, where
      // it covered the edge of every card in a list.
      className={cn(
        'relative overflow-hidden',
        orientation !== 'horizontal' && 'pr-3',
        orientation !== 'vertical' && 'pb-3',
        className,
      )}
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
      {orientation !== 'horizontal' ? <Scrollbar orientation="vertical" /> : null}
      {orientation !== 'vertical' ? <Scrollbar orientation="horizontal" /> : null}
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  );
}
