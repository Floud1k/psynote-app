import Stripe from 'stripe';
import { describe, expect, it } from 'vitest';
import { accessFromProvider, type ProviderSubscription } from '../../src/contexts/billing/domain/payments.js';
import { Subscription } from '../../src/contexts/billing/domain/subscription.js';
import { StripePaymentGateway } from '../../src/contexts/billing/infrastructure/stripe-payment.gateway.js';

const now = new Date('2026-12-08T09:00:00Z');
const sub = (patch: Partial<ProviderSubscription>): ProviderSubscription => ({
  id: 'sub_1',
  customerId: 'cus_1',
  userId: 'u1',
  planKey: 'month',
  status: 'active',
  cancelAtPeriodEnd: false,
  currentPeriodStart: new Date('2026-12-01T00:00:00Z'),
  currentPeriodEnd: new Date('2027-01-01T00:00:00Z'),
  trialEnd: null,
  endedAt: null,
  ...patch,
});

describe('access from the provider subscription', () => {
  it('maps every status', () => {
    expect(accessFromProvider(sub({ status: 'trialing', trialEnd: new Date('2026-12-15T00:00:00Z') }), now)).toEqual({
      kind: 'trial',
      expiresAt: new Date('2026-12-15T00:00:00Z'),
    });
    expect(accessFromProvider(sub({}), now)).toEqual({ kind: 'paid', expiresAt: new Date('2027-01-01T00:00:00Z') });
    expect(accessFromProvider(sub({ status: 'past_due' }), now)?.expiresAt).toEqual(new Date('2026-12-04T00:00:00Z'));
    expect(accessFromProvider(sub({ status: 'canceled', endedAt: new Date('2026-12-05T00:00:00Z') }), now)?.expiresAt).toEqual(
      new Date('2026-12-05T00:00:00Z'),
    );
    // Ended "in the future" (clock skew) still means no access from now on.
    expect(accessFromProvider(sub({ status: 'unpaid', endedAt: new Date('2027-01-01T00:00:00Z') }), now)?.expiresAt).toEqual(now);
    expect(accessFromProvider(sub({ status: 'incomplete' }), now)).toBeNull();
  });

  it('syncing the same state twice is a no-op (no duplicate history)', () => {
    const s = Subscription.startTrial('u1', 0, now);
    const input = { kind: 'paid' as const, planKey: 'month', expiresAt: new Date('2027-01-01T00:00:00Z'), now };
    expect(s.syncFromProvider(input)).toBe(true);
    expect(s.syncFromProvider(input)).toBe(false);
    expect(s.snapshot()).toMatchObject({ kind: 'paid', planKey: 'month', note: 'Stripe', updatedBy: null });
  });
});

describe('Stripe webhook verification', () => {
  const secret = 'whsec_test_secret';
  const gateway = new StripePaymentGateway('sk_test_dummy', secret, true);
  const stripe = new Stripe('sk_test_dummy');
  const sign = (payload: string) => stripe.webhooks.generateTestHeaderString({ payload, secret });

  it('accepts a signed event and finds the subscription in subscription, checkout and invoice events', () => {
    const subEvent = JSON.stringify({ id: 'evt_1', type: 'customer.subscription.updated', data: { object: { object: 'subscription', id: 'sub_9' } } });
    expect(gateway.parseEvent(Buffer.from(subEvent), sign(subEvent))).toEqual({ type: 'customer.subscription.updated', subscriptionId: 'sub_9' });

    const checkout = JSON.stringify({ id: 'evt_2', type: 'checkout.session.completed', data: { object: { object: 'checkout.session', subscription: 'sub_8' } } });
    expect(gateway.parseEvent(Buffer.from(checkout), sign(checkout)).subscriptionId).toBe('sub_8');

    const invoice = JSON.stringify({
      id: 'evt_3',
      type: 'invoice.paid',
      data: { object: { object: 'invoice', parent: { subscription_details: { subscription: 'sub_7' } } } },
    });
    expect(gateway.parseEvent(Buffer.from(invoice), sign(invoice)).subscriptionId).toBe('sub_7');
  });

  it('rejects a forged or tampered payload', () => {
    const body = JSON.stringify({ id: 'evt_1', type: 'invoice.paid', data: { object: { object: 'invoice' } } });
    expect(() => gateway.parseEvent(Buffer.from(body), 't=1,v1=deadbeef')).toThrow(/подпись/);
    expect(() => gateway.parseEvent(Buffer.from(body.replace('paid', 'void')), sign(body))).toThrow(/подпись/);
  });
});
