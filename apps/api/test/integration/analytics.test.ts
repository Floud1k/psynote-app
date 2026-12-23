import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PAYMENT_GATEWAY_OVERRIDE, type PaidInvoice, type PaymentEvent, type PaymentGateway } from '../../src/contexts/billing/domain/payments.js';
import { DomainError } from '../../src/shared-kernel/domain/domain-error.js';
import { loginAdmin, registerUser, startApp, type TestApp } from '../support/app.js';

const NOW = '2026-12-08T09:00:00Z';

/** Just enough of a provider for the payments ledger: webhooks and the invoice list. */
const invoices: PaidInvoice[] = [];
const paymentInvoice = new Map<string, string>();
const gateway = {
  async syncPlan(p: { key: string }) {
    return { productId: `prod_${p.key}`, priceId: `price_${p.key}` };
  },
  async syncIntro() {
    return { priceId: 'price_intro' };
  },
  async getSubscription(id: string) {
    return { id, customerId: 'cus_x', userId: null, planKey: null, status: 'active', cancelAtPeriodEnd: false, currentPeriodStart: new Date(), currentPeriodEnd: new Date(), trialEnd: null, endedAt: null };
  },
  parseEvent(raw: Buffer, signature: string): PaymentEvent {
    if (signature !== 'valid') throw new DomainError('VALIDATION_FAILED', 'bad signature');
    const e = JSON.parse(raw.toString('utf8')) as PaymentEvent & { invoice?: PaidInvoice & { paidAt: string } };
    return { ...e, invoice: e.invoice ? { ...e.invoice, paidAt: new Date(e.invoice.paidAt) } : null };
  },
  async *paidInvoices() {
    yield* invoices;
  },
  async invoiceOfPayment(ref: string) {
    return paymentInvoice.get(ref) ?? null;
  },
} as unknown as PaymentGateway;

let t: TestApp;
let admin: Awaited<ReturnType<typeof loginAdmin>>;

beforeAll(async () => {
  t = await startApp({}, NOW, [{ provide: PAYMENT_GATEWAY_OVERRIDE, useValue: gateway }]);
  admin = await loginAdmin(t);
});
afterAll(async () => {
  await t.close();
});

const at = (min = 0) => new Date(Date.parse(NOW) + min * 60_000).toISOString();
const batch = (anonId: string, sessionId: string, events: unknown[], activeMs = 0) => ({
  anonId,
  sessionId,
  activeMs,
  device: 'desktop',
  displayMode: 'browser',
  lang: 'ru',
  appVersion: 'test',
  events,
});
const webhook = (body: unknown) =>
  t.http.post('/api/billing/stripe/webhook').set('Stripe-Signature', 'valid').set('Content-Type', 'application/json').send(JSON.stringify(body));

