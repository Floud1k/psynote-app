import type { SessionView } from '@psynote/contracts';
import { addDays, diffDays } from '@/shared/lib/dates';

/** How far ahead the home screen lets you look (legacy HORIZON: weekly series are kept this far). */
export const HORIZON = 62;

/** How far back the home screen lets you look: 9 whole weeks of history. */
export const PAST = 63;

/** Selected day as an offset from today, clamped to -PAST…HORIZON (legacy `s.day`). */
export function dayOffset(selected: string | null, today: string): number {
  if (!selected || !/^\d{4}-\d{2}-\d{2}$/.test(selected)) return 0;
  const off = diffDays(selected, today);
  return off >= -PAST && off <= HORIZON ? off : 0;
}

/** Weeks are 7-day blocks starting from today, not calendar weeks (legacy wkNav); past weeks are negative. */
export function weekOf(offset: number): number {
  return Math.floor(offset / 7);
}

export const firstWeek = (): number => weekOf(-PAST);
export const lastWeek = (): number => weekOf(HORIZON);

export function weekRange(today: string, week: number): { from: string; to: string } {
  return { from: addDays(today, week * 7), to: addDays(today, week * 7 + 6) };
}

/** "8–14 декабря" / "December 29 – January 4", in the UI language. */
export function weekLabel(from: string, to: string, locale: string): string {
  const f = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const a = new Date(from + 'T00:00:00Z');
  const b = new Date(to + 'T00:00:00Z');
  try {
    return f.formatRange(a, b);
  } catch {
    return `${f.format(a)} – ${f.format(b)}`;
  }
}

const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);

/** Working slots of a future day that no scheduled session overlaps (legacy freeSlots). */
export function freeSlotsOf(
  slots: readonly string[],
  durationMin: number,
  sessions: readonly Pick<SessionView, 'time' | 'durationMin' | 'status'>[],
): string[] {
  const busy = sessions.filter((s) => s.status === 'scheduled');
  return [...slots]
    .sort((a, b) => toMin(a) - toMin(b))
    .filter((t) => {
      const a = toMin(t);
      return !busy.some((s) => a < toMin(s.time) + s.durationMin && toMin(s.time) < a + durationMin);
    });
}

/** Figures of the selected day: sessions held/planned, hours of work, money received. */
export function dayStats(sessions: readonly SessionView[]): {
  count: number;
  hours: number;
  receivedMinor: number;
} {
  const held = sessions.filter((s) => s.status === 'scheduled');
  const mins = held.reduce((a, s) => a + s.durationMin, 0);
  return {
    count: held.length,
    hours: Math.round((mins / 60) * 10) / 10,
    receivedMinor: held.filter((s) => s.paid && !s.packageId).reduce((a, s) => a + s.priceMinor, 0),
  };
}
