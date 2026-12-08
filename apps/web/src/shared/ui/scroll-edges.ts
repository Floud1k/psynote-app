import { useEffect, type RefObject } from 'react';

/** Less than this past an edge is rounding, not more to scroll to. */
const EDGE_SLACK_PX = 2;

/**
 * Marks which edges of a row that scrolls sideways have more past them —
 * `data-more-start`, `data-more-end` — for `scroll-fade-x` to fade them out.
 * Set on the element directly: it changes with every scroll frame, and a
 * re-render per frame would cost the whole row.
 */
export function useScrollEdges(target: RefObject<HTMLElement | null>, watch: unknown): void {
  useEffect(() => {
    const row = target.current;
    if (!row) return;
    // Snapping lands a row with padding a few pixels in from either end; that
    // is the end, not more past it, or the first card fades as the page opens.
    // Read on resize only — the padding changes with the breakpoint, not the scroll.
    let start = EDGE_SLACK_PX;
    let end = EDGE_SLACK_PX;
    const measure = (): void => {
      const style = getComputedStyle(row);
      start = EDGE_SLACK_PX + (parseFloat(style.paddingLeft) || 0);
      end = EDGE_SLACK_PX + (parseFloat(style.paddingRight) || 0);
      mark();
    };
    const mark = (): void => {
      const max = row.scrollWidth - row.clientWidth;
      row.toggleAttribute('data-more-start', row.scrollLeft > start);
      row.toggleAttribute('data-more-end', row.scrollLeft < max - end);
    };
    measure();
    row.addEventListener('scroll', mark, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(row);
    return () => {
      row.removeEventListener('scroll', mark);
      observer?.disconnect();
    };
  }, [target, watch]);
}
