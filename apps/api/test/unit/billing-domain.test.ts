import { describe, expect, it } from 'vitest';
import { Subscription, addMonths, type PlanProps } from '../../src/contexts/billing/domain/subscription.js';

const now = new Date('2026-12-08T10:00:00Z');
const day = 864e5;
const plan = (months: number, active = true): PlanProps => ({
  key: 'p' + months,
  title: 't',
  months,
  priceMinor: 100,
  currency: 'BYN',
  active,
  sort: 0,
});

describe('Subscription', () => {
  it('starts a trial and derives its state', () => {
    const s = Subscription.startTrial('u', 7, now);
    expect(s.state(now)).toBe('trial');
    expect(s.daysLeft(now)).toBe(7);
    expect(s.isActive(new Date(now.getTime() + 8 * day))).toBe(false);
    expect(s.state(new Date(now.getTime() + 8 * day))).toBe('expired');
    expect(s.daysLeft(new Date(now.getTime() + 30 * day))).toBe(0);
  });

  it('extends from the current expiry while active, from now when expired', () => {
    const s = Subscription.startTrial('u', 7, now);
    s.extend(plan(1), 'admin', now);
    expect(s.kind).toBe('paid');
    expect(s.expiresAt.toISOString().slice(0, 10)).toBe('2027-01-15');
    const later = new Date('2027-03-01T00:00:00Z');
    s.extend(plan(12), 'admin', later, 'renew');
    expect(s.expiresAt.toISOString().slice(0, 10)).toBe('2028-03-01');
    expect(s.note).toBe('renew');
    expect(() => s.extend(plan(1, false), 'admin', later)).toThrow('Тариф отключён');
  });

  it('marks paid subscriptions close to expiry as expiring', () => {
    const s = Subscription.startTrial('u', 0, now);
    s.assign({ kind: 'paid', plan: plan(1), expiresAt: new Date(now.getTime() + 3 * day), note: '', by: 'a', now });
    expect(s.state(now)).toBe('expiring');
    s.assign({ kind: 'paid', plan: plan(1), expiresAt: new Date(now.getTime() + 30 * day), note: '', by: 'a', now });
    expect(s.state(now)).toBe('active');
    expect(() => s.assign({ kind: 'paid', plan: null, expiresAt: now, note: '', by: 'a', now })).toThrow();
    s.assign({ kind: 'trial', plan: null, expiresAt: new Date(now.getTime() + day), note: '', by: 'a', now });
    expect(s.planKey).toBeNull();
    expect(Subscription.restore(s.snapshot()).snapshot()).toEqual(s.snapshot());
  });

  it('adds months clamping the day', () => {
    expect(addMonths(new Date('2026-01-31T12:00:00Z'), 1).toISOString().slice(0, 10)).toBe('2026-02-28');
    expect(addMonths(new Date('2028-01-31T12:00:00Z'), 1).toISOString().slice(0, 10)).toBe('2028-02-29');
    expect(addMonths(new Date('2026-11-15T00:00:00Z'), 3).toISOString().slice(0, 10)).toBe('2027-02-15');
  });
});
