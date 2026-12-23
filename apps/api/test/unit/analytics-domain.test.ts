import { describe, expect, it } from 'vitest';
import type Stripe from 'stripe';
import { channelOf, clampEventTime, featureKey, median, previousRange, resolveRange, unitEconomics } from '../../src/contexts/analytics/domain/analytics.js';
import { paidInvoice } from '../../src/contexts/billing/infrastructure/stripe-payment.gateway.js';

const NOW = new Date('2026-12-08T09:00:00Z');

describe('analytics domain', () => {
  it('keeps plausible client times and replaces the rest with ours', () => {
    expect(clampEventTime('2026-12-08T08:59:00Z', NOW).toISOString()).toBe('2026-12-08T08:59:00.000Z');
    expect(clampEventTime('2026-12-10T09:00:00Z', NOW)).toBe(NOW);
    expect(clampEventTime('garbage', NOW)).toBe(NOW);
  });

  it('resolves whole-day ranges: default 30 days, never in the future, swapped ends, capped length', () => {
    expect(resolveRange({}, NOW)).toMatchObject({ from: '2026-11-09', to: '2026-12-08', days: 30 });
    expect(resolveRange({ from: '2026-12-01', to: '2027-01-01' }, NOW)).toMatchObject({ from: '2026-12-01', to: '2026-12-08', days: 8 });
    expect(resolveRange({ from: '2026-12-05', to: '2026-12-01' }, NOW)).toMatchObject({ from: '2026-12-01', to: '2026-12-05' });
    expect(resolveRange({ from: '2020-01-01' }, NOW).days).toBe(401);
    const r = resolveRange({ from: '2026-12-01', to: '2026-12-07' }, NOW);
    expect(r.end.toISOString()).toBe('2026-12-08T00:00:00.000Z');
    expect(previousRange(r)).toMatchObject({ from: '2026-11-24', to: '2026-11-30', days: 7 });
  });

  it('attributes a visit to its UTM source, else the referring site, else direct', () => {
    expect(channelOf(' Google ', 'facebook.com')).toBe('google');
    expect(channelOf(null, 'www.Facebook.com')).toBe('facebook.com');
    expect(channelOf('', null)).toBe('(direct)');
  });

  it('computes ARPPU, churn and LTV', () => {
    expect(unitEconomics({ mrr: 9000, payingUsers: 9, churned: 1, totalRevenue: 50000, payers: 10 })).toEqual({
      arppu: 1000,
      monthlyChurn: 0.1,
      ltv: { actual: 5000, predicted: 10000, totalRevenue: 50000, payers: 10 },
    });
    expect(unitEconomics({ mrr: 0, payingUsers: 0, churned: 0, totalRevenue: 0, payers: 0 }).ltv).toMatchObject({ actual: 0, predicted: null });
  });

  it('names features by method and route pattern; reads and plumbing are not features', () => {
    expect(featureKey('POST', '/api/clients/:id/notes')).toBe('post /clients/:id/notes');
    expect(featureKey('DELETE', '/api/sessions/:id/')).toBe('delete /sessions/:id');
    expect(featureKey('GET', '/api/clients')).toBeNull();
    for (const p of ['/api/auth/login', '/api/analytics/events', '/api/admin/users', '/api/billing/stripe/webhook'])
      expect(featureKey('POST', p)).toBeNull();
    expect(featureKey('POST', '/api/billing/checkout')).toBe('post /billing/checkout');
  });

  it('median', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
});

describe('Stripe invoice → payment', () => {
  const inv = (lines: { amount: number; type: string }[], extra: Partial<Stripe.Invoice> = {}) =>
    ({
      id: 'in_1',
      amount_paid: 1200,
      currency: 'eur',
      customer: 'cus_1',
      created: 1_796_000_000,
      status_transitions: { paid_at: 1_796_000_100 },
      total_taxes: [{ amount: 200 }],
      parent: { subscription_details: { metadata: { userId: 'u1', planKey: 'month' } } },
      lines: { data: lines.map((l) => ({ amount: l.amount, parent: { type: l.type } })) },
      ...extra,
    }) as unknown as Stripe.Invoice;

  it('net of tax, with the user and plan from the subscription metadata', () => {
    expect(paidInvoice(inv([{ amount: 1000, type: 'subscription_item_details' }]))).toEqual({
      invoiceId: 'in_1',
      userId: 'u1',
      customerId: 'cus_1',
      planKey: 'month',
      kind: 'subscription',
      amountMinor: 1000,
      taxMinor: 200,
      currency: 'EUR',
      paidAt: new Date(1_796_000_100_000),
    });
  });

  it('the first invoice of the cheap first month charges only the one-time fee', () => {
    const p = paidInvoice(
      inv([
        { amount: 0, type: 'subscription_item_details' },
        { amount: 100, type: 'invoice_item_details' },
      ], { amount_paid: 120, total_taxes: [{ amount: 20 }] } as Partial<Stripe.Invoice>),
    );
    expect(p).toMatchObject({ kind: 'trial', amountMinor: 100, taxMinor: 20 });
  });

  it('skips free invoices', () => {
    expect(paidInvoice(inv([], { amount_paid: 0 }))).toBeNull();
  });
});
