import { sql } from 'drizzle-orm';
import { LEGAL_VERSION } from '@psynote/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADMIN, loginAdmin, registerUser, startApp, uniqueEmail, type TestApp } from '../support/app.js';

let t: TestApp;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.close();
});

const refreshCookieOf = (res: { headers: Record<string, unknown> }) =>
  ((res.headers['set-cookie'] as string[] | undefined) ?? []).find((c) => c.startsWith('psn_rt='));

describe('health', () => {
  it('reports the database status', async () => {
    const res = await t.http.get('/api/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
  });
});

describe('registration and login', () => {
  it('registers, starts a trial and returns the profile', async () => {
    const u = await registerUser(t);
    const me = await t.http.get('/api/auth/me').set(u.auth).expect(200);
    expect(me.body).toMatchObject({ email: u.email, role: 'user', impersonatedBy: null });
    expect(me.body.subscription).toMatchObject({ kind: 'trial', state: 'trial', daysLeft: 14 });
    expect(u.cookie).toMatch(/HttpOnly/i);
    expect(u.cookie).toMatch(/Path=\/api\/auth/);
  });

  it('rejects a duplicate email case-insensitively', async () => {
    const u = await registerUser(t);
    const res = await t.http
      .post('/api/auth/register')
      .send({ email: u.email.toUpperCase(), password: 'another-pass-1', name: 'X', acceptLegal: true })
      .expect(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('validates the payload', async () => {
    const res = await t.http.post('/api/auth/register').send({ email: 'bad', password: '1', name: '' }).expect(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  it('logs in and rejects wrong passwords', async () => {
    const u = await registerUser(t);
    await t.http.post('/api/auth/login').send({ email: u.email, password: u.password }).expect(200);
    const bad = await t.http.post('/api/auth/login').send({ email: u.email, password: 'wrong-pass-1' }).expect(401);
    expect(bad.body.error.code).toBe('INVALID_CREDENTIALS');
    await t.http.post('/api/auth/login').send({ email: uniqueEmail(), password: 'whatever-1' }).expect(401);
  });

  it('requires a token for protected routes', async () => {
    await t.http.get('/api/auth/me').expect(401);
    await t.http.get('/api/auth/me').set({ Authorization: 'Bearer garbage' }).expect(401);
  });
});

describe('consent and onboarding', () => {
  it('requires accepting the privacy policy and records it', async () => {
    const res = await t.http
      .post('/api/auth/register')
      .send({ email: uniqueEmail(), password: 'secret-pass-1', name: 'Без согласия' })
      .expect(400);
    expect(res.body.error.message).toMatch(/политику конфиденциальности/);
    const u = await registerUser(t);
    const me = await t.http.get('/api/auth/me').set(u.auth).expect(200);
    expect(me.body.legalAccepted).toBe(true);
    const audit = await t.db.root.execute(sql`select version, ip from consents where user_id = ${u.id}`);
    expect(audit.rows).toHaveLength(1);
    await t.http.post('/api/me/legal/accept').set(u.auth).send({ version: '1999-01-01' }).expect(400);
    await t.http.post('/api/me/legal/accept').set(u.auth).send({ version: LEGAL_VERSION }).expect(200);
  });

  it('starts new users with onboarding and remembers its completion', async () => {
    const u = await registerUser(t);
    const s = await t.http.get('/api/me/settings').set(u.auth).expect(200);
    expect(s.body.onboarded).toBe(false);
    const done = await t.http
      .patch('/api/me/settings')
      .set(u.auth)
      .send({ timezone: 'Europe/Moscow', currency: 'RUB', onboarded: true })
      .expect(200);
    expect(done.body).toMatchObject({ timezone: 'Europe/Moscow', currency: 'RUB', onboarded: true });
    await t.http.patch('/api/me/settings').set(u.auth).send({ currency: 'rub' }).expect(400);
    const again = await t.http.get('/api/me/settings').set(u.auth).expect(200);
    expect(again.body.onboarded).toBe(true);
  });
});

describe('refresh token rotation', () => {
  it('rotates the refresh token and detects reuse', async () => {
    const u = await registerUser(t);
    const r1 = await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).expect(200);
    const c2 = refreshCookieOf(r1)!;
    expect(c2).toBeDefined();
    expect(r1.body.accessToken).toBeTruthy();

    // The old token was rotated: presenting it again after the grace window revokes the family.
    t.clock.advance(61_000);
    const reuse = await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).expect(401);
    expect(reuse.body.error.code).toBe('UNAUTHORIZED');
    // Even the newest token of that family is dead now.
    await t.http.post('/api/auth/refresh').set('Cookie', c2).expect(401);
  });

  it('a lost refresh response (reload mid-request) does not sign the user out', async () => {
    const u = await registerUser(t);
    const r1 = await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).expect(200);
    // The browser never stored r1's cookie and sends the old one again within the grace window.
    const again = await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).expect(200);
    const c3 = refreshCookieOf(again)!;
    await t.http.post('/api/auth/refresh').set('Cookie', c3).expect(200);
    // The other branch (r1) also stays usable: e.g. a second tab that did get it.
    await t.http.post('/api/auth/refresh').set('Cookie', refreshCookieOf(r1)!).expect(200);
  });

  it('grace does not revive a session that was logged out', async () => {
    const u = await registerUser(t);
    const r1 = await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).expect(200);
    await t.http.post('/api/auth/logout').set('Cookie', refreshCookieOf(r1)!).expect(200);
    await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).expect(401);
  });

  it('rejects refresh from a foreign origin', async () => {
    const u = await registerUser(t);
    await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).set('Origin', 'https://evil.example').expect(403);
  });

  it('logout revokes the session', async () => {
    const u = await registerUser(t);
    await t.http.post('/api/auth/logout').set('Cookie', u.cookie).expect(200);
    await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).expect(401);
  });

  it('refresh without a cookie is unauthorized', async () => {
    await t.http.post('/api/auth/refresh').expect(401);
  });
});