describe('analytics: ingestion', () => {
  it('accepts anonymous visits and joins them to the account created from the same device', async () => {
    const anonId = randomUUID();
    const visit = randomUUID();
    await t.http
      .post('/api/analytics/events')
      .send(
        batch(anonId, visit, [
          { name: 'visit.start', at: at(), screen: '/pricing', props: { source: 'Google', campaign: 'Winter' } },
          { name: 'screen.view', at: at(), screen: '/pricing' },
          { name: 'screen.view', at: at(1), screen: '/register', props: { prev: '/pricing', msOnPrev: 60000 } },
          { name: 'form.invalid', at: at(2), screen: '/register', props: { form: 'register', fields: ['password'] } },
        ], 90_000),
      )
      .expect(204);

    const u = await registerUser(t);
    await t.http
      .post('/api/analytics/acquisition')
      .set(u.auth)
      .send({ anonId, source: 'Google', medium: 'cpc', campaign: 'Winter', referrerHost: 'www.google.com', landingPath: '/pricing' })
      .expect(204);
    // Only the first report counts.
    await t.http.post('/api/analytics/acquisition').set(u.auth).send({ anonId, source: 'other' }).expect(204);

    const card = await t.http.get(`/api/admin/analytics/users/${u.id}`).set(admin.auth).expect(200);
    expect(card.body.acquisition).toMatchObject({ source: 'google', medium: 'cpc', campaign: 'winter', referrerHost: 'google.com' });
    expect(card.body.last30).toMatchObject({ sessions: 1, activeMs: 90_000 });

    const channels = await t.http.get('/api/admin/analytics/channels?by=campaign').set(admin.auth).expect(200);
    expect(channels.body.rows).toContainEqual(expect.objectContaining({ source: 'google', campaign: 'winter', visitors: 1, registrations: 1 }));
  });

  it('records signed-in usage: screens, time, features and friction', async () => {
    const u = await registerUser(t);
    const anonId = randomUUID();
    const visit = randomUUID();
    const send = (events: unknown[], activeMs: number) =>
      t.http.post('/api/analytics/events').set(u.auth).send(batch(anonId, visit, events, activeMs)).expect(204);
    await send(
      [
        { name: 'screen.view', at: at(), screen: '/today' },
        { name: 'ui.click', at: at(), screen: '/today', props: { target: 'menu.clients' } },
        { name: 'screen.view', at: at(1), screen: '/clients/:id/*?tab=notes', props: { prev: '/today', msOnPrev: 30000 } },
        { name: 'feature.used', at: at(2), screen: '/clients/:id/*?tab=notes', props: { feature: 'client.create' } },
      ],
      60_000,
    );
    await send(
      [
        { name: 'ui.rage_click', at: at(3), screen: '/clients/:id/*?tab=notes', props: { target: 'client.save' } },
        { name: 'ui.error', at: at(3), screen: '/clients/:id/*?tab=notes', props: { code: 'VALIDATION_FAILED' } },
      ],
      30_000,
    );

    const overview = await t.http.get('/api/admin/analytics/overview').set(admin.auth).expect(200);
    expect(overview.body.range).toEqual({ from: '2026-11-09', to: '2026-12-08' });
    expect(overview.body.totals.activeUsers).toBeGreaterThanOrEqual(2);
    expect(overview.body.daily).toHaveLength(30);
    expect(overview.body.daily.at(-1).dau).toBeGreaterThanOrEqual(2);

    const features = await t.http.get('/api/admin/analytics/features').set(admin.auth).expect(200);
    expect(features.body.features).toContainEqual(expect.objectContaining({ feature: 'client.create', users: 1, events: 1 }));
    expect(features.body.screens).toContainEqual(expect.objectContaining({ screen: '/today', views: 1, medianMs: 30000 }));
    expect(features.body.screens).toContainEqual(expect.objectContaining({ screen: '/clients/:id/*?tab=notes', exits: 1 }));
    expect(features.body.clicks).toContainEqual(expect.objectContaining({ target: 'menu.clients', count: 1 }));

    const friction = await t.http.get('/api/admin/analytics/friction').set(admin.auth).expect(200);
    expect(friction.body.totals).toMatchObject({ rageClicks: 1, errors: 1, invalidForms: 1 });
    expect(friction.body.invalidForms[0]).toMatchObject({ screen: '/register', target: 'register', fields: [{ field: 'password', count: 1 }] });

    const card = await t.http.get(`/api/admin/analytics/users/${u.id}`).set(admin.auth).expect(200);
    expect(card.body).toMatchObject({ last30: { activeDays: 1, activeMs: 90_000, sessions: 1 }, topFeatures: [{ feature: 'client.create', count: 1 }] });

    const funnel = await t.http.get('/api/admin/analytics/funnel').set(admin.auth).expect(200);
    expect(funnel.body.steps[0]).toMatchObject({ step: 'registered' });
    expect(funnel.body.steps[0].users).toBeGreaterThanOrEqual(2);
    expect(funnel.body.cohorts).toHaveLength(12);
    expect(funnel.body.cohorts.at(-1).retained[0]).toBeGreaterThanOrEqual(2);
  });

  it('rejects unknown events, free text and oversized batches; ignores admins and impersonation', async () => {
    const ok = batch(randomUUID(), randomUUID(), []);
    await t.http.post('/api/analytics/events').send({ ...ok, events: [{ name: 'evil', at: at() }] }).expect(400);
    await t.http.post('/api/analytics/events').send({ ...ok, events: [{ name: 'ui.click', at: at(), screen: 'Иван Петров' }] }).expect(400);
    const many = Array.from({ length: 51 }, () => ({ name: 'ui.click', at: at() }));
    await t.http.post('/api/analytics/events').send({ ...ok, events: many }).expect(400);

    const u = await registerUser(t);
    const imp = await t.http.post(`/api/admin/users/${u.id}/impersonate`).set(admin.auth).expect(200);
    const impAuth = { Authorization: `Bearer ${imp.body.accessToken}` };
    await t.http
      .post('/api/analytics/events')
      .set(impAuth)
      .send({ ...ok, events: [{ name: 'feature.used', at: at(), props: { feature: 'impersonated' } }] })
      .expect(204);
    await t.http
      .post('/api/analytics/events')
      .set(admin.auth)
      .send({ ...batch(randomUUID(), randomUUID(), []), events: [{ name: 'feature.used', at: at(), props: { feature: 'by-admin' } }] })
      .expect(204);
    const features = await t.http.get('/api/admin/analytics/features').set(admin.auth).expect(200);
    const names = features.body.features.map((f: { feature: string }) => f.feature);
    expect(names).not.toContain('impersonated');
    expect(names).not.toContain('by-admin');
  });

  it('records every successful change as a feature, with the screen it was made on', async () => {
    const u = await registerUser(t);
    // With online payments on, access starts with a purchase; an admin grants it here.
    await t.http.post(`/api/admin/users/${u.id}/subscription/extend`).set(admin.auth).send({ planKey: 'month', note: '' }).expect(200);
    const anonId = randomUUID();
    const visit = randomUUID();
    await t.http
      .post('/api/clients')
      .set(u.auth)
      .set({ 'X-Analytics-Anon': anonId, 'X-Analytics-Session': visit, 'X-Analytics-Screen': '/clients' })
      .send({ name: 'Клиент' })
      .expect(201);
    await t.http.get('/api/clients').set(u.auth).expect(200); // reads are not features
    await t.http.post('/api/clients').set(u.auth).send({}).expect(400); // failures neither
    // Recorded after the response, outside the request.
    await new Promise((r) => setTimeout(r, 100));
    const card = await t.http.get(`/api/admin/analytics/users/${u.id}`).set(admin.auth).expect(200);
    expect(card.body.topFeatures).toEqual([{ feature: 'post /clients', count: 1 }]);
    const features = await t.http.get('/api/admin/analytics/features').set(admin.auth).expect(200);
    expect(features.body.features).toContainEqual(expect.objectContaining({ feature: 'post /clients' }));
  });

  it('keeps reports for admins only', async () => {
    const u = await registerUser(t);
    for (const path of ['overview', 'features', 'friction', 'funnel', 'revenue', 'channels', 'spend'])
      await t.http.get(`/api/admin/analytics/${path}`).set(u.auth).expect(403);
  });
});

