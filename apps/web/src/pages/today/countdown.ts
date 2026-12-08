import { tx } from '@/shared/i18n';
/** Minutes from now until HH:MM on `date` (may be negative). Both are wall-clock. */
export function minutesUntil(date: string, time: string, nowDate: string, nowTime: string): number {
  const day = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(nowDate + 'T00:00:00Z')) / 864e5);
  const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  return day * 1440 + toMin(time) - toMin(nowTime);
}

/** Legacy fmtDur: "меньше минуты", "45 мин", "2 ч 10 мин", "3 д 4 ч". */
export function formatDuration(min: number): string {
  if (min < 1) return tx('меньше минуты');
  if (min < 60) return tx('{{v0}} мин', { v0: min });
  const h = Math.floor(min / 60);
  const r = min % 60;
  if (h < 24) return r ? tx('{{v0}} ч {{v1}} мин', { v0: h, v1: r }) : tx('{{v0}} ч', { v0: h });
  const d = Math.floor(h / 24);
  const hh = h % 24;
  return hh ? tx('{{v0}} д {{v1}} ч', { v0: d, v1: hh }) : tx('{{v0}} д', { v0: d });
}
