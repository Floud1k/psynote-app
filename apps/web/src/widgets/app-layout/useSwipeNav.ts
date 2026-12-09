import { trackFeature } from '@/shared/analytics';
import { useEffect, useRef, type RefObject } from 'react';
import { useNavigate } from 'react-router';

export type SwipeDirection = 'next' | 'prev';

/** Minimal horizontal travel and how much more horizontal than vertical a swipe must be. */
const MIN_DX = 70;
const RATIO = 1.8;
const MAX_MS = 600;

/**
 * Elements a horizontal swipe belongs to: text fields, sliders, horizontal scrollers and anything
 * marked data-no-swipe (carousels, week strips…). The page itself is not switched there.
 */
function ownsHorizontalGesture(target: EventTarget | null, root: HTMLElement): boolean {
  for (let el = target as HTMLElement | null; el && el !== root; el = el.parentElement) {
    if (el.dataset.noSwipe !== undefined) return true;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) return true;
    if (el.getAttribute('role') === 'slider') return true;
    const ox = getComputedStyle(el).overflowX;
    if ((ox === 'auto' || ox === 'scroll') && el.scrollWidth > el.clientWidth + 1) return true;
  }
  return false;
}

/**
 * Phone gesture: a quick horizontal swipe over the page moves to the neighbouring section of the
 * bottom bar (left → next, right → previous). Ignored while a dialog or sheet is open.
 */
export function useSwipeNav(
  ref: RefObject<HTMLElement | null>,
  paths: string[],
  current: number,
  onSwipe: (dir: SwipeDirection, to: string) => void,
  enabled: boolean,
): void {
  const navigate = useNavigate();
  const state = useRef({ paths, current, onSwipe });
  useEffect(() => {
    state.current = { paths, current, onSwipe };
  });

  useEffect(() => {
    const root = ref.current;
    if (!root || !enabled) return;
    let start: { x: number; y: number; t: number } | null = null;

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      start =
        e.touches.length === 1 && t && !ownsHorizontalGesture(e.target, root) && !document.querySelector('[aria-modal="true"]:not(.invisible), [role="dialog"][data-state="open"]')
          ? { x: t.clientX, y: t.clientY, t: performance.now() }
          : null;
    };
    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!start || !t) return;
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      const quick = performance.now() - start.t < MAX_MS;
      start = null;
      if (!quick || Math.abs(dx) < MIN_DX || Math.abs(dx) < Math.abs(dy) * RATIO) return;
      const { paths: list, current: i, onSwipe: cb } = state.current;
      if (i < 0) return;
      const dir: SwipeDirection = dx < 0 ? 'next' : 'prev';
      const target = list[dir === 'next' ? i + 1 : i - 1];
      if (!target) return;
      cb(dir, target);
      trackFeature('nav.swipe', { dir });
      navigate(target);
    };
    root.addEventListener('touchstart', onStart, { passive: true });
    root.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchend', onEnd);
    };
  }, [ref, enabled, navigate]);
}
