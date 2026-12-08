import { describe, expect, it } from 'vitest';
import {
  addDays,
  dayMonth,
  diffDays,
  localToday,
  monthTitle,
  relativeDay,
  shiftMonth,
  shortDay,
  weekday,
} from './dates';

describe('dates', () => {
  it('does calendar arithmetic on strings', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDays('2027-01-01', '2026-12-25')).toBe(7);
    expect(weekday('2026-12-08')).toBe(2);
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
  it('labels days in Russian', () => {
    const today = '2026-12-08';
    expect(relativeDay('2026-12-08', today)).toBe('Сегодня');
    expect(relativeDay('2026-12-09', today)).toBe('Завтра');
    expect(relativeDay('2026-12-07', today)).toBe('Вчера');
    expect(relativeDay('2026-12-11', today)).toBe('Пятница, 11 декабря');
    expect(dayMonth('2027-01-02', today)).toBe('2 января 2027');
    expect(shortDay('2026-12-08')).toBe('Вт, 8 декабря');
    expect(monthTitle('2026-03')).toBe('Март 2026');
    expect(localToday(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
