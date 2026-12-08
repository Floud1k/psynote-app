import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { EVENT_BUS, type EventBus } from '../../../shared-kernel/application/event-bus.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { AUDIT, type AuditPort } from '../../../shared-kernel/application/audit.js';
import { LEGAL_VERSION } from '@psynote/contracts';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { RefreshToken } from '../domain/refresh-token.js';
import { normalizeEmail, User } from '../domain/user.js';
import {
  ACCESS_TOKENS,
  CONSENT_REPOSITORY,
  PASSWORD_HASHER,
  REFRESH_TOKEN_REPOSITORY,
  USER_REPOSITORY,
  type AccessTokens,
  type ConsentRepository,
  type PasswordHasher,
  type RefreshTokenRepository,
  type UserRepository,
} from '../domain/ports.js';

export const IDENTITY_CONFIG = Symbol('IdentityConfig');

export interface IdentityConfig {
  refreshTtlDays: number;
  accessTtlSec: number;
  allowRegistration: boolean;
  allowImpersonation: boolean;
  impersonationTtlSec: number;
}

export interface ClientMeta {
  ip?: string | null;
  userAgent?: string | null;
}

export interface IssuedSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: User;
  impersonatorId: string | null;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
  impersonatorId: string | null;
}

export const hashToken = (raw: string): string => createHash('sha256').update(raw).digest('hex');

/** A rotated refresh token presented again within this window is treated as a lost response. */
export const REUSE_GRACE_MS = 60_000;

