import { describe, expect, it } from 'vitest';
import { Client } from '../../src/contexts/practice/domain/client.js';
import { ScaleResult } from '../../src/contexts/practice/domain/scales.js';
import { RecurringSeries } from '../../src/contexts/practice/domain/series.js';
import { Session } from '../../src/contexts/practice/domain/session.js';
import { overlaps, slotStates } from '../../src/contexts/practice/domain/services/availability.js';
import { allocatePackages, packageRemaining } from '../../src/contexts/practice/domain/services/package-allocator.js';
import { materializeSeries } from '../../src/contexts/practice/domain/services/series-materializer.js';
import { WorkSchedule } from '../../src/contexts/practice/domain/work-schedule.js';
import { asOwnerId } from '../../src/shared-kernel/domain/ids.js';

const owner = asOwnerId('0190a5b8-7c1e-7000-8000-000000000001');
const now = new Date('2026-12-08T09:00:00Z');

const session = (date: string, time = '10:00', durationMin: number | null = null) =>
  Session.book({ ownerId: owner, clientId: 'c', slot: { date, time, durationMin }, priceMinor: 8000, paymentMethod: 'cash' });

describe('Client', () => {
  it('validates and edits', () => {
    expect(() => Client.create({ ownerId: owner, name: ' ', now })).toThrow('Укажите имя');
    const c = Client.create({ ownerId: owner, name: ' Анна ', now });
    expect(c.name).toBe('Анна');
    c.update({ contact: ' tg ', mode: 'offline', request: ' сон ' });
    expect(c.snapshot()).toMatchObject({ contact: 'tg', mode: 'offline', request: 'сон' });
    expect(() => c.update({ name: '' })).toThrow();
    expect(() => c.update({ priorHistory: { count: -1, receivedMinor: 0, debtMinor: 0, last: [] } })).toThrow();
    c.update({ priorHistory: { count: 3, receivedMinor: 100, debtMinor: 0, last: ['a'] } });
    expect(c.snapshot().priorHistory.count).toBe(3);
    c.rememberMode('online');
    expect(c.mode).toBe('online');
  });

  it('archives once, emits an event and blocks booking', () => {
    const c = Client.create({ ownerId: owner, name: 'А', now });
    c.archiveOn({ date: '2026-12-08', reason: 'other', summary: ' x ' }, now);
    expect(c.archived).toBe(true);
    expect(c.pullEvents().map((e) => e.type)).toEqual(['practice.client_archived']);
    expect(() => c.archiveOn({ date: '2026-12-08', reason: 'other', summary: '' }, now)).toThrow('уже в архиве');
    expect(() => c.assertBookable()).toThrow('в архиве');
    c.unarchive();
    expect(() => c.assertBookable()).not.toThrow();
  });

  it('manages goals and packages', () => {
    const c = Client.create({ ownerId: owner, name: 'А', now });
    const g = c.addGoal(' цель ');
    expect(c.hasGoal(g.id)).toBe(true);
    c.updateGoal(g.id, 'новая');
    expect(c.goals[0]!.text).toBe('новая');
    expect(() => c.updateGoal('x', 'y')).toThrow();
    expect(() => c.addGoal(' ')).toThrow();
    c.removeGoal(g.id);
    expect(() => c.removeGoal(g.id)).toThrow();
    const p = c.addPackage({ sessionsCount: 4, priceMinor: 100, purchasedOn: '2026-12-01' });
    expect(() => c.addPackage({ sessionsCount: 0, priceMinor: 1, purchasedOn: '2026-12-01' })).toThrow();
    c.removePackage(p.id);
    expect(() => c.removePackage(p.id)).toThrow();
  });
});

