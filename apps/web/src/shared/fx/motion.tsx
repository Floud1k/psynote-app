import { useEffect, useState, type ReactNode } from 'react';
import { Skeleton } from '@/shared/ui';

/**
 * Route fallback that stays invisible for quick loads: the skeleton only appears when a lazy
 * page takes longer than `delay`, so fast navigations don't flash a placeholder.
 */
export function DelayedSkeleton({ delay = 300 }: { delay?: number }): ReactNode {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setShow(true), delay);
    return () => window.clearTimeout(t);
  }, [delay]);
  return show ? <Skeleton className="rounded-card animate-appear h-[40rem]" /> : null;
}

/* ───────────── Material ripple ───────────── */

const RIPPLE_TARGETS =
  'button:not(:disabled):not([data-no-ripple]), a[href].rounded-full, a[href][class*="rounded-well"], a[href][class*="rounded-card"], [role="option"], [role="tab"], [data-ripple]';

let installed = false;

/**
 * One global listener adds an ink ripple to pressable elements (Material "state layer"):
 * a circle grows from the touch point and fades. No per-component wiring; respects
 * reduced motion; elements opt out with data-no-ripple.
 */
export function installRipple(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const el = (e.target as Element | null)?.closest<HTMLElement>(RIPPLE_TARGETS);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width > 900 || rect.height > 400) return; // not on big containers
      const size = Math.hypot(rect.width, rect.height) * 2;
      const ink = document.createElement('span');
      ink.className = 'md-ripple';
      ink.style.width = ink.style.height = `${size}px`;
      ink.style.left = `${e.clientX - rect.left - size / 2}px`;
      ink.style.top = `${e.clientY - rect.top - size / 2}px`;
      const cs = getComputedStyle(el);
      if (cs.position === 'static') el.style.position = 'relative';
      if (cs.overflow !== 'hidden') el.classList.add('md-ripple-host');
      el.appendChild(ink);
      const done = () => ink.remove();
      ink.addEventListener('animationend', done, { once: true });
      window.setTimeout(done, 900);
    },
    { passive: true },
  );
}
