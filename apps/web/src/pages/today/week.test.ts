import { describe, expect, it } from 'vitest';
import type { SessionView } from '@psynote/contracts';
import {
  dayOffset,
  dayStats,
  firstWeek,
  freeSlotsOf,
  HORIZON,
  lastWeek,
  PAST,
  weekLabel,
  weekOf,
  weekRange,
} from './week';

const s = (p: Partial<SessionView>): SessionView =>
  ({
    time: '10:00',
    durationMin: 50,
    status: 'scheduled',
    paid: false,
    packageId: null,
    priceMinor: 8000,
    ...p,
  }) as SessionView;

describe('home week strip', () => {
  it('reads the selected day from the URL, clamped to past…horizon', () => {
    expect(dayOffset(null, '2026-12-08')).toBe(0);
    expect(dayOffset('2026-12-10', '2026-12-08')).toBe(2);
    expect(dayOffset('2026-12-01', '2026-12-08')).toBe(-7);
    expect(dayOffset('2026-10-01', '2026-12-08')).toBe(0);
    expect(dayOffset('2027-03-01', '2026-12-08')).toBe(0);
    expect(dayOffset('junk', '2026-12-08')).toBe(0);
  });

  it('cuts weeks as 7-day blocks from today, past weeks negative', () => {
    expect(weekOf(0)).toBe(0);
    expect(weekOf(6)).toBe(0);
    expect(weekOf(7)).toBe(1);
    expect(weekOf(-1)).toBe(-1);
    expect(weekOf(-7)).toBe(-1);
    expect(weekOf(-8)).toBe(-2);
    expect(firstWeek()).toBe(-PAST / 7);
    expect(weekRange('2026-12-08', -1)).toEqual({ from: '2026-12-01', to: '2026-12-07' });
    expect(lastWeek()).toBe(Math.floor(HORIZON / 7));
    expect(weekRange('2026-12-08', 1)).toEqual({ from: '2026-12-15', to: '2026-12-21' });
    expect(weekRange('2026-12-29', 0)).toEqual({ from: '2026-12-29', to: '2027-01-04' });
  });

  it('labels a week as a date range', () => {
    expect(weekLabel('2026-12-08', '2026-12-14', 'ru')).toMatch(/^8\s?[–-]\s?14 декабря$/);
    expect(weekLabel('2026-12-29', '2027-01-04', 'ru')).toMatch(/29 декабря.*4 января/);
  });

  it('offers working slots no scheduled session overlaps', () => {
    const slots = ['14:00', '10:00', '11:30', '12:00'];
    const day = [s({ time: '10:30', durationMin: 60 }), s({ time: '14:00', status: 'cancelled' })];
    expect(freeSlotsOf(slots, 50, day)).toEqual(['11:30', '12:00', '14:00']);
  });

  it('sums the day: sessions, hours, received', () => {
    const day = [
      s({ durationMin: 60, paid: true }),
      s({ durationMin: 30, paid: true, packageId: 'p1' }),
      s({ status: 'no_show', paid: true }),
    ];
    expect(dayStats(day)).toEqual({ count: 2, hours: 1.5, receivedMinor: 8000 });
  });
});
