import { useEffect, useState, type ReactNode, type RefObject } from 'react';

import { cn } from './cn.js';

interface Position {
  pages: number;
  page: number;
}

/** A sliver past the last screenful is not another page to show a dot for. */
const PAGE_SLACK = 0.05;

function positionOf(row: HTMLElement): Position {
  const pages = Math.max(1, Math.ceil(row.scrollWidth / row.clientWidth - PAGE_SLACK));
  const max = row.scrollWidth - row.clientWidth;
  const page = max <= 0 ? 0 : Math.round((row.scrollLeft / max) * (pages - 1));
  return { pages, page };
}

interface ScrollDotsProps {
  /** The row that scrolls sideways. */
  target: RefObject<HTMLElement | null>;
  /** Anything whose change adds or removes what the row holds — its items' count. */
  watch: unknown;
  /** The group's accessible name: "Topics". */
  label: string;
  /** Each dot's name: "2 of 3". */
  pageLabel: (page: number, pages: number) => string;
  className?: string;
}

/**
 * Dots under a row that scrolls sideways, as on a carousel: how many
 * screenfuls it holds and which one is showing, so a card cut off at the edge
 * reads as "more this way". A dot scrolls to its screenful. Nothing is drawn
 * while everything fits.
 */
export function ScrollDots({
  target,
  watch,
  label,
  pageLabel,
  className,
}: ScrollDotsProps): ReactNode {
  const [position, setPosition] = useState<Position>({ pages: 1, page: 0 });

  useEffect(() => {
    const row = target.current;
    if (!row) return;
    const measure = (): void => {
      const next = positionOf(row);
      setPosition((current) =>
        current.pages === next.pages && current.page === next.page ? current : next,
      );
    };
    measure();
    row.addEventListener('scroll', measure, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(row);
    return () => {
      row.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [target, watch]);

  if (position.pages <= 1) return null;

  const go = (page: number): void => {
    const row = target.current;
    if (!row) return;
    const max = row.scrollWidth - row.clientWidth;
    row.scrollTo({ left: (page / (position.pages - 1)) * max, behavior: 'smooth' });
  };

  return (
    <div role="group" aria-label={label} className={cn('flex justify-center gap-1.5', className)}>
      {Array.from({ length: position.pages }, (_, page) => {
        const on = page === position.page;
        return (
          <button
            key={page}
            type="button"
            aria-label={pageLabel(page + 1, position.pages)}
            aria-current={on ? 'true' : undefined}
            className={cn(
              'h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none',
              on ? 'bg-ink w-5' : 'bg-ink/20 hover:bg-ink/40 w-1.5',
            )}
            onClick={() => {
              go(page);
            }}
          />
        );
      })}
    </div>
  );
}
