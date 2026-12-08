import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

import { cn } from './cn.js';

interface Place {
  x: number;
  width: number;
}

/**
 * The white pill under the picked item of a switch, sliding to the next one
 * rather than jumping. Measured from the DOM, so it follows whatever the items
 * are — buttons, links — and whatever width their labels give them.
 *
 * Until it has measured (a test without layout, a switch inside something
 * hidden) `placed` is false, and the picked item should paint its own pill.
 */
export function useSlidingPill<E extends HTMLElement>({
  picked,
  watch,
  className,
}: {
  /** A selector for the picked item inside the list: `[aria-current="page"]`. */
  picked: string;
  /** Anything whose change moves the pick — the value, the route. */
  watch: unknown;
  /** Its top and bottom, matching the list's padding: `inset-y-0.75`. */
  className?: string;
}): { ref: RefObject<E | null>; pill: ReactNode; placed: boolean } {
  const ref = useRef<E>(null);
  const [place, setPlace] = useState<Place | null>(null);

  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const measure = (): void => {
      const item = list.querySelector<HTMLElement>(picked);
      const next =
        item && item.offsetWidth > 0 ? { x: item.offsetLeft, width: item.offsetWidth } : null;
      setPlace((current) =>
        next && current?.x === next.x && current.width === next.width ? current : next,
      );
    };
    measure();
    // A label that changes width — a count going up, a font arriving late —
    // moves the items without moving the pick.
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    // Not the pill itself: its own slide would set every frame of it measuring again.
    for (const child of list.children) {
      if (!child.hasAttribute('data-pill')) observer.observe(child);
    }
    return () => {
      observer.disconnect();
    };
  }, [picked, watch]);

  const pill = place ? (
    <span
      aria-hidden
      data-pill
      className={cn(
        'bg-paper shadow-seg pointer-events-none absolute left-0 rounded-full transition-[transform,width] duration-300 ease-out motion-reduce:transition-none',
        className,
      )}
      // eslint-disable-next-line no-restricted-syntax -- a position measured from the DOM, not a design value.
      style={{ width: place.width, transform: `translateX(${String(place.x)}px)` }}
    />
  ) : null;

  return { ref, pill, placed: place !== null };
}