describe('password change', () => {
  it('changes the password and invalidates old tokens', async () => {
    const u = await registerUser(t);
    await t.http
      .post('/api/auth/change-password')
      .set(u.auth)
      .send({ currentPassword: 'nope-nope-1', newPassword: 'brand-new-pass-2' })
      .expect(401);
    const res = await t.http
      .post('/api/auth/change-password')
      .set(u.auth)
      .send({ currentPassword: u.password, newPassword: 'brand-new-pass-2' })
      .expect(200);
    await t.http.get('/api/auth/me').set(u.auth).expect(401);
    await t.http.get('/api/auth/me').set({ Authorization: `Bearer ${res.body.accessToken}` }).expect(200);
    await t.http.post('/api/auth/refresh').set('Cookie', u.cookie).expect(401);
    await t.http.post('/api/auth/login').send({ email: u.email, password: 'brand-new-pass-2' }).expect(200);
  });
});

describe('settings and profile', () => {
  it('reads defaults and updates settings', async () => {
    const u = await registerUser(t);
    const s = await t.http.get('/api/me/settings').set(u.auth).expect(200);
    expect(s.body).toMatchObject({ timezone: 'Europe/Minsk', currency: 'BYN', theme: 'system', homeMode: false });
    const upd = await t.http.patch('/api/me/settings').set(u.auth).send({ theme: 'dark', homeMode: true }).expect(200);
    expect(upd.body).toMatchObject({ theme: 'dark', homeMode: true });
    await t.http.patch('/api/me/settings').set(u.auth).send({ timezone: 'Mars/Olympus' }).expect(422);
    // The interface language: unknown until a device reports it, then the same for every device.
    expect(s.body.language).toBeNull();
    const lang = await t.http.patch('/api/me/settings').set(u.auth).send({ language: 'uk' }).expect(200);
    expect(lang.body).toMatchObject({ language: 'uk', theme: 'dark' });
    expect((await t.http.get('/api/me/settings').set(u.auth).expect(200)).body.language).toBe('uk');
    await t.http.patch('/api/me/settings').set(u.auth).send({ language: 'de' }).expect(400);
    const p = await t.http.patch('/api/me/profile').set(u.auth).send({ name: 'Новое имя' }).expect(200);
    expect(p.body.name).toBe('Новое имя');
    const plans = await t.http.get('/api/me/plans').set(u.auth).expect(200);
    expect(plans.body).toMatchObject([
      { key: 'month', priceMinor: 1500, currency: 'EUR' },
      { key: 'year', priceMinor: 15300, currency: 'EUR' },
    ]);
  });
});

describe('admin seed', () => {
  it('creates the administrator from env', async () => {
    const a = await loginAdmin(t);
    const me = await t.http.get('/api/auth/me').set(a.auth).expect(200);
    expect(me.body).toMatchObject({ email: ADMIN.email, role: 'admin' });
  });

  it('forbids admin routes for regular users', async () => {
    const u = await registerUser(t);
    const res = await t.http.get('/api/admin/users').set(u.auth).expect(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