describe('Session', () => {
  it('derives timing from the local now', () => {
    const s = session('2026-12-08', '10:00');
    expect(s.timing('2026-12-07', 0, 50)).toBe('later');
    expect(s.timing('2026-12-08', 599, 50)).toBe('later');
    expect(s.timing('2026-12-08', 620, 50)).toBe('now');
    expect(s.timing('2026-12-08', 650, 50)).toBe('done');
    expect(s.timing('2026-12-09', 0, 50)).toBe('done');
  });

  it('handles payment, packages and statuses', () => {
    const s = session('2026-12-08');
    s.chargeToPackage('p1');
    expect(s.snapshot()).toMatchObject({ paid: true, packageId: 'p1' });
    s.setPaid(false);
    expect(s.snapshot()).toMatchObject({ paid: false, packageId: null, noPackage: true });
    expect(() => s.chargeToPackage('p1')).toThrow('исключена');
    s.setNoPackage(false);
    s.chargeToPackage('p2');
    s.markNoShow();
    expect(s.snapshot()).toMatchObject({ status: 'no_show', packageId: null, paid: false });
    s.restoreScheduled();
    s.setPaid(true, 'card', 9000);
    expect(() => s.cancel()).toThrow('Оплаченную');
    s.setPaid(false);
    s.cancel();
    expect(s.status).toBe('cancelled');
    expect(() => s.updateTerms({ priceMinor: -1 })).toThrow();
  });

  it('stores notes, techniques, goal marks and load', () => {
    const s = session('2026-12-08');
    s.setNote({ did: ' ', obs: '', hw: '', plan: '' });
    expect(s.note).toBeNull();
    s.setNote({ did: 'x', obs: '', hw: 'дз', plan: '' });
    expect(s.hasHomeworkOrPlan()).toBe(true);
    s.setTechniques([
      { slug: 'a', title: 'A', rating: 2 },
      { slug: 'a', title: 'A again', rating: 0 },
    ]);
    expect(s.snapshot().techniques).toHaveLength(1);
    expect(() => s.setGoalMarks({ g: 1 }, () => false)).toThrow();
    s.setGoalMarks({ g: 1 }, () => true);
    s.dropGoalMark('g');
    expect(s.snapshot().goalMarks).toEqual({});
    expect(() => s.setLoad(6)).toThrow();
    s.setLoad(3);
    s.setLoad(null);
    s.attachToSeries('sr');
    expect(s.seriesId).toBe('sr');
    s.detachFromSeries();
    expect(s.seriesId).toBeNull();
  });
});

describe('package allocation (legacy parity)', () => {
  const pk = (id: string, n: number, date: string) => ({ id, sessionsCount: n, priceMinor: 0, purchasedOn: date });
  it('charges oldest packages first, only for sessions on/after purchase', () => {
    const res = allocatePackages(
      [pk('new', 2, '2026-12-05'), pk('old', 1, '2026-12-01')],
      new Map(),
      [
        { id: 's3', date: '2026-12-06', time: '10:00' },
        { id: 's0', date: '2026-11-30', time: '10:00' },
        { id: 's1', date: '2026-12-02', time: '10:00' },
        { id: 's2', date: '2026-12-02', time: '09:00' },
      ],
    );
    expect(Object.fromEntries(res)).toEqual({ s2: 'old', s3: 'new' });
  });
  it('respects already used sessions', () => {
    expect(allocatePackages([pk('p', 1, '2026-12-01')], new Map([['p', 1]]), [{ id: 's', date: '2026-12-02', time: '1' }]).size).toBe(0);
    expect(packageRemaining(pk('p', 3, 'x'), 5)).toBe(0);
  });
});

describe('recurring series', () => {
  const schedule = WorkSchedule.defaults(owner);
  schedule.addVacation('2026-12-21', '2026-12-27');
  const start = () =>
    RecurringSeries.start({
      ownerId: owner,
      clientId: 'c',
      anchorDate: '2026-12-07',
      startTime: '10:00',
      durationMin: null,
      priceMinor: 8000,
      paymentMethod: 'cash',
      serviceId: null,
      serviceName: null,
      mode: null,
    });

  it('materializes weekly occurrences idempotently, cancelling vacation weeks', () => {
    const s = start();
    const created = materializeSeries(s, schedule, '2027-01-04', owner);
    expect(created.map((x) => `${x.date}:${x.status}`)).toEqual([
      '2026-12-14:scheduled',
      '2026-12-21:cancelled',
      '2026-12-28:scheduled',
      '2027-01-04:scheduled',
    ]);
    expect(materializeSeries(s, schedule, '2027-01-04', owner)).toEqual([]);
    expect(s.materializedUntil).toBe('2027-01-04');
    expect(materializeSeries(s, schedule, '2027-01-11', owner).map((x) => x.date)).toEqual(['2027-01-11']);
  });

  it('stops producing after stop()', () => {
    const s = start();
    s.stop('2026-12-20');
    expect(s.active).toBe(false);
    expect(s.pendingDates('2027-02-01')).toEqual([]);
    expect(() =>
      RecurringSeries.start({ ...start().snapshot(), priceMinor: -1 }),
    ).toThrow();
  });
});

