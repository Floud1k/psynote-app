import type { RefreshToken } from './refresh-token.js';
import type { User } from './user.js';

export const USER_REPOSITORY = Symbol('UserRepository');
export const REFRESH_TOKEN_REPOSITORY = Symbol('RefreshTokenRepository');
export const PASSWORD_HASHER = Symbol('PasswordHasher');
export const ACCESS_TOKENS = Symbol('AccessTokens');
export const CONSENT_REPOSITORY = Symbol('ConsentRepository');

/** Recorded acceptance of legal documents (who, which version, when, from where). */
export interface ConsentRepository {
  record(input: { userId: string; document: string; version: string; ip: string | null; userAgent: string | null }): Promise<void>;
  hasAccepted(userId: string, document: string, version: string): Promise<boolean>;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  save(user: User): Promise<void>;
  delete(id: string): Promise<void>;
  countAdmins(): Promise<number>;
}

export interface RefreshTokenRepository {
  findByHash(hash: string): Promise<RefreshToken | null>;
  findById(id: string): Promise<RefreshToken | null>;
  save(token: RefreshToken): Promise<void>;
  revokeFamily(familyId: string, now: Date): Promise<void>;
  revokeAllForUser(userId: string, now: Date): Promise<void>;
  deleteExpired(now: Date): Promise<number>;
}

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}

export interface AccessClaims {
  sub: string;
  role: 'user' | 'admin';
  /** Token version: bumping it on the user invalidates outstanding tokens. */
  tv: number;
  /** Impersonating admin id. */
  imp?: string;
}

export type OAuthProviderId = 'google' | 'apple';

/** What a verified Google / Apple ID token says about the person. */
export interface ExternalIdentity {
  provider: OAuthProviderId;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

export const IDENTITY_TOKEN_VERIFIER = Symbol('IdentityTokenVerifier');
/** Tests provide a verifier with local keys under this token. */
export const IDENTITY_TOKEN_VERIFIER_OVERRIDE = Symbol('IdentityTokenVerifierOverride');
export interface IdentityTokenVerifier {
  /** Client ids of the providers that are set up (null = not set up). */
  readonly clientIds: Record<OAuthProviderId, string | null>;
  /** Checks signature, issuer, audience and expiry; throws on any failure. */
  verify(provider: OAuthProviderId, idToken: string): Promise<ExternalIdentity>;
}

export const IDENTITY_LINK_REPOSITORY = Symbol('IdentityLinkRepository');
export interface IdentityLinkRepository {
  userFor(provider: OAuthProviderId, subject: string): Promise<string | null>;
  link(input: { userId: string; provider: OAuthProviderId; subject: string; email: string | null }): Promise<void>;
}

export interface AccessTokens {
  issue(claims: AccessClaims, ttlSec?: number): Promise<{ token: string; expiresIn: number }>;
  verify(token: string): Promise<AccessClaims>;
}
