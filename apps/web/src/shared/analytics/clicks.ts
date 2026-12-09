import { pathPattern } from './screen';

/** What counts as a control the person meant to press. */
export const INTERACTIVE =
  'a[href], button, summary, select, label, input:not([type=hidden]), textarea, [role=button], [role=tab], [role=option], [role=menuitem], [role=menuitemradio], [role=switch], [role=checkbox], [role=radio], [role=link], [data-track]';

const KEY = /^[\w.:/-]{1,64}$/;

/**
 * Name of a pressed control without any visible text: the nearest `data-track` key, an internal
 * link as a route pattern, or the control's kind.
 */
export function clickTarget(el: Element): string {
  const tracked = el.closest<HTMLElement>('[data-track]')?.dataset.track;
  if (tracked && KEY.test(tracked)) return tracked;
  const control = el.closest(INTERACTIVE) ?? el;
  if (control instanceof HTMLAnchorElement) {
    try {
      const url = new URL(control.href, window.location.href);
      return url.origin === window.location.origin ? `link:${pathPattern(url.pathname)}` : `link:${url.host}`;
    } catch {
      return 'link';
    }
  }
  const role = control.getAttribute('role');
  if (role) return role;
  const tag = control.tagName.toLowerCase();
  if (tag === 'input') return `input:${(control as HTMLInputElement).type}`;
  if (tag === 'button' && (control as HTMLButtonElement).type === 'submit') return 'submit';
  return tag;
}

/** Looks clickable (pointer cursor) but is not a control. */
export function looksClickable(el: Element): boolean {
  return (
    !el.closest(INTERACTIVE) &&
    typeof getComputedStyle === 'function' &&
    getComputedStyle(el).cursor === 'pointer'
  );
}

/** 3+ clicks within a second on (about) the same spot: the UI did not answer. */
export class RageDetector {
  private clicks: { t: number; x: number; y: number }[] = [];
  private firedAt = -Infinity;

  constructor(
    private readonly count = 3,
    private readonly windowMs = 1000,
    private readonly radius = 30,
  ) {}

  /** True once per burst. */
  add(t: number, x: number, y: number): boolean {
    this.clicks = this.clicks.filter(
      (c) => t - c.t <= this.windowMs && Math.hypot(c.x - x, c.y - y) <= this.radius,
    );
    this.clicks.push({ t, x, y });
    if (this.clicks.length >= this.count && t - this.firedAt > this.windowMs) {
      this.firedAt = t;
      return true;
    }
    return false;
  }
}
