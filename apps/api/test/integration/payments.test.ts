import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  PAYMENT_GATEWAY_OVERRIDE,
  type CatalogPlan,
  type CheckoutInput,
  type CompletedCheckout,
  type PaidInvoice,
  type PaymentEvent,
  type PaymentGateway,
  type ProviderSubscription,
} from '../../src/contexts/billing/domain/payments.js';
import { DomainError } from '../../src/shared-kernel/domain/domain-error.js';
import { loginAdmin, registerUser, startApp, type TestApp } from '../support/app.js';

const DAY = 864e5;

/** In-memory stand-in for Stripe: checkout sessions and subscriptions the test drives by hand. */
class FakeGateway implements PaymentGateway {
  checkouts: CheckoutInput[] = [];
  sessions = new Map<string, CompletedCheckout>();
  subs = new Map<string, ProviderSubscription>();
  cancelledNow: string[] = [];
  /** Balance credits (referral rewards). */
  credits: { customerId: string; amount: number; currency: string }[] = [];
  /** Catalog: one product per plan, a new price version whenever the amount or period changes. */
  prices = new Map<string, { id: string; amount: number; months: number | null }>();
  private seq = 0;

  private price(lookup: string, amount: number, months: number | null): string {
    const cur = this.prices.get(lookup);
    if (cur && cur.amount === amount && cur.months === months) return cur.id;
    const id = `price_${lookup}_${++this.seq}`;
    this.prices.set(lookup, { id, amount, months });
    return id;
  }
  async syncPlan(plan: CatalogPlan) {
    const productId = `psynote_plan_${plan.key}`;
    return { productId, priceId: this.price(productId, plan.priceMinor, plan.months) };
  }
  async syncIntro(input: { priceMinor: number; currency: string }) {
    return { priceId: this.price('psynote_trial', input.priceMinor, null) };
  }
  async creditCustomer(customerId: string, amount: number, currency: string) {
    this.credits.push({ customerId, amount, currency });
  }

  async createCheckout(input: CheckoutInput) {
    this.checkouts.push(input);
    const n = this.checkouts.length;
    return input.embedded
      ? { url: null, clientSecret: `cs_test_${n}_secret_x` }
      : { url: `https://checkout.test/${n}`, clientSecret: null };
  }

  /** The customer pays: a subscription appears (trialing through the cheap first month, when offered). */
  complete(input: CheckoutInput, now: Date): string {
    const id = `sub_${++this.seq}`;
    const sessionId = `cs_${this.seq}`;
    const trialEnd = input.intro?.endsAt ?? null;
    expect(input.plan.priceId).toMatch(/^price_psynote_plan_/);
    this.subs.set(id, {
      id,
      customerId: input.customerId ?? `cus_${input.userId}`,
      userId: input.userId,
      planKey: input.plan.key,
      status: trialEnd ? 'trialing' : 'active',
      cancelAtPeriodEnd: false,
      currentPeriodStart: now,
      currentPeriodEnd: trialEnd ?? new Date(now.getTime() + 31 * DAY),
      trialEnd,
      endedAt: null,
    });
    this.sessions.set(sessionId, { userId: input.userId, customerId: this.subs.get(id)!.customerId, subscriptionId: id });
    return sessionId;
  }

  update(id: string, patch: Partial<ProviderSubscription>) {
    this.subs.set(id, { ...this.subs.get(id)!, ...patch });
  }

  async getCheckout(sessionId: string) {
    const s = this.sessions.get(sessionId);
    if (!s) throw new Error('no session');
    return s;
  }
  async getSubscription(id: string) {
    return this.subs.get(id)!;
  }
  async setCancelAtPeriodEnd(id: string, cancel: boolean) {
    this.update(id, { cancelAtPeriodEnd: cancel });
    return this.subs.get(id)!;
  }
  async cancelNow(id: string) {
    this.cancelledNow.push(id);
  }
  async createPortal(customerId: string) {
    return { url: `https://portal.test/${customerId}` };
  }
  /** Paid invoices the provider would list, and payment → invoice links for refunds. */
  invoices: PaidInvoice[] = [];
  paymentInvoice = new Map<string, string>();
  async *paidInvoices() {
    yield* this.invoices;
  }
  async invoiceOfPayment(ref: string) {
    return this.paymentInvoice.get(ref) ?? null;
  }
  parseEvent(rawBody: Buffer, signature: string): PaymentEvent {
    if (signature !== 'valid') throw new DomainError('VALIDATION_FAILED', 'bad signature');
    return JSON.parse(rawBody.toString('utf8')) as PaymentEvent;
  }
}

