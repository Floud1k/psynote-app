import { trackFeature } from '@/shared/analytics';
import { useEffect, useRef, type RefObject } from 'react';
import { useNavigate } from 'react-router';

export type SwipeDirection = 'next' | 'prev';

/** Travel before the gesture picks a direction, and how much more sideways than vertical it must be. */
const LOCK_PX = 10;
const RATIO = 1.2;
/** A swipe turns the page past this share of the width, or when flicked faster than FLICK px/ms. */
const COMMIT_SHARE = 0.28;
const FLICK = 0.45;
/** A flick still needs this much travel: a twitch of the finger must not turn the page. */
const FLICK_MIN_PX = 40;
/** No neighbour on that side: the page only gives a little (rubber band). */
const EDGE_RESISTANCE = 0.22;
const OUT_MS = 190;
const BACK_MS = 280;
const EASE_OUT = 'cubic-bezier(0.2, 0, 0, 1)';
const EASE_BACK = 'cubic-bezier(0.34, 1.4, 0.64, 1)';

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

const modalOpen = () =>
  !!document.querySelector('[aria-modal="true"]:not(.invisible), [role="dialog"][data-state="open"]');

/**
 * Phone gesture between the sections of the bottom bar. The page follows the finger (with a
 * rubber band where there is no neighbour); on release it either slides away and the neighbour
 * comes in from that side, or springs back. The moving element is the one marked
 * `data-swipe-page` inside `ref`; it is styled directly, without re-rendering React per frame.
 */
export function useSwipeNav(
  ref: RefObject<HTMLElement | null>,
  paths: string[],
  current: number,
  onSwipe: (dir: SwipeDirection, to: string) => void,
  enabled: boolean,
): void {
  const navigate = useNavigate();
  const state = useRef({ paths, current, onSwipe, navigate });
  useEffect(() => {
    state.current = { paths, current, onSwipe, navigate };
  });

  useEffect(() => {
    const root = ref.current;
    if (!root || !enabled) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let start: { x: number; y: number; t: number } | null = null;
    let mode: 'undecided' | 'horizontal' | 'vertical' = 'undecided';
    let page: HTMLElement | null = null;
    let last = { x: 0, t: 0, v: 0 };
    let busy = false;

    const neighbour = (dir: SwipeDirection) => {
      const { paths: list, current: i } = state.current;
      if (i < 0) return undefined;
      return list[dir === 'next' ? i + 1 : i - 1];
    };
    const place = (dx: number, transition: string | null) => {
      if (!page) return;
      page.style.transition = transition ?? 'none';
      page.style.transform = dx ? `translate3d(${dx}px, 0, 0)` : '';
      page.style.opacity = dx ? String(Math.max(0.55, 1 - Math.abs(dx) / (root.clientWidth * 1.4))) : '';
    };
    const clear = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.transition = '';
      el.style.transform = '';
      el.style.opacity = '';
      el.style.willChange = '';
    };

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (busy || e.touches.length !== 1 || !t || ownsHorizontalGesture(e.target, root) || modalOpen()) {
        start = null;
        return;
      }
      start = { x: t.clientX, y: t.clientY, t: performance.now() };
      last = { x: t.clientX, t: start.t, v: 0 };
      mode = 'undecided';
      page = root.querySelector<HTMLElement>('[data-swipe-page]');
    };

    const onMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!start || !t || !page) return;
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (mode === 'undecided') {
        if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
        mode = Math.abs(dx) > Math.abs(dy) * RATIO ? 'horizontal' : 'vertical';
        if (mode === 'horizontal') page.style.willChange = 'transform, opacity';
      }
      if (mode !== 'horizontal') return;
      const now = performance.now();
      if (now > last.t) last = { x: t.clientX, t: now, v: (t.clientX - last.x) / (now - last.t) };
      const has = neighbour(dx < 0 ? 'next' : 'prev');
      place(has ? dx : dx * EDGE_RESISTANCE, null);
    };

    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      const s = start;
      start = null;
      if (!s || !t || mode !== 'horizontal' || !page) return;
      const dx = t.clientX - s.x;
      const dir: SwipeDirection = dx < 0 ? 'next' : 'prev';
      const target = neighbour(dir);
      const width = root.clientWidth;
      const fast = Math.abs(dx) > FLICK_MIN_PX && Math.abs(last.v) > FLICK && Math.sign(last.v) === Math.sign(dx);
      const leaving = page;

      if (!target || (Math.abs(dx) < width * COMMIT_SHARE && !fast)) {
        // Not far or fast enough: spring back into place.
        place(0, reduced ? 'none' : `transform ${BACK_MS}ms ${EASE_BACK}, opacity ${BACK_MS}ms ${EASE_OUT}`);
        window.setTimeout(() => clear(leaving), reduced ? 0 : BACK_MS + 20);
        return;
      }

      // Slide the page out to that side, then the neighbour comes in from the other side.
      busy = true;
      const go = () => {
        busy = false;
        const { onSwipe: cb, navigate: nav } = state.current;
        cb(dir, target);
        trackFeature('nav.swipe', { dir });
        nav(target);
      };
      if (reduced) {
        clear(leaving);
        go();
        return;
      }
      place(
        dir === 'next' ? -width * 0.6 : width * 0.6,
        `transform ${OUT_MS}ms ${EASE_OUT}, opacity ${OUT_MS}ms ${EASE_OUT}`,
      );
      leaving.style.opacity = '0';
      window.setTimeout(go, OUT_MS - 20);
    };

    const onCancel = () => {
      if (mode === 'horizontal') place(0, `transform ${BACK_MS}ms ${EASE_BACK}`);
      const el = page;
      window.setTimeout(() => clear(el), BACK_MS + 20);
      start = null;
    };

    root.addEventListener('touchstart', onStart, { passive: true });
    root.addEventListener('touchmove', onMove, { passive: true });
    root.addEventListener('touchend', onEnd, { passive: true });
    root.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      root.removeEventListener('touchstart', onStart);
      root.removeEventListener('touchmove', onMove);
      root.removeEventListener('touchend', onEnd);
      root.removeEventListener('touchcancel', onCancel);
    };
  }, [ref, enabled]);
}