describe('analytics: money', () => {
  it('stores paid invoices once, applies refunds and computes revenue and LTV', async () => {
    const u = await registerUser(t);
    const invoice = (id: string, kind: 'trial' | 'subscription', amountMinor: number) => ({
      invoiceId: id,
      userId: u.id,
      customerId: 'cus_1',
      planKey: 'month',
      kind,
      amountMinor,
      taxMinor: Math.round(amountMinor * 0.2),
      currency: 'EUR',
      paidAt: NOW,
    });
    await webhook({ type: 'invoice.paid', subscriptionId: null, invoice: invoice('in_1', 'trial', 250) }).expect(200);
    await webhook({ type: 'invoice.paid', subscriptionId: null, invoice: invoice('in_2', 'subscription', 1000) }).expect(200);
    await webhook({ type: 'invoice.paid', subscriptionId: null, invoice: invoice('in_2', 'subscription', 1000) }).expect(200); // repeated

    // Half of the second payment is refunded (the provider reports it with tax).
    paymentInvoice.set('pi_2', 'in_2');
    await webhook({ type: 'charge.refunded', subscriptionId: null, refund: { paymentRef: 'pi_2', refundedMinor: 600 } }).expect(200);

    const rev = await t.http.get('/api/admin/analytics/revenue').set(admin.auth).expect(200);
    expect(rev.body.currency).toBe('EUR');
    expect(rev.body.months).toHaveLength(12);
    expect(rev.body.months.at(-1)).toMatchObject({ month: '2026-12', revenue: 750, refunds: 500, payments: 2, payers: 1, newPayers: 1 });
    expect(rev.body.ltv).toMatchObject({ actual: 750, totalRevenue: 750, payers: 1 });

    const card = await t.http.get(`/api/admin/analytics/users/${u.id}`).set(admin.auth).expect(200);
    expect(card.body.revenue).toEqual({ total: 750, currency: 'EUR', payments: 2 });

    // Backfill from the provider is idempotent.
    invoices.push({ ...invoice('in_2', 'subscription', 1000), paidAt: new Date(NOW) }, { ...invoice('in_3', 'subscription', 1000), paidAt: new Date(NOW) });
    const res = await t.http.post('/api/admin/payments/backfill').set(admin.auth).expect(200);
    expect(res.body).toEqual({ invoices: 2 });
    const after = await t.http.get('/api/admin/analytics/revenue').set(admin.auth).expect(200);
    expect(after.body.ltv.totalRevenue).toBe(1750);
  });

  it('keeps the cheap first month out of MRR and churn and reports its conversion', async () => {
    const before = (await t.http.get('/api/admin/analytics/revenue').set(admin.auth).expect(200)).body;
    const month = (await t.http.get('/api/admin/plans').set(admin.auth).expect(200)).body.find(
      (p: { key: string }) => p.key === 'month',
    ) as { priceMinor: number; months: number };
    const day = 864e5;
    const intro = async (status: string, expiresInDays: number, full: boolean) => {
      const u = await registerUser(t);
      const expires = new Date(Date.parse(NOW) + expiresInDays * day);
      await t.db.root.execute(
        sql`update subscriptions set kind = 'paid', plan_key = 'month', expires_at = ${expires} where user_id = ${u.id}`,
      );
      await t.db.root.execute(sql`insert into billing_accounts (user_id, status, plan_key, trial_used) values (${u.id}, ${status}, 'month', true)`);
      const pay = (kind: 'trial' | 'subscription', amountMinor: number, daysAgo: number) =>
        webhook({
          type: 'invoice.paid',
          subscriptionId: null,
          invoice: { invoiceId: `in_${randomUUID()}`, userId: u.id, customerId: null, planKey: 'month', kind, amountMinor, taxMinor: 0, currency: 'EUR', paidAt: new Date(Date.parse(NOW) - daysAgo * day).toISOString() },
        }).expect(200);
      await pay('trial', 100, 40);
      if (full) await pay('subscription', month.priceMinor, 5);
    };
    await intro('trialing', 20, false); // in the first month now
    await intro('active', 25, true); // paid the full price after it
    await intro('canceled', -3, false); // left after the first month

    const after = (await t.http.get('/api/admin/analytics/revenue').set(admin.auth).expect(200)).body;
    expect(after.payingUsers - before.payingUsers).toBe(1);
    expect(after.mrr - before.mrr).toBe(Math.round(month.priceMinor / month.months));
    expect(after.monthlyChurn).toBe(before.monthlyChurn);
    expect(after.introToFull.users - before.introToFull.users).toBe(3);
    expect(after.introToFull.ongoing - before.introToFull.ongoing).toBe(1);
    expect(after.introToFull.converted - before.introToFull.converted).toBe(1);
  });

  it('manages ad spend and turns it into CAC and ROAS', async () => {
    const created = await t.http
      .post('/api/admin/analytics/spend')
      .set(admin.auth)
      .send({ month: '2026-12', source: 'Google', campaign: 'Winter', amountMinor: 5000, currency: 'eur' })
      .expect(201);
    expect(created.body).toMatchObject({ month: '2026-12', source: 'google', campaign: 'winter', currency: 'EUR' });
    await t.http
      .put(`/api/admin/analytics/spend/${created.body.id}`)
      .set(admin.auth)
      .send({ month: '2026-12', source: 'google', campaign: 'winter', amountMinor: 4000, currency: 'EUR' })
      .expect(200);
    const list = await t.http.get('/api/admin/analytics/spend').set(admin.auth).expect(200);
    expect(list.body).toHaveLength(1);

    const channels = await t.http.get('/api/admin/analytics/channels?by=campaign').set(admin.auth).expect(200);
    const google = channels.body.rows.find((r: { source: string; campaign: string }) => r.source === 'google' && r.campaign === 'winter');
    expect(google).toMatchObject({ spend: 4000, registrations: 1, payers: 0, roas: 0 });

    await t.http.delete(`/api/admin/analytics/spend/${created.body.id}`).set(admin.auth).expect(204);
    await t.http.delete(`/api/admin/analytics/spend/${created.body.id}`).set(admin.auth).expect(404);
  });
});
