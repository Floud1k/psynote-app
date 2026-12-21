import { generateKeyPair } from 'jose';
import { describe, expect, it } from 'vitest';
import { JoseIdentityTokenVerifier } from '../../src/contexts/identity/infrastructure/jose-identity-token.verifier.js';
import { fakeIdProviders } from '../support/id-tokens.js';

describe('Google / Apple ID token verifier', () => {
  it('reads who signed in from a valid token', async () => {
    const { verifier, sign } = await fakeIdProviders();
    const g = await verifier.verify(
      'google',
      await sign('google', { sub: 'g1', email: 'Anna@Gmail.com', email_verified: true, name: 'Анна' }),
    );
    expect(g).toEqual({
      provider: 'google',
      subject: 'g1',
      email: 'anna@gmail.com',
      emailVerified: true,
      name: 'Анна',
    });
    // Apple: booleans as strings, no name in the token.
    const a = await verifier.verify(
      'apple',
      await sign('apple', { sub: 'a1', email: 'x@privaterelay.appleid.com', email_verified: 'true' }),
    );
    expect(a).toMatchObject({ subject: 'a1', emailVerified: true, name: null });
  });

  it('does not trust an unverified email', async () => {
    const { verifier, sign } = await fakeIdProviders();
    const r = await verifier.verify(
      'google',
      await sign('google', { sub: 'g1', email: 'a@b.c', email_verified: false }),
    );
    expect(r.emailVerified).toBe(false);
  });

  it('rejects a token for another app, from another provider, expired or signed by someone else', async () => {
    const { verifier, sign } = await fakeIdProviders();
    const other = await generateKeyPair('RS256');
    await expect(
      verifier.verify('google', await sign('google', { sub: 'g' }, { aud: 'someone-else' })),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(verifier.verify('apple', await sign('google', { sub: 'g' }))).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await expect(
      verifier.verify('google', await sign('google', { sub: 'g' }, { expiresInSec: -120 })),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(
      verifier.verify('google', await sign('google', { sub: 'g' }, { key: other.privateKey })),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(verifier.verify('google', 'not-a-token-at-all-xxxxxxxx')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('says so when a provider is not set up', async () => {
    const v = new JoseIdentityTokenVerifier({ google: null, apple: null });
    expect(v.clientIds).toEqual({ google: null, apple: null });
    await expect(v.verify('apple', 'x'.repeat(30))).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
