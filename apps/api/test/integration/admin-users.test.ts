import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loginAdmin, registerUser, startApp, uniqueEmail, type TestApp } from '../support/app.js';

let t: TestApp;
let admin: Awaited<ReturnType<typeof loginAdmin>>;
beforeAll(async () => {
  t = await startApp();
  admin = await loginAdmin(t);
});
afterAll(async () => {
  await t.close();
});

describe('admin: users', () => {
  it('lists, filters and paginates users', async () => {
    const a = await registerUser(t, 'Фильтр Один');
    await registerUser(t, 'Фильтр Два');
    const all = await t.http.get('/api/admin/users?pageSize=1').set(admin.auth).expect(200);
    expect(all.body.items).toHaveLength(1);
    expect(all.body.total).toBeGreaterThanOrEqual(3);
    const q = await t.http.get(`/api/admin/users?q=${encodeURIComponent(a.email)}`).set(admin.auth).expect(200);
    expect(q.body.items.map((u: { id: string }) => u.id)).toEqual([a.id]);
    const trial = await t.http.get('/api/admin/users?subscription=trial&role=user').set(admin.auth).expect(200);
    expect(trial.body.items.every((u: { subscription: { state: string } }) => u.subscription.state === 'trial')).toBe(true);
    const sorted = await t.http.get('/api/admin/users?sort=email').set(admin.auth).expect(200);
    const emails = sorted.body.items.map((u: { email: string }) => u.email);
    expect([...emails].sort()).toEqual(emails);
  });

  it('creates a user, updates and resets the password', async () => {
    const email = uniqueEmail('created');
    const created = await t.http
      .post('/api/admin/users')
      .set(admin.auth)
      .send({ email, name: 'Создан Админом', password: 'initial-pass-1' })
      .expect(201);
    expect(created.body).toMatchObject({ email, role: 'user', status: 'active' });
    expect(created.body.subscription.kind).toBe('trial');
    const id = created.body.id;

    const upd = await t.http.patch(`/api/admin/users/${id}`).set(admin.auth).send({ name: 'Переименован' }).expect(200);
    expect(upd.body.name).toBe('Переименован');

    await t.http.post(`/api/admin/users/${id}/reset-password`).set(admin.auth).send({ password: 'reset-pass-22' }).expect(200);
    await t.http.post('/api/auth/login').send({ email, password: 'initial-pass-1' }).expect(401);
    await t.http.post('/api/auth/login').send({ email, password: 'reset-pass-22' }).expect(200);
    await t.http.post('/api/admin/users').set(admin.auth).send({ email, name: 'Дубль', password: 'initial-pass-1' }).expect(409);
  });

  it('blocks and unblocks a user, killing their sessions', async () => {
    const u = await registerUser(t);
    await t.http.post(`/api/admin/users/${u.id}/block`).set(admin.auth).expect(200);
    await t.http.get('/api/auth/me').set(u.auth).expect(401);
    const login = await t.http.post('/api/auth/login').send({ email: u.email, password: u.password }).expect(403);
    expect(login.body.error.code).toBe('ACCOUNT_BLOCKED');
    await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).expect(401);
    await t.http.post(`/api/admin/users/${u.id}/unblock`).set(admin.auth).expect(200);
    await t.http.post('/api/auth/login').send({ email: u.email, password: u.password }).expect(200);
  });

  it('protects the administrator from locking themselves out', async () => {
    await t.http.post(`/api/admin/users/${admin.id}/block`).set(admin.auth).expect(422);
    await t.http.patch(`/api/admin/users/${admin.id}`).set(admin.auth).send({ role: 'user' }).expect(422);
    await t.http.delete(`/api/admin/users/${admin.id}`).set(admin.auth).send({ confirmEmail: 'x' }).expect(422);
  });

  it('returns 404 for unknown or malformed ids', async () => {
    await t.http.get('/api/admin/users/0190a5b8-7c1e-7000-8000-000000000000').set(admin.auth).expect(404);
    await t.http.get('/api/admin/users/not-a-uuid').set(admin.auth).expect(404);
  });

  it('deletes a user only with the right confirmation', async () => {
    const u = await registerUser(t);
    await t.http.delete(`/api/admin/users/${u.id}`).set(admin.auth).send({ confirmEmail: 'wrong@x.y' }).expect(422);
    await t.http.delete(`/api/admin/users/${u.id}`).set(admin.auth).send({ confirmEmail: u.email }).expect(200);
    await t.http.get(`/api/admin/users/${u.id}`).set(admin.auth).expect(404);
    await t.http.get('/api/auth/me').set(u.auth).expect(401);
  });

  it('shows usage stats as counts', async () => {
    const u = await registerUser(t);
    const res = await t.http.get(`/api/admin/users/${u.id}/stats`).set(admin.auth).expect(200);
    expect(res.body).toMatchObject({ clients: 0, sessions: 0, diaryEntries: 0 });
  });
});

