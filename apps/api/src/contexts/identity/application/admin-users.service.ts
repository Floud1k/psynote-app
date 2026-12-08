import { Inject, Injectable } from '@nestjs/common';
import type { AdminUpdateUserRequest, AdminUserListQuery } from '@psynote/contracts';
import { AUDIT, type AuditPort } from '../../../shared-kernel/application/audit.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { EVENT_BUS, type EventBus } from '../../../shared-kernel/application/event-bus.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import {
  PASSWORD_HASHER,
  REFRESH_TOKEN_REPOSITORY,
  USER_REPOSITORY,
  type PasswordHasher,
  type RefreshTokenRepository,
  type UserRepository,
} from '../domain/ports.js';
import { normalizeEmail, UserDeleting, type User } from '../domain/user.js';
import { AuthService } from './auth.service.js';
import { USER_QUERIES, type UserQueries } from './queries.js';

@Injectable()
export class AdminUsersService {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(REFRESH_TOKEN_REPOSITORY) private readonly tokens: RefreshTokenRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(USER_QUERIES) private readonly queries: UserQueries,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    @Inject(AUDIT) private readonly audit: AuditPort,
    private readonly auth: AuthService,
  ) {}

  list(q: AdminUserListQuery) {
    return this.queries.list(q, this.clock.now());
  }

  stats(userId: string) {
    return this.queries.stats(userId, this.clock.now());
  }

  async create(input: { email: string; password: string; name: string; role: 'user' | 'admin' }): Promise<User> {
    const user = await this.auth.createUser(input);
    await this.audit.record({
      action: 'admin.user.create',
      targetType: 'user',
      targetId: user.id,
      meta: { email: user.email, role: user.role },
    });
    return user;
  }

  async update(actorId: string, id: string, patch: AdminUpdateUserRequest): Promise<User> {
    return this.tx.run(async () => {
      const user = await this.auth.requireUser(id);
      const changes: Record<string, unknown> = {};
      if (patch.name !== undefined && patch.name !== user.name) {
        user.rename(patch.name);
        changes.name = true;
      }
      if (patch.email !== undefined && normalizeEmail(patch.email) !== user.email) {
        const other = await this.users.findByEmail(patch.email);
        if (other && other.id !== user.id) throw new DomainError('EMAIL_TAKEN', 'Этот email уже зарегистрирован');
        changes.email = { from: user.email, to: normalizeEmail(patch.email) };
        user.changeEmail(patch.email);
      }
      if (patch.role !== undefined && patch.role !== user.role) {
        if (user.role === 'admin' && (await this.users.countAdmins()) <= 1)
          throw DomainError.rule('Должен остаться хотя бы один администратор');
        changes.role = { from: user.role, to: patch.role };
        user.changeRole(patch.role, actorId);
      }
      await this.users.save(user);
      await this.audit.record({ action: 'admin.user.update', targetType: 'user', targetId: id, meta: changes });
      return user;
    });
  }

  async block(actorId: string, id: string): Promise<User> {
    return this.tx.run(async () => {
      const user = await this.auth.requireUser(id);
      const now = this.clock.now();
      user.block(actorId, now);
      await this.users.save(user);
      await this.tokens.revokeAllForUser(id, now);
      await this.events.publish(user.pullEvents());
      await this.audit.record({ action: 'admin.user.block', targetType: 'user', targetId: id });
      return user;
    });
  }

  async unblock(id: string): Promise<User> {
    const user = await this.auth.requireUser(id);
    user.unblock();
    await this.users.save(user);
    await this.audit.record({ action: 'admin.user.unblock', targetType: 'user', targetId: id });
    return user;
  }

  async resetPassword(id: string, password: string): Promise<void> {
    await this.tx.run(async () => {
      const user = await this.auth.requireUser(id);
      user.changePassword(await this.hasher.hash(password));
      await this.users.save(user);
      await this.tokens.revokeAllForUser(id, this.clock.now());
      await this.audit.record({ action: 'admin.user.reset_password', targetType: 'user', targetId: id });
    });
  }

  /** Deletes the account and, through FK cascades, every row it owns. */
  async delete(actorId: string, id: string, confirmEmail: string): Promise<void> {
    await this.tx.run(async () => {
      const user = await this.auth.requireUser(id);
      if (actorId === id) throw DomainError.rule('Нельзя удалить самого себя');
      if (confirmEmail.trim().toLowerCase() !== user.email)
        throw DomainError.rule('Email для подтверждения не совпадает');
      if (user.role === 'admin' && (await this.users.countAdmins()) <= 1)
        throw DomainError.rule('Должен остаться хотя бы один администратор');
      await this.events.publish([new UserDeleting(id, this.clock.now())]);
      await this.users.delete(id);
      await this.audit.record({ action: 'admin.user.delete', targetType: 'user', targetId: id, meta: { email: user.email } });
    });
  }
}
