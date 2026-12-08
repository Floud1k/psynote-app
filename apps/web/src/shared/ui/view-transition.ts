import { flushSync } from 'react-dom';

/**
 * Runs a change to the screen as a view transition, so what moves glides
 * instead of jumping: a panel folding into a button, a page into the next.
 * Elements that share a `view-transition-name` before and after morph into
 * each other; the rest cross-fades.
 *
 * The update is flushed inside the transition because the browser snapshots
 * the page as the callback returns — a React update still queued then would
 * be photographed half-done. Without view transitions, or with reduced motion,
 * the change simply happens.
 *
 * `scope` is set as `data-view-transition` on the page for as long as the
 * transition runs, so an element can carry its name only then — the name
 * makes it a layer of its own in every transition, and a layer loses what a
 * backdrop filter painted under it, which flickers when the page changes.
 */
export function withViewTransition(update: () => void, scope?: string): void {
  // Tests run without matchMedia; they have no view transitions either.
  const reduced =
    typeof window.matchMedia !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (typeof document.startViewTransition !== 'function' || reduced) {
    update();
    return;
  }
  const root = document.documentElement;
  if (scope) root.dataset.viewTransition = scope;
  const transition = document.startViewTransition(() => {
    flushSync(update);
  });
  void transition.finished.finally(() => {
    if (root.dataset.viewTransition === scope) delete root.dataset.viewTransition;
  });
}
