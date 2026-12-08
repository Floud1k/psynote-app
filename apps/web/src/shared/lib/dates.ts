import { MONTHS_GEN, MONTHS_NOM, WEEKDAYS_SHORT } from '@psynote/contracts';

/**
 * Wall-clock dates as 'YYYY-MM-DD' strings. Arithmetic goes through UTC, so the browser's
 * time zone never shifts a date.
 */
export const WEEKDAYS_FULL = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];

const pad = (n: number) => String(n).padStart(2, '0');
const parse = (d: string) => new Date(d + 'T00:00:00Z');
const format = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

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

/** "8 декабря" (+ year when different from `today`'s year). */
export function dayMonth(d: string, today?: string): string {
  const base = `${+d.slice(8, 10)} ${MONTHS_GEN[+d.slice(5, 7) - 1]}`;
  return today && today.slice(0, 4) !== d.slice(0, 4) ? `${base} ${d.slice(0, 4)}` : base;
}

/** "Сегодня" / "Завтра" / "Вчера" / "Пятница, 12 декабря". */
export function relativeDay(d: string, today: string): string {
  const off = diffDays(d, today);
  if (off === 0) return 'Сегодня';
  if (off === 1) return 'Завтра';
  if (off === -1) return 'Вчера';
  return `${WEEKDAYS_FULL[weekday(d)]}, ${dayMonth(d, today)}`;
}

/** "Пн, 8 дек." style short label. */
export function shortDay(d: string): string {
  return `${WEEKDAYS_SHORT[weekday(d)]}, ${dayMonth(d)}`;
}

/** "Декабрь 2026". */
export function monthTitle(month: string): string {
  const name = MONTHS_NOM[+month.slice(5, 7) - 1] ?? '';
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`;
}

export function shiftMonth(month: string, offset: number): string {
  const d = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7) - 1 + offset, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

export { WEEKDAYS_SHORT, MONTHS_GEN, MONTHS_NOM };
