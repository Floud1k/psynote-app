import { addDays, weekday } from '@/shared/lib/dates';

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

export const WEEK_HEAD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
