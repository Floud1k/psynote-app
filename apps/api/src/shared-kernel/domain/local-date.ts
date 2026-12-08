/**
 * Wall-clock calendar helpers on 'YYYY-MM-DD' / 'HH:MM' strings.
 * Arithmetic goes through UTC so no host time zone can leak in.
 */

const pad = (n: number) => (n < 10 ? '0' + n : '' + n);

export function parseDate(d: string): Date {
  return new Date(d + 'T00:00:00Z');
}

export function formatDate(d: Date): string {
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}

export function addDays(d: string, n: number): string {
  const x = parseDate(d);
  x.setUTCDate(x.getUTCDate() + n);
  return formatDate(x);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDate(a).getTime() - parseDate(b).getTime()) / 864e5);
}

/** 0 = Sunday … 6 = Saturday (as JS getDay). */
export function weekday(d: string): number {
  return parseDate(d).getUTCDay();
}

export function monthOf(d: string): string {
  return d.slice(0, 7);
}

export function shiftMonth(month: string, offset: number): string {
  const y = +month.slice(0, 4);
  const m = +month.slice(5, 7) - 1 + offset;
  const d = new Date(Date.UTC(y, m, 1));
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1);
}

export function monthStart(month: string): string {
  return month + '-01';
}

export function monthEnd(month: string): string {
  return addDays(shiftMonth(month, 1) + '-01', -1);
}

export function daysInMonth(month: string): number {
  return +monthEnd(month).slice(8, 10);
}

export function toMinutes(t: string): number {
  return parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3, 5), 10);
}

export function fromMinutes(min: number): string {
  return pad(Math.floor(min / 60)) + ':' + pad(min % 60);
}

/** HH:MM:SS (postgres time) -> HH:MM */
export function hhmm(t: string): string {
  return t.slice(0, 5);
}

/** True for an IANA time zone the runtime knows ("Europe/Minsk"). */
export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