describe('admin: subscriptions and plans', () => {
  it('extends and sets subscriptions with history', async () => {
    const u = await registerUser(t);
    const ext = await t.http
      .post(`/api/admin/users/${u.id}/subscription/extend`)
      .set(admin.auth)
      .send({ planKey: 'month', note: 'оплата наличными' })
      .expect(200);
    expect(ext.body).toMatchObject({ kind: 'paid', planKey: 'month', state: 'active' });
    // 7-day trial + 1 month from its end
    expect(ext.body.expiresAt.slice(0, 10)).toBe('2027-01-15');
    // Inactive plans (the 6- and 12-month ones are off by default) cannot be sold.
    await t.http.post(`/api/admin/users/${u.id}/subscription/extend`).set(admin.auth).send({ planKey: 'half' }).expect(422);

    const set = await t.http
      .put(`/api/admin/users/${u.id}/subscription`)
      .set(admin.auth)
      .send({ kind: 'paid', planKey: 'month', expiresAt: '2026-12-10' })
      .expect(200);
    expect(set.body.state).toBe('expiring');

    const hist = await t.http.get(`/api/admin/users/${u.id}/subscription/history`).set(admin.auth).expect(200);
    expect(hist.body).toHaveLength(3);
    expect(hist.body[0].changedBy).toBe('admin@psynote.test');

    await t.http
      .put(`/api/admin/users/${u.id}/subscription`)
      .set(admin.auth)
      .send({ kind: 'paid', planKey: null, expiresAt: '2027-01-01' })
      .expect(422);
    await t.http.post(`/api/admin/users/${u.id}/subscription/extend`).set(admin.auth).send({ planKey: 'nope' }).expect(404);
  });

  it('manages plans', async () => {
    await t.http
      .post('/api/admin/plans')
      .set(admin.auth)
      .send({ key: 'quarter', title: '3 месяца', months: 3, priceMinor: 2700 })
      .expect(201);
    await t.http
      .post('/api/admin/plans')
      .set(admin.auth)
      .send({ key: 'quarter', title: '3 месяца', months: 3, priceMinor: 2700 })
      .expect(409);
    await t.http
      .patch('/api/admin/plans/quarter')
      .set(admin.auth)
      .send({ key: 'quarter', title: 'Квартал', months: 3, priceMinor: 2500, active: false })
      .expect(200);
    const list = await t.http.get('/api/admin/plans').set(admin.auth).expect(200);
    expect(list.body.find((p: { key: string }) => p.key === 'quarter')).toMatchObject({ title: 'Квартал', active: false });
    const u = await registerUser(t);
    const visible = await t.http.get('/api/me/plans').set(u.auth).expect(200);
    expect(visible.body.some((p: { key: string }) => p.key === 'quarter')).toBe(false);
    await t.http.post(`/api/admin/users/${u.id}/subscription/extend`).set(admin.auth).send({ planKey: 'quarter' }).expect(422);
  });
});

describe('admin: impersonation and audit', () => {
  it('impersonates a user with a short-lived token', async () => {
    const u = await registerUser(t);
    const res = await t.http.post(`/api/admin/users/${u.id}/impersonate`).set(admin.auth).expect(200);
    const imp = { Authorization: `Bearer ${res.body.accessToken}` };
    const me = await t.http.get('/api/auth/me').set(imp).expect(200);
    expect(me.body).toMatchObject({ id: u.id, impersonatedBy: admin.id });
    // Admin routes are closed while impersonating.
    await t.http.get('/api/admin/users').set(imp).expect(403);
    await t.http.post(`/api/admin/users/${admin.id}/impersonate`).set(admin.auth).expect(422);
  });

  it('records admin actions in the audit log', async () => {
    const res = await t.http.get('/api/admin/audit?action=admin.user&pageSize=100').set(admin.auth).expect(200);
    const actions = new Set(res.body.items.map((e: { action: string }) => e.action));
    for (const a of ['admin.user.create', 'admin.user.block', 'admin.user.unblock', 'admin.user.delete', 'admin.user.impersonate'])
      expect(actions).toContain(a);
    const entry = res.body.items.find((e: { action: string }) => e.action === 'admin.user.block');
    expect(entry.actorEmail).toBe('admin@psynote.test');
    const byTarget = await t.http.get(`/api/admin/audit?targetType=user&targetId=${entry.targetId}`).set(admin.auth).expect(200);
    expect(byTarget.body.total).toBeGreaterThan(0);
    // The day the entry was written (UTC, as the filter reads it), not a fixed date: audit rows are
    // stamped by the database, so a hard-coded day stops matching once the calendar moves on.
    const day = new Date(entry.at).toISOString().slice(0, 10);
    const dated = await t.http.get(`/api/admin/audit?from=${day}&to=${day}`).set(admin.auth).expect(200);
    expect(dated.body.total).toBeGreaterThan(0);
  });
});

describe('admin: platform stats', () => {
  it('returns platform-wide counters', async () => {
    const res = await t.http.get('/api/admin/stats/overview').set(admin.auth).expect(200);
    expect(res.body.users.total).toBeGreaterThan(1);
    expect(res.body.users.admins).toBe(1);
    expect(res.body.registrations).toHaveLength(30);
    expect(res.body.registrations.at(-1).date).toBe('2026-12-08');
    expect(res.body.registrations.at(-1).count).toBeGreaterThan(0);
    expect(res.body.data.techniques).toBe(149);
  });
});