@Injectable()
export class AuthService {
  /** Real hash of a throwaway password: unknown emails cost the same time as wrong passwords. */
  private dummyHash: Promise<string> | null = null;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly tokens: RefreshTokenRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(ACCESS_TOKENS) private readonly access: AccessTokens,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    @Inject(AUDIT) private readonly audit: AuditPort,
    @Inject(IDENTITY_CONFIG) private readonly config: IdentityConfig,
    @Inject(CONSENT_REPOSITORY) private readonly consents: ConsentRepository,
  ) {}

  async register(input: { email: string; password: string; name: string }, meta: ClientMeta): Promise<IssuedSession> {
    if (!this.config.allowRegistration) throw new DomainError('REGISTRATION_CLOSED', 'Регистрация закрыта');
    return this.tx.run(async () => {
      const email = normalizeEmail(input.email);
      if (await this.users.findByEmail(email)) throw new DomainError('EMAIL_TAKEN', 'Этот email уже зарегистрирован');
      const now = this.clock.now();
      const user = User.register({ email, passwordHash: await this.hasher.hash(input.password), name: input.name, now });
      user.recordLogin(now);
      await this.users.save(user);
      await this.consents.record({ userId: user.id, document: 'legal', version: LEGAL_VERSION, ip: meta.ip ?? null, userAgent: meta.userAgent ?? null });
      await this.events.publish(user.pullEvents());
      await this.audit.record({ action: 'auth.register', targetType: 'user', targetId: user.id, ownerId: user.id, meta: { legalVersion: LEGAL_VERSION } });
      return this.startSession(user, meta, null);
    });
  }

  /** Creates a user on behalf of an administrator (no session is started). */
  async createUser(input: { email: string; password: string; name: string; role: 'user' | 'admin' }): Promise<User> {
    return this.tx.run(async () => {
      const email = normalizeEmail(input.email);
      if (await this.users.findByEmail(email)) throw new DomainError('EMAIL_TAKEN', 'Этот email уже зарегистрирован');
      const user = User.register({
        email,
        passwordHash: await this.hasher.hash(input.password),
        name: input.name,
        role: input.role,
        now: this.clock.now(),
      });
      await this.users.save(user);
      await this.events.publish(user.pullEvents());
      return user;
    });
  }

  async login(input: { email: string; password: string }, meta: ClientMeta): Promise<IssuedSession> {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());
    const ok = await this.hasher.verify(user?.passwordHash ?? (await (this.dummyHash ??= this.hasher.hash('timing-equalizer-0'))), input.password);
    if (!user || !ok) {
      await this.audit.record({ action: 'auth.login_failed', meta: { email: input.email.trim().toLowerCase() } });
      throw new DomainError('INVALID_CREDENTIALS', 'Неверный email или пароль');
    }
    user.assertCanSignIn();
    return this.tx.run(async () => {
      user.recordLogin(this.clock.now());
      await this.users.save(user);
      await this.audit.record({ action: 'auth.login', targetType: 'user', targetId: user.id, ownerId: user.id });
      return this.startSession(user, meta, null);
    });
  }

  async refresh(rawToken: string | undefined, meta: ClientMeta): Promise<IssuedSession> {
    if (!rawToken) throw new DomainError('UNAUTHORIZED', 'Сессия истекла');
    const now = this.clock.now();
    let current = await this.tokens.findByHash(hashToken(rawToken));
    if (!current) throw new DomainError('UNAUTHORIZED', 'Сессия истекла');
    // Revocations below run outside a transaction on purpose: they must survive the thrown error.
    if (current.wasRotated) {
      // A lost response (reload mid-refresh, two tabs): continue the chain from its live tip.
      const tip = current.rotatedWithin(now, REUSE_GRACE_MS) ? await this.liveTip(current, now) : null;
      if (!tip) {
        // Reuse of a rotated token: the chain leaked. Kill the whole family.
        await this.tokens.revokeFamily(current.familyId, now);
        await this.audit.record({
          action: 'auth.refresh_reuse_detected',
          targetType: 'user',
          targetId: current.userId,
          ownerId: current.userId,
        });
        throw new DomainError('UNAUTHORIZED', 'Сессия отозвана, войдите заново');
      }
      current = tip;
    }
    if (!current.isUsable(now)) throw new DomainError('UNAUTHORIZED', 'Сессия истекла');
    const user = await this.users.findById(current.userId);
    if (!user || !user.isActive) {
      await this.tokens.revokeFamily(current.familyId, now);
      throw new DomainError(user ? 'ACCOUNT_BLOCKED' : 'UNAUTHORIZED', 'Учётная запись недоступна');
    }
    return this.tx.run(async () => {
      const raw = randomBytes(32).toString('base64url');
      const next = RefreshToken.issue({
        userId: user.id,
        familyId: current.familyId,
        tokenHash: hashToken(raw),
        ttlMs: this.config.refreshTtlDays * 864e5,
        now,
        impersonatorId: current.impersonatorId,
        ip: meta.ip ?? null,
        userAgent: meta.userAgent ?? null,
      });
      current.rotateTo(next, now);
      await this.tokens.save(next);
      await this.tokens.save(current);
      const { token, expiresIn } = await this.access.issue({ sub: user.id, role: user.role, tv: user.tokenVersion });
      return {
        accessToken: token,
        expiresIn,
        refreshToken: raw,
        refreshExpiresAt: next.snapshot().expiresAt,
        user,
        impersonatorId: null,
      };
    });
  }

  /** Follows the rotation chain; null if the family was revoked meanwhile (logout, password change). */
  private async liveTip(token: RefreshToken, now: Date): Promise<RefreshToken | null> {
    let t: RefreshToken | null = token;
    for (let hops = 0; t?.replacedBy && hops < 10; hops++) t = await this.tokens.findById(t.replacedBy);
    return t && t.isUsable(now) ? t : null;
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const token = await this.tokens.findByHash(hashToken(rawToken));
    if (token) await this.tokens.revokeFamily(token.familyId, this.clock.now());
  }

  async changePassword(userId: string, current: string, next: string, meta: ClientMeta): Promise<IssuedSession> {
    const user = await this.requireUser(userId);
    if (!(await this.hasher.verify(user.passwordHash, current)))
      throw new DomainError('INVALID_CREDENTIALS', 'Текущий пароль неверен');
    return this.tx.run(async () => {
      user.changePassword(await this.hasher.hash(next));
      await this.users.save(user);
      await this.tokens.revokeAllForUser(user.id, this.clock.now());
      await this.audit.record({ action: 'auth.password_changed', targetType: 'user', targetId: user.id, ownerId: user.id });
      return this.startSession(user, meta, null);
    });
  }

  /** Validates an access token against the live user record (blocking and token version). */
  async authenticate(accessToken: string): Promise<AuthenticatedUser> {
    let claims;
    try {
      claims = await this.access.verify(accessToken);
    } catch {
      throw new DomainError('UNAUTHORIZED', 'Требуется вход');
    }
    const user = await this.users.findById(claims.sub);
    if (!user || user.tokenVersion !== claims.tv) throw new DomainError('UNAUTHORIZED', 'Требуется вход');
    if (!user.isActive) throw new DomainError('ACCOUNT_BLOCKED', 'Учётная запись заблокирована');
    if (claims.imp) {
      const admin = await this.users.findById(claims.imp);
      if (!admin || admin.role !== 'admin' || !admin.isActive) throw new DomainError('UNAUTHORIZED', 'Требуется вход');
    }
    return { id: user.id, email: user.email, role: user.role, impersonatorId: claims.imp ?? null };
  }

  async impersonate(adminId: string, targetId: string): Promise<{ accessToken: string; expiresIn: number }> {
    if (!this.config.allowImpersonation) throw new DomainError('FORBIDDEN', 'Вход от имени пользователя отключён');
    if (adminId === targetId) throw DomainError.rule('Нельзя войти от своего имени');
    const target = await this.requireUser(targetId);
    target.assertCanSignIn();
    if (target.role === 'admin') throw DomainError.rule('Нельзя войти от имени администратора');
    const { token, expiresIn } = await this.access.issue(
      { sub: target.id, role: target.role, tv: target.tokenVersion, imp: adminId },
      this.config.impersonationTtlSec,
    );
    await this.audit.record({ action: 'admin.user.impersonate', targetType: 'user', targetId, ownerId: targetId });
    return { accessToken: token, expiresIn };
  }

  legalAccepted(userId: string): Promise<boolean> {
    return this.consents.hasAccepted(userId, 'legal', LEGAL_VERSION);
  }

  async acceptLegal(userId: string, meta: ClientMeta): Promise<void> {
    await this.consents.record({ userId, document: 'legal', version: LEGAL_VERSION, ip: meta.ip ?? null, userAgent: meta.userAgent ?? null });
    await this.audit.record({ action: 'auth.legal_accepted', targetType: 'user', targetId: userId, ownerId: userId, meta: { version: LEGAL_VERSION } });
  }

  async requireUser(id: string): Promise<User> {
    const user = await this.users.findById(id);
    if (!user) throw DomainError.notFound('Пользователь');
    return user;
  }

  async updateProfile(userId: string, name: string): Promise<User> {
    const user = await this.requireUser(userId);
    user.rename(name);
    await this.users.save(user);
    return user;
  }

  private async startSession(user: User, meta: ClientMeta, impersonatorId: string | null): Promise<IssuedSession> {
    const now = this.clock.now();
    const raw = randomBytes(32).toString('base64url');
    const refresh = RefreshToken.issue({
      userId: user.id,
      tokenHash: hashToken(raw),
      ttlMs: this.config.refreshTtlDays * 864e5,
      now,
      impersonatorId,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
    });
    await this.tokens.save(refresh);
    const { token, expiresIn } = await this.access.issue({ sub: user.id, role: user.role, tv: user.tokenVersion });
    return {
      accessToken: token,
      expiresIn,
      refreshToken: raw,
      refreshExpiresAt: refresh.snapshot().expiresAt,
      user,
      impersonatorId,
    };
  }
}
