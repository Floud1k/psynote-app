import type { RefreshToken } from './refresh-token.js';
import type { User } from './user.js';

export const USER_REPOSITORY = Symbol('UserRepository');
export const REFRESH_TOKEN_REPOSITORY = Symbol('RefreshTokenRepository');
export const PASSWORD_HASHER = Symbol('PasswordHasher');
export const ACCESS_TOKENS = Symbol('AccessTokens');

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  save(user: User): Promise<void>;
  delete(id: string): Promise<void>;
  countAdmins(): Promise<number>;
}

export interface RefreshTokenRepository {
  findByHash(hash: string): Promise<RefreshToken | null>;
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

export interface AccessTokens {
  issue(claims: AccessClaims, ttlSec?: number): Promise<{ token: string; expiresIn: number }>;
  verify(token: string): Promise<AccessClaims>;
}
