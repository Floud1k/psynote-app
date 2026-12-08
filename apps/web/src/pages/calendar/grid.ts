import { addDays, weekday } from '@/shared/lib/dates';
import { tx } from '@/shared/i18n';

/** Monday-first month grid: weeks of 7 dates (null outside the month). */
export function monthGrid(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const lead = (weekday(first) + 6) % 7; // Monday = 0
  const days: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) days.push(d);
  while (days.length % 7) days.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
}

/** A month whose busiest day has fewer sessions than this still scales against it (2 sessions ≠ "full"). */
export const HEAT_MIN_PEAK = 4;

/** Calendar load heat: 0 — no sessions, 1…4 — the day's share of the month's peak. */
export function heatLevel(sessions: number, peak: number): number {
  if (sessions <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((sessions / Math.max(1, peak)) * 4)));
}

export const WEEK_HEAD = [tx('Пн'), tx('Вт'), tx('Ср'), tx('Чт'), tx('Пт'), tx('Сб'), tx('Вс')];
