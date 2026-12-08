import { currentLocale, tx } from '@/shared/i18n';

/**
 * Wall-clock dates as 'YYYY-MM-DD' strings. Arithmetic goes through UTC, so the browser's
 * time zone never shifts a date. Names come from Intl in the UI language.
 */

const pad = (n: number) => String(n).padStart(2, '0');
const parse = (d: string) => new Date(d + 'T00:00:00Z');
const format = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fmt = (opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(currentLocale(), { timeZone: 'UTC', ...opts });

/** Sunday-first, like Date#getDay. */
const SUNDAYS = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 0, 4 + i)));
export const WEEKDAYS_SHORT: string[] = SUNDAYS.map((d) =>
  cap(fmt({ weekday: 'short' }).format(d).replace('.', '')),
);
export const WEEKDAYS_FULL: string[] = SUNDAYS.map((d) => cap(fmt({ weekday: 'long' }).format(d)));
/** Standalone month names ("декабрь"), lower-case. */
export const MONTHS_NOM: string[] = Array.from({ length: 12 }, (_, m) =>
  fmt({ month: 'long' }).format(new Date(Date.UTC(2026, m, 1))),
);

export function addDays(d: string, n: number): string {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return format(x);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parse(a).getTime() - parse(b).getTime()) / 864e5);
}

export function weekday(d: string): number {
  return parse(d).getUTCDay();
}

/** Local date of the browser (for defaults before the server tells us "today"). */
export function localToday(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "8 декабря" / "8 December" (+ year when different from `today`'s year). */
export function dayMonth(d: string, today?: string): string {
  const withYear = today ? today.slice(0, 4) !== d.slice(0, 4) : false;
  return fmt({ day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) })
    .format(parse(d))
    .replace(/\s?г\.$/, '');
}

/** "Сегодня" / "Завтра" / "Вчера" / "Пятница, 12 декабря". */
export function relativeDay(d: string, today: string): string {
  const off = diffDays(d, today);
  if (off === 0) return tx('Сегодня');
  if (off === 1) return tx('Завтра');
  if (off === -1) return tx('Вчера');
  return `${WEEKDAYS_FULL[weekday(d)]}, ${dayMonth(d, today)}`;
}

/** "Пн, 8 декабря" style short label. */
export function shortDay(d: string): string {
  return `${WEEKDAYS_SHORT[weekday(d)]}, ${dayMonth(d)}`;
}

/** "Декабрь 2026". */
export function monthTitle(month: string): string {
  return `${cap(MONTHS_NOM[+month.slice(5, 7) - 1] ?? '')} ${month.slice(0, 4)}`;
}

export function shiftMonth(month: string, offset: number): string {
  const d = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1 + offset, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}