let t: TestApp;
let gateway: FakeGateway;

beforeAll(async () => {
  gateway = new FakeGateway();
  t = await startApp({ TRIAL_DAYS: '14', INTRO_PRICE_MINOR: '100', STRIPE_PUBLISHABLE_KEY: 'pk_test_psynote' }, '2026-12-08T09:00:00Z', [
    { provide: PAYMENT_GATEWAY_OVERRIDE, useValue: gateway },
  ]);
});
afterAll(async () => {
  await t.close();
});
beforeEach(() => {
  gateway.checkouts = [];
});

const webhook = (body: PaymentEvent, signature = 'valid') =>
  t.http
    .post('/api/billing/stripe/webhook')
    .set('Stripe-Signature', signature)
    .set('Content-Type', 'application/json')
    .send(JSON.stringify(body));

describe('catalog sync', () => {
  it('syncs every plan and the first-month fee at start and stores the Stripe ids', async () => {
    const admin = await loginAdmin(t);
    const plans = await t.http.get('/api/admin/plans').set(admin.auth).expect(200);
    const month = plans.body.find((p: { key: string }) => p.key === 'month');
    expect(month).toMatchObject({ stripeProductId: 'psynote_plan_month', stripePriceId: gateway.prices.get('psynote_plan_month')!.id });
    expect(plans.body.every((p: { stripePriceId: string | null }) => p.stripePriceId)).toBe(true);
    expect(gateway.prices.get('psynote_trial')).toMatchObject({ amount: 100 });
  });

  it('a price change in the admin panel gets a new Stripe price; other edits keep it', async () => {
    const admin = await loginAdmin(t);
    const before = gateway.prices.get('psynote_plan_year')!.id;
    const plan = { key: 'year', title: '1 год', months: 12, priceMinor: 15300, currency: 'EUR', active: true, sort: 3 };
    await t.http.patch('/api/admin/plans/year').set(admin.auth).send({ ...plan, title: 'Год' }).expect(200);
    expect(gateway.prices.get('psynote_plan_year')!.id).toBe(before);
    await t.http.patch('/api/admin/plans/year').set(admin.auth).send({ ...plan, priceMinor: 15000 }).expect(200);
    const after = (await t.http.get('/api/admin/plans').set(admin.auth)).body.find((p: { key: string }) => p.key === 'year');
    expect(after.stripePriceId).not.toBe(before);
    expect(after.stripePriceId).toBe(gateway.prices.get('psynote_plan_year')!.id);
    await t.http.post('/api/admin/plans/stripe-sync').set(admin.auth).expect(200);
    expect(gateway.prices.get('psynote_plan_year')!.id).toBe(after.stripePriceId);
    // Back to the seeded plan: the year is on sale, and later tests read the public prices.
    await t.http.patch('/api/admin/plans/year').set(admin.auth).send(plan).expect(200);
  });
});

describe('pricing', () => {
  it('is public and lists the free trial, the first-month price and the active plans (net prices)', async () => {
    const res = await t.http.get('/api/billing/pricing').expect(200);
    expect(res.body).toEqual({
      paymentsEnabled: true,
      trialDays: 14,
      intro: { months: 1, priceMinor: 100, currency: 'EUR' },
      plans: [
        { key: 'month', title: '1 месяц', months: 1, priceMinor: 1500, currency: 'EUR' },
        { key: 'year', title: '1 год', months: 12, priceMinor: 15300, currency: 'EUR' },
      ],
      taxExclusive: true,
      publishableKey: 'pk_test_psynote',
    });
  });
});

