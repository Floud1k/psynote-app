import { describe, expect, it } from 'vitest';
import type { ClientSummary, ScaleResult } from '@psynote/contracts';
import { monthGrid } from './calendar/grid';
import { filterClients } from './clients/ClientsPage';
import { previewScore, series, trend } from './clients/questionnaire';
import { budgetProgress } from './home/HomePage';
import { changeVsPrevious } from './money/MoneyPage';
import { buildBooking, slotIsTaken, type BookingForm } from './sessions/booking';
import { normalizeSlots } from './settings/SettingsPage';
import { hoursLabel } from './time/TimePage';
import { formatDuration, minutesUntil } from './today/countdown';
import { linePath } from '@/shared/charts/LineChart';
import { sessionStatus } from '@/widgets/practice/session-status';

describe('calendar grid', () => {
  it('starts weeks on Monday and pads the month', () => {
    const g = monthGrid('2026-12'); // 1 Dec 2026 is a Tuesday
    expect(g[0]).toEqual([
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(g.flat().filter(Boolean)).toHaveLength(31);
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(g.at(-1)![3]).toBe('2026-12-31');
  });
  it('handles a month starting on Monday', () => {
    expect(monthGrid('2027-02')[0]![0]).toBe('2027-02-01');
    expect(monthGrid('2027-02')).toHaveLength(4);
  });
});

describe('questionnaires', () => {
  it('previews the score, level and PHQ-9 risk', () => {
    expect(previewScore('gad7', [1, 1, null, 0, 0, 0, 0])).toMatchObject({
      score: 2,
      complete: false,
      level: '',
    });
    expect(previewScore('gad7', [3, 3, 3, 3, 3, 0, 0])).toMatchObject({
      score: 15,
      complete: true,
      level: 'выраженная тревога',
      risk: false,
    });
    expect(previewScore('phq9', [0, 0, 0, 0, 0, 0, 0, 0, 1]).risk).toBe(true);
  });
  it('orders series and computes the trend direction', () => {
    const r = (id: string, type: ScaleResult['type'], date: string, score: number): ScaleResult => ({
      id,
      clientId: 'c',
      type,
      date,
      score,
      level: '',
      item9: null,
    });
    const list = [
      r('2', 'gad7', '2026-12-08', 8),
      r('1', 'gad7', '2026-12-01', 12),
      r('3', 'wb', '2026-12-01', 4),
    ];
    const gad = series(list, 'gad7');
    expect(gad.map((x) => x.id)).toEqual(['1', '2']);
    expect(trend(gad)).toEqual({ delta: -4, better: true });
    expect(trend([r('a', 'wb', '2026-12-01', 4), r('b', 'wb', '2026-12-02', 7)])).toEqual({
      delta: 3,
      better: true,
    });
    expect(trend(gad.slice(0, 1))).toBeNull();
  });
});

describe('booking form', () => {
  const base: BookingForm = {
    clientId: 'c1',
    newClientName: '',
    date: '2026-12-09',
    time: '10:00',
    durationMin: 50,
    price: '80,5',
    paymentMethod: 'cash',
    serviceName: ' ',
    mode: 'online',
    repeatWeekly: true,
  };
  it('builds the request', () => {
    const r = buildBooking(base);
    expect(r).toEqual({
      ok: true,
      body: {
        clientId: 'c1',
        date: '2026-12-09',
        time: '10:00',
        durationMin: 50,
        priceMinor: 8050,
        paymentMethod: 'cash',
        serviceName: null,
        mode: 'online',
        repeatWeekly: true,
      },
    });
    const n = buildBooking({ ...base, clientId: null, newClientName: ' Анна ' });
    expect(n.ok && n.body).toMatchObject({ newClientName: 'Анна' });
    expect(n.ok && 'clientId' in n.body).toBe(false);
  });
  it('explains what is missing', () => {
    expect(buildBooking({ ...base, clientId: null })).toMatchObject({ ok: false, field: 'clientId' });
    expect(buildBooking({ ...base, time: '' })).toMatchObject({ ok: false, field: 'time' });
    expect(buildBooking({ ...base, price: 'abc' })).toMatchObject({ ok: false, field: 'price' });
  });
  it('checks slot availability', () => {
    const av = {
      date: 'd',
      dayOff: null,
      slots: [
        { time: '10:00', taken: true },
        { time: '11:30', taken: false },
      ],
    };
    expect(slotIsTaken(av, '10:00')).toBe(true);
    expect(slotIsTaken(av, '11:30')).toBe(false);
    expect(slotIsTaken(av, '13:15')).toBe(false);
    expect(slotIsTaken(undefined, '10:00')).toBe(false);
  });
});

describe('small helpers', () => {
  it('counts down to the next session', () => {
    expect(minutesUntil('2026-12-08', '14:00', '2026-12-08', '12:30')).toBe(90);
    expect(minutesUntil('2026-12-09', '10:00', '2026-12-08', '23:00')).toBe(660);
    expect(formatDuration(0)).toBe('меньше минуты');
    expect(formatDuration(45)).toBe('45 мин');
    expect(formatDuration(130)).toBe('2 ч 10 мин');
    expect(formatDuration(60 * 27)).toBe('1 д 3 ч');
    expect(hoursLabel(150)).toBe('2 ч 30 мин');
    expect(hoursLabel(40)).toBe('40 мин');
  });
  it('compares months and budgets', () => {
    expect(changeVsPrevious(12000, 10000)).toBe('+20%');
    expect(changeVsPrevious(9000, 10000)).toBe('−10%');
    expect(changeVsPrevious(100, 0)).toBeNull();
    expect(budgetProgress(15000, 10000)).toEqual({ pct: 100, over: true });
    expect(budgetProgress(2500, 10000)).toEqual({ pct: 25, over: false });
    expect(budgetProgress(1, null)).toBeNull();
  });
  it('normalizes slots', () => {
    expect(normalizeSlots(['18:00', '09:00', '09:00', '25:00', 'x'])).toEqual(['09:00', '18:00']);
  });
  it('maps session status like the legacy chips', () => {
    expect(sessionStatus({ status: 'scheduled', timing: 'done', paid: false, packageId: null })).toEqual({
      label: 'Ждём оплаты',
      tone: 'warning',
    });
    expect(sessionStatus({ status: 'scheduled', timing: 'done', paid: true, packageId: 'p' }).label).toBe(
      'По абонементу',
    );
    expect(sessionStatus({ status: 'no_show', timing: 'done', paid: false, packageId: null }).label).toBe(
      'Не пришёл',
    );
    expect(sessionStatus({ status: 'scheduled', timing: 'now', paid: false, packageId: null }).label).toBe(
      'Идёт сейчас',
    );
    expect(sessionStatus({ status: 'cancelled', timing: 'later', paid: false, packageId: null }).label).toBe(
      'Отменена',
    );
  });
  it('filters clients by chip', () => {
    const c = (id: string, debt: number, archived = false) =>
      ({ id, debtMinor: debt, archived }) as ClientSummary;
    const list = [c('a', 0), c('b', 500), c('z', 0, true)];
    expect(filterClients(list, 'debt').map((x) => x.id)).toEqual(['b']);
    expect(filterClients(list, 'archived').map((x) => x.id)).toEqual(['z']);
    expect(filterClients(list, 'all')).toHaveLength(3);
  });
  it('lays out line chart points', () => {
    expect(linePath([], 10, 100, 50)).toEqual([]);
    expect(linePath([5], 10, 100, 50)).toEqual([{ x: 50, y: 25 }]);
    const pts = linePath([0, 10], 10, 100, 50, 0);
    expect(pts).toEqual([
      { x: 0, y: 50 },
      { x: 100, y: 0 },
    ]);
  });
});