describe('work schedule and availability', () => {
  it('reports days off', () => {
    const w = WorkSchedule.defaults(owner);
    w.update({ workDays: [1, 2, 3, 4, 5, 5], defaultDurationMin: 60, slots: ['18:00', '09:00', '09:00'] });
    expect(w.snapshot()).toMatchObject({ workDays: [1, 2, 3, 4, 5], slots: ['09:00', '18:00'] });
    expect(w.dayOff('2026-12-13')).toBe('Выходной день');
    const v = w.addVacation('2026-12-14', '2026-12-20');
    expect(w.dayOff('2026-12-15')).toBe('Отпуск до 20 декабря');
    expect(w.dayOff('2026-12-21')).toBeNull();
    w.removeVacation(v.id);
    expect(() => w.removeVacation(v.id)).toThrow();
    expect(() => w.addVacation('2026-12-20', '2026-12-10')).toThrow();
    expect(() => w.update({ workDays: [9], defaultDurationMin: 50, slots: [] })).toThrow();
    expect(() => w.update({ workDays: [], defaultDurationMin: 5, slots: [] })).toThrow();
  });

  it('computes overlapping slots and past times', () => {
    const busy = [{ id: 'a', time: '10:00', durationMin: 50 }];
    expect(overlaps('10:30', 50, busy)).toBe(true);
    expect(overlaps('10:50', 50, busy)).toBe(false);
    expect(overlaps('09:10', 50, busy)).toBe(false);
    expect(overlaps('09:11', 50, busy)).toBe(true);
    const states = slotStates({
      date: '2026-12-08',
      slots: ['09:00', '10:00', '14:00'],
      durationMin: 50,
      busy,
      today: '2026-12-08',
      nowMinutes: 9 * 60 + 30,
    });
    expect(states.map((s) => s.taken)).toEqual([true, true, false]);
    const excl = slotStates({ date: '2026-12-09', slots: ['10:00'], durationMin: 50, busy, today: '2026-12-08', nowMinutes: 0, excludeId: 'a' });
    expect(excl[0]!.taken).toBe(false);
    expect(slotStates({ date: '2026-12-01', slots: ['10:00'], durationMin: 50, busy: [], today: '2026-12-08', nowMinutes: 0 })[0]!.taken).toBe(true);
  });
});

describe('scales', () => {
  it('scores questionnaires and flags PHQ-9 item 9', () => {
    const r = ScaleResult.questionnaire({ ownerId: owner, clientId: 'c', type: 'phq9', date: '2026-12-08', answers: [3, 3, 3, 3, 3, 3, 0, 0, 2] });
    expect(r.props.score).toBe(20);
    expect(r.level).toBe('тяжёлая депрессия');
    expect(r.riskFlag).toBe(true);
    const g = ScaleResult.questionnaire({ ownerId: owner, clientId: 'c', type: 'gad7', date: '2026-12-08', answers: [0, 0, 1, 1, 1, 1, 1] });
    expect(g.level).toBe('лёгкая тревога');
    expect(g.riskFlag).toBe(false);
    expect(() => ScaleResult.questionnaire({ ownerId: owner, clientId: 'c', type: 'gad7', date: 'x', answers: [1] })).toThrow();
    expect(() => ScaleResult.questionnaire({ ownerId: owner, clientId: 'c', type: 'gad7', date: 'x', answers: [4, 0, 0, 0, 0, 0, 0] })).toThrow();
    expect(() => ScaleResult.wellbeing({ ownerId: owner, clientId: 'c', date: 'x', score: 11 })).toThrow();
    expect(ScaleResult.wellbeing({ ownerId: owner, clientId: 'c', date: 'x', score: 7 }).level).toBe('');
  });
});