describe('checkout', () => {
  it('sign-up gives a free trial with no card; the cheap first month is still ahead', async () => {
    const u = await registerUser(t);
    const me = await t.http.get('/api/auth/me').set(u.auth).expect(200);
    expect(me.body.subscription).toMatchObject({ kind: 'trial', state: 'trial', expiresAt: '2026-12-22T09:00:00.000Z', daysLeft: 14 });
    await t.http.post('/api/clients').set(u.auth).send({ name: 'Сразу' }).expect(201);
    const billing = await t.http.get('/api/billing/me').set(u.auth).expect(200);
    expect(billing.body).toMatchObject({ introEligible: true, hasCustomer: false, subscription: null });
  });

  it('pay-first sign-up (/start) returns from Stripe to the onboarding, not to the settings', async () => {
    const u = await registerUser(t);
    await t.http.post('/api/billing/checkout').set(u.auth).send({ planKey: 'month', returnTo: 'welcome' }).expect(200);
    const input = gateway.checkouts.at(-1)!;
    expect(input.returnUrl).toBe('http://localhost:5173/welcome?checkout={CHECKOUT_SESSION_ID}');
    expect(input.cancelUrl).toBe('http://localhost:5173/welcome');
    // Only the fixed destinations are accepted: never an arbitrary URL.
    await t.http
      .post('/api/billing/checkout')
      .set(u.auth)
      .send({ planKey: 'month', returnTo: 'https://evil.example' })
      .expect(400);
  });

  it('the payment form is embedded in the app when the client can show it', async () => {
    const u = await registerUser(t);
    const res = await t.http
      .post('/api/billing/checkout')
      .set(u.auth)
      .send({ planKey: 'month', returnTo: 'welcome', embedded: true })
      .expect(200);
    expect(res.body).toEqual({ url: null, clientSecret: expect.stringMatching(/^cs_test_\d+_secret_/) });
    expect(gateway.checkouts.at(-1)).toMatchObject({
      embedded: true,
      returnUrl: 'http://localhost:5173/welcome?checkout={CHECKOUT_SESSION_ID}',
      intro: { priceId: expect.stringMatching(/^price_psynote_trial_/) },
    });
  });

  it('buys the first month for the intro price after the free trial, then the plan renews; cancel and resume; webhooks keep access in sync', async () => {
    const u = await registerUser(t);
    const res = await t.http.post('/api/billing/checkout').set(u.auth).send({ planKey: 'month', locale: 'pl' }).expect(200);
    expect(res.body.url).toMatch(/^https:\/\/checkout\.test\//);
    const input = gateway.checkouts.at(-1)!;
    const monthPrice = gateway.prices.get('psynote_plan_month')!.id;
    const introPrice = gateway.prices.get('psynote_trial')!.id;
    expect(input).toMatchObject({
      userId: u.id,
      email: u.email,
      customerId: null,
      plan: { key: 'month', priceId: monthPrice },
      // The first month starts when the free trial ends: buying early loses no free days.
      intro: { priceId: introPrice, endsAt: new Date('2027-01-22T09:00:00Z') },
      locale: 'pl',
      cancelUrl: 'http://localhost:5173/settings/subscription',
    });
    expect(input.returnUrl).toBe('http://localhost:5173/settings/subscription?checkout={CHECKOUT_SESSION_ID}');
    expect(input.embedded).toBe(false); // an older client that redirects

    // Back from Stripe: the result is applied without waiting for the webhook.
    const session = gateway.complete(input, t.clock.now());
    const confirmed = await t.http.post('/api/billing/checkout/confirm').set(u.auth).send({ sessionId: session }).expect(200);
    expect(confirmed.body).toMatchObject({
      introEligible: false,
      hasCustomer: true,
      subscription: { status: 'trialing', planKey: 'month', cancelAtPeriodEnd: false, periodEnd: '2027-01-22T09:00:00.000Z' },
    });
    const me = await t.http.get('/api/auth/me').set(u.auth).expect(200);
    expect(me.body.subscription).toMatchObject({ kind: 'paid', state: 'active', planKey: 'month', expiresAt: '2027-01-22T09:00:00.000Z' });
    await t.http.post('/api/clients').set(u.auth).send({ name: 'Можно' }).expect(201);

    // A second subscription cannot be started while one is running.
    await t.http.post('/api/billing/checkout').set(u.auth).send({ planKey: 'month' }).expect(409);

    // Cancel at period end, then change of mind.
    const cancelled = await t.http.post('/api/billing/cancel').set(u.auth).expect(200);
    expect(cancelled.body.subscription.cancelAtPeriodEnd).toBe(true);
    const resumed = await t.http.post('/api/billing/resume').set(u.auth).expect(200);
    expect(resumed.body.subscription.cancelAtPeriodEnd).toBe(false);

    // The first month ends and the plan's full price is paid (webhook).
    const subId = [...gateway.subs.values()].find((s) => s.userId === u.id)!.id;
    gateway.update(subId, {
      status: 'active',
      trialEnd: null,
      currentPeriodStart: new Date('2027-01-22T09:00:00Z'),
      currentPeriodEnd: new Date('2027-02-22T09:00:00Z'),
    });
    await webhook({ type: 'invoice.paid', subscriptionId: subId }).expect(200);
    await webhook({ type: 'invoice.paid', subscriptionId: subId }).expect(200); // repeated delivery
    const paid = await t.http.get('/api/auth/me').set(u.auth).expect(200);
    expect(paid.body.subscription).toMatchObject({ kind: 'paid', planKey: 'month', expiresAt: '2027-02-22T09:00:00.000Z' });
    const history = await t.http.get(`/api/admin/users/${u.id}/subscription/history`).set((await loginAdmin(t)).auth).expect(200);
    expect(history.body).toHaveLength(3); // free trial + first month + full month; the duplicate webhook wrote nothing

    // A renewal fails: a short grace while Stripe retries the card.
    t.clock.set(new Date('2027-02-22T10:00:00Z'));
    gateway.update(subId, {
      status: 'past_due',
      currentPeriodStart: new Date('2027-02-22T09:00:00Z'),
      currentPeriodEnd: new Date('2027-03-22T09:00:00Z'),
    });
    await webhook({ type: 'invoice.payment_failed', subscriptionId: subId }).expect(200);
    const pastDue = await t.http.get('/api/auth/me').set(u.auth).expect(200);
    expect(pastDue.body.subscription.expiresAt).toBe('2027-02-25T09:00:00.000Z');

    // Stripe gives up and cancels: read-only, and the next purchase has no cheap first month.
    gateway.update(subId, { status: 'canceled', endedAt: new Date('2027-02-27T09:00:00Z') });
    t.clock.set(new Date('2027-02-27T10:00:00Z'));
    await webhook({ type: 'customer.subscription.deleted', subscriptionId: subId }).expect(200);
    const ended = await t.http.get('/api/auth/me').set(u.auth).expect(200);
    expect(ended.body.subscription.state).toBe('expired');
    await t.http.post('/api/clients').set(u.auth).send({ name: 'Нельзя' }).expect(402);
    await t.http.post('/api/billing/checkout').set(u.auth).send({ planKey: 'month' }).expect(200);
    expect(gateway.checkouts.at(-1)).toMatchObject({ intro: null, customerId: expect.stringMatching(/^cus_/) });
    t.clock.set(new Date('2026-12-08T09:00:00Z'));
  });

  it('rejects foreign checkout sessions, unknown plans and actions without a subscription', async () => {
    const a = await registerUser(t);
    const b = await registerUser(t);
    await t.http.post('/api/billing/checkout').set(a.auth).send({ planKey: 'month' }).expect(200);
    const session = gateway.complete(gateway.checkouts.at(-1)!, t.clock.now());
    await t.http.post('/api/billing/checkout/confirm').set(b.auth).send({ sessionId: session }).expect(404);
    await t.http.post('/api/billing/checkout').set(b.auth).send({ planKey: 'half' }).expect(404); // inactive plan
    await t.http.post('/api/billing/cancel').set(b.auth).expect(404);
    await t.http.post('/api/billing/portal').set(b.auth).send({}).expect(404);
    await t.http.post('/api/billing/checkout/confirm').set(a.auth).send({ sessionId: session }).expect(200);
    const portal = await t.http.post('/api/billing/portal').set(a.auth).send({ locale: 'ru' }).expect(200);
    expect(portal.body.url).toMatch(/^https:\/\/portal\.test\/cus_/);
  });

  it('an admin viewing an account cannot buy or cancel for the user', async () => {
    const u = await registerUser(t);
    const admin = await loginAdmin(t);
    const res = await t.http.post(`/api/admin/users/${u.id}/impersonate`).set(admin.auth).expect(200);
    const imp = { Authorization: `Bearer ${res.body.accessToken}` };
    await t.http.post('/api/billing/checkout').set(imp).send({ planKey: 'month' }).expect(403);
  });
});

describe('webhook', () => {
  it('rejects a bad signature and ignores events it does not handle', async () => {
    await webhook({ type: 'invoice.paid', subscriptionId: 'sub_x' }, 'forged').expect(400);
    await t.http.post('/api/billing/stripe/webhook').send({}).expect(400);
    await webhook({ type: 'customer.created', subscriptionId: null }).expect(200);
  });

  it('ignores subscriptions of deleted accounts and cancels them on deletion', async () => {
    const u = await registerUser(t);
    await t.http.post('/api/billing/checkout').set(u.auth).send({ planKey: 'month' }).expect(200);
    const session = gateway.complete(gateway.checkouts.at(-1)!, t.clock.now());
    await t.http.post('/api/billing/checkout/confirm').set(u.auth).send({ sessionId: session }).expect(200);
    const subId = gateway.sessions.get(session)!.subscriptionId!;

    const admin = await loginAdmin(t);
    await t.http.delete(`/api/admin/users/${u.id}`).set(admin.auth).send({ confirmEmail: u.email }).expect(200);
    expect(gateway.cancelledNow).toContain(subId);
    await webhook({ type: 'customer.subscription.deleted', subscriptionId: subId }).expect(200);
  });
});

describe('referral program', () => {
  /** Buys the cheap first month and then the first full month (as Stripe would after it). */
  async function subscribe(u: { id: string; auth: Record<string, string> }, firstMonthPaid: boolean): Promise<string> {
    await t.http.post('/api/billing/checkout').set(u.auth).send({ planKey: 'month' }).expect(200);
    const session = gateway.complete(gateway.checkouts.at(-1)!, t.clock.now());
    await t.http.post('/api/billing/checkout/confirm').set(u.auth).send({ sessionId: session }).expect(200);
    const subId = [...gateway.subs.values()].find((s) => s.userId === u.id)!.id;
    if (firstMonthPaid) {
      gateway.update(subId, {
        status: 'active',
        trialEnd: null,
        currentPeriodStart: new Date('2026-12-15T09:00:00Z'),
        currentPeriodEnd: new Date('2027-01-15T09:00:00Z'),
      });
      await webhook({ type: 'invoice.paid', subscriptionId: subId }).expect(200);
    }
    return subId;
  }

  it('gives both a free month only when the invited colleague pays, and only once', async () => {
    const a = await registerUser(t, 'Пригласившая');
    await subscribe(a, true);
    const mine = await t.http.get('/api/billing/referral').set(a.auth).expect(200);
    expect(mine.body).toMatchObject({ invited: 0, rewarded: 0, rewardMonths: 1, invitedBy: false });
    expect(mine.body.link).toBe(`http://localhost:5173/register?ref=${mine.body.code}`);
    // The code is stable.
    expect((await t.http.get('/api/billing/referral').set(a.auth)).body.code).toBe(mine.body.code);

    const b = await registerUser(t, 'Приглашённая');
    await t.http.post('/api/billing/referral/claim').set(b.auth).send({ code: 'NOSUCH99' }).expect(404);
    await t.http.post('/api/billing/referral/claim').set(a.auth).send({ code: mine.body.code }).expect(422);
    const claimed = await t.http
      .post('/api/billing/referral/claim')
      .set(b.auth)
      .send({ code: mine.body.code.toLowerCase() })
      .expect(200);
    expect(claimed.body.invitedBy).toBe(true);
    await t.http.post('/api/billing/referral/claim').set(b.auth).send({ code: mine.body.code }).expect(409);
    expect((await t.http.get('/api/billing/referral').set(a.auth)).body).toMatchObject({ invited: 1, rewarded: 0 });

    // Signing up and the cheap first month give nothing yet.
    gateway.credits = [];
    const subB = await subscribe(b, false);
    expect(gateway.credits).toEqual([]);

    // The first full payment: a month's worth of credit for both, once.
    gateway.update(subB, {
      status: 'active',
      trialEnd: null,
      currentPeriodStart: new Date('2026-12-15T09:00:00Z'),
      currentPeriodEnd: new Date('2027-01-15T09:00:00Z'),
    });
    await webhook({ type: 'invoice.paid', subscriptionId: subB }).expect(200);
    await webhook({ type: 'invoice.paid', subscriptionId: subB }).expect(200); // repeated delivery
    const customerOf = (id: string) => [...gateway.subs.values()].find((s) => s.userId === id)!.customerId;
    expect(gateway.credits).toHaveLength(2);
    expect(gateway.credits).toEqual(
      expect.arrayContaining([
        { customerId: customerOf(b.id), amount: 1500, currency: 'EUR' },
        { customerId: customerOf(a.id), amount: 1500, currency: 'EUR' },
      ]),
    );
    expect((await t.http.get('/api/billing/referral').set(a.auth)).body).toMatchObject({ invited: 1, rewarded: 1 });
  });
});
