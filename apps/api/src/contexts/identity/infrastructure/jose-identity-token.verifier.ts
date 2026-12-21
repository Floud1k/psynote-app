import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import type { ExternalIdentity, IdentityTokenVerifier, OAuthProviderId } from '../domain/ports.js';

interface ProviderSpec {
  issuers: string[];
  jwks: JWTVerifyGetKey;
}

/** Google and Apple publish their signing keys; jose caches them and refetches on an unknown key id. */
const REMOTE: Record<OAuthProviderId, () => ProviderSpec> = {
  google: () => ({
    issuers: ['https://accounts.google.com', 'accounts.google.com'],
    jwks: createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs')),
  }),
  apple: () => ({
    issuers: ['https://appleid.apple.com'],
    jwks: createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys')),
  }),
};

const NAMES: Record<OAuthProviderId, string> = { google: 'Google', apple: 'Apple' };

/** Apple sends booleans as strings ("true"). */
const truthy = (v: unknown) => v === true || v === 'true';

export class JoseIdentityTokenVerifier implements IdentityTokenVerifier {
  private readonly specs: Partial<Record<OAuthProviderId, ProviderSpec>> = {};

  constructor(
    readonly clientIds: Record<OAuthProviderId, string | null>,
    /** Tests pass local keys instead of the providers' published ones. */
    specs: Partial<Record<OAuthProviderId, ProviderSpec>> = {},
  ) {
    for (const p of Object.keys(clientIds) as OAuthProviderId[])
      if (clientIds[p]) this.specs[p] = specs[p] ?? REMOTE[p]();
  }

  async verify(provider: OAuthProviderId, idToken: string): Promise<ExternalIdentity> {
    const spec = this.specs[provider];
    const clientId = this.clientIds[provider];
    if (!spec || !clientId) throw new DomainError('NOT_FOUND', `Вход через ${NAMES[provider]} не настроен`);
    let payload;
    try {
      ({ payload } = await jwtVerify(idToken, spec.jwks, {
        issuer: spec.issuers,
        audience: clientId,
        algorithms: ['RS256'],
        clockTolerance: 60,
      }));
    } catch {
      throw new DomainError(
        'INVALID_CREDENTIALS',
        `${NAMES[provider]} не подтвердил вход, попробуйте ещё раз`,
      );
    }
    if (!payload.sub)
      throw new DomainError(
        'INVALID_CREDENTIALS',
        `${NAMES[provider]} не подтвердил вход, попробуйте ещё раз`,
      );
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : null;
    return {
      provider,
      subject: payload.sub,
      email: email || null,
      emailVerified: !!email && truthy(payload.email_verified),
      name:
        typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim().slice(0, 120) : null,
    };
  }
}
