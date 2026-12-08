import { SignJWT, jwtVerify } from 'jose';
import type { AccessClaims, AccessTokens } from '../domain/ports.js';

const ISSUER = 'psynote';
const AUDIENCE = 'psynote-api';

export class JoseAccessTokens implements AccessTokens {
  private readonly key: Uint8Array;

  constructor(
    secret: string,
    private readonly defaultTtlSec: number,
  ) {
    this.key = new TextEncoder().encode(secret);
  }

  async issue(claims: AccessClaims, ttlSec = this.defaultTtlSec): Promise<{ token: string; expiresIn: number }> {
    const payload: Record<string, unknown> = { role: claims.role, tv: claims.tv };
    if (claims.imp) payload.imp = claims.imp;
    const token = await new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.sub)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${ttlSec}s`)
      .sign(this.key);
    return { token, expiresIn: ttlSec };
  }

  async verify(token: string): Promise<AccessClaims> {
    const { payload } = await jwtVerify(token, this.key, { issuer: ISSUER, audience: AUDIENCE, algorithms: ['HS256'] });
    if (typeof payload.sub !== 'string' || (payload.role !== 'user' && payload.role !== 'admin') || typeof payload.tv !== 'number')
      throw new Error('Malformed token');
    return {
      sub: payload.sub,
      role: payload.role,
      tv: payload.tv,
      ...(typeof payload.imp === 'string' ? { imp: payload.imp } : {}),
    };
  }
}
