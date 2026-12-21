import { exportJWK, generateKeyPair, SignJWT, createLocalJWKSet, type JWK } from 'jose';
import { JoseIdentityTokenVerifier } from '../../src/contexts/identity/infrastructure/jose-identity-token.verifier.js';

export const GOOGLE_ID = 'test-client.apps.googleusercontent.com';
export const APPLE_ID = 'org.psynote.test';
const ISS = { google: 'https://accounts.google.com', apple: 'https://appleid.apple.com' } as const;

/** Signs Google / Apple ID tokens with a local key; the verifier trusts only that key. */
export async function fakeIdProviders(now: () => Date = () => new Date()) {
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  const jwks = createLocalJWKSet({ keys: [jwk] });
  const verifier = new JoseIdentityTokenVerifier(
    { google: GOOGLE_ID, apple: APPLE_ID },
    { google: { issuers: [ISS.google], jwks }, apple: { issuers: [ISS.apple], jwks } },
  );
  const sign = (
    provider: 'google' | 'apple',
    claims: { sub: string; email?: string; email_verified?: boolean | string; name?: string },
    opts: {
      aud?: string;
      key?: Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
      expiresInSec?: number;
    } = {},
  ) => {
    const iat = Math.floor(now().getTime() / 1000);
    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setIssuer(ISS[provider])
      .setAudience(opts.aud ?? (provider === 'google' ? GOOGLE_ID : APPLE_ID))
      .setIssuedAt(iat)
      .setExpirationTime(iat + (opts.expiresInSec ?? 600))
      .sign(opts.key ?? privateKey);
  };
  return { verifier, sign };
}
