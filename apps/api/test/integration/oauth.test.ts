import { sql } from 'drizzle-orm';
import { LEGAL_VERSION } from '@psynote/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { IDENTITY_TOKEN_VERIFIER_OVERRIDE } from '../../src/contexts/identity/domain/ports.js';
import { registerUser, startApp, uniqueEmail, type TestApp } from '../support/app.js';
import { APPLE_ID, fakeIdProviders, GOOGLE_ID } from '../support/id-tokens.js';

let t: TestApp;
let sign: Awaited<ReturnType<typeof fakeIdProviders>>['sign'];

beforeAll(async () => {
  const fake = await fakeIdProviders();
  sign = fake.sign;
  t = await startApp({}, undefined, [{ provide: IDENTITY_TOKEN_VERIFIER_OVERRIDE, useValue: fake.verifier }]);
});
afterAll(async () => {
  await t.close();
});

const oauth = (body: object) => t.http.post('/api/auth/oauth').send(body);

describe('sign-in with Google / Apple', () => {
  it('tells the page which providers are set up', async () => {
    const r = await t.http.get('/api/auth/providers').expect(200);
    expect(r.body).toEqual({ google: GOOGLE_ID, apple: APPLE_ID });
  });

  it('creates an account on the first sign-in and finds it again by the provider id', async () => {
    const email = uniqueEmail('g');
    const first = await oauth({
      provider: 'google',
      idToken: await sign('google', { sub: 'google-1', email, email_verified: true, name: 'Анна' }),
    }).expect(200);
    expect(first.body.user).toMatchObject({ email, name: 'Анна', legalAccepted: false });
    expect(first.body.user.subscription).not.toBeNull();
    expect((first.headers['set-cookie'] as unknown as string[]).some((c) => c.startsWith('psn_rt='))).toBe(
      true,
    );
    // The email changed at Google: still the same account.
    const again = await oauth({
      provider: 'google',
      idToken: await sign('google', { sub: 'google-1', email: uniqueEmail('new'), email_verified: true }),
    }).expect(200);
    expect(again.body.user.id).toBe(first.body.user.id);
    // The terms are accepted on the first screen, as for anyone who has not accepted them yet.
    const auth = { Authorization: `Bearer ${again.body.accessToken}` };
    await t.http.post('/api/me/legal/accept').set(auth).send({ version: LEGAL_VERSION }).expect(200);
    expect((await t.http.get('/api/auth/me').set(auth).expect(200)).body.legalAccepted).toBe(true);
  });

  it('takes the name Apple gives the page on the first sign-in', async () => {
    const r = await oauth({
      provider: 'apple',
      idToken: await sign('apple', { sub: 'apple-1', email: uniqueEmail('relay'), email_verified: 'true' }),
      name: 'Ольга Петрова',
    }).expect(200);
    expect(r.body.user.name).toBe('Ольга Петрова');
  });

  it('links a password account with the same verified email', async () => {
    const u = await registerUser(t);
    const r = await oauth({
      provider: 'google',
      idToken: await sign('google', { sub: 'google-2', email: u.email.toUpperCase(), email_verified: true }),
    }).expect(200);
    expect(r.body.user.id).toBe(u.id);
    expect(r.body.user.legalAccepted).toBe(true);
    // The password still works.
    await t.http.post('/api/auth/login').send({ email: u.email, password: u.password }).expect(200);
  });

  it('does not let an unverified email take over an account', async () => {
    const u = await registerUser(t);
    const r = await oauth({
      provider: 'google',
      idToken: await sign('google', { sub: 'google-3', email: u.email, email_verified: false }),
    }).expect(409);
    expect(r.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects a forged or foreign token and a malformed request', async () => {
    await oauth({
      provider: 'google',
      idToken: await sign(
        'google',
        { sub: 'x', email: uniqueEmail(), email_verified: true },
        { aud: 'other-app' },
      ),
    }).expect(401);
    await oauth({
      provider: 'apple',
      idToken: await sign('google', { sub: 'x', email: uniqueEmail(), email_verified: true }),
    }).expect(401);
    await oauth({ provider: 'facebook', idToken: 'x'.repeat(40) }).expect(400);
  });

  it('a blocked account cannot get in through Google either', async () => {
    const email = uniqueEmail('blocked');
    const first = await oauth({
      provider: 'google',
      idToken: await sign('google', { sub: 'google-4', email, email_verified: true }),
    }).expect(200);
    await t.db.root.execute(sql`update users set status = 'blocked' where id = ${first.body.user.id}`);
    await oauth({
      provider: 'google',
      idToken: await sign('google', { sub: 'google-4', email, email_verified: true }),
    }).expect(403);
  });
});
