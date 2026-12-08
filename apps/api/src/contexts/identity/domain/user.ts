import { AggregateRoot, type DomainEvent } from '../../../shared-kernel/domain/aggregate-root.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { newId } from '../../../shared-kernel/domain/ids.js';

export type Role = 'user' | 'admin';
export type UserStatus = 'active' | 'blocked';

export interface UserProps {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  status: UserStatus;
  tokenVersion: number;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export class UserRegistered implements DomainEvent {
  readonly type = 'identity.user_registered';
  constructor(
    readonly userId: string,
    readonly occurredAt: Date,
    readonly role: Role,
  ) {}
}

export class UserBlocked implements DomainEvent {
  readonly type = 'identity.user_blocked';
  constructor(
    readonly userId: string,
    readonly occurredAt: Date,
  ) {}
}

/** Raised right before an account is deleted: other contexts release what lives outside our DB. */
export class UserDeleting implements DomainEvent {
  readonly type = 'identity.user_deleting';
  constructor(
    readonly userId: string,
    readonly occurredAt: Date,
  ) {}
}

export function normalizeEmail(email: string): string {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 254) throw DomainError.rule('Неверный email');
  return e;
}

export class User extends AggregateRoot {
  private constructor(private props: UserProps) {
    super();
  }

  static register(input: { email: string; passwordHash: string; name: string; role?: Role; now: Date }): User {
    const name = input.name.trim();
    if (!name) throw DomainError.rule('Укажите имя');
    const user = new User({
      id: newId(),
      email: normalizeEmail(input.email),
      passwordHash: input.passwordHash,
      name: name.slice(0, 120),
      role: input.role ?? 'user',
      status: 'active',
      tokenVersion: 0,
      lastLoginAt: null,
      createdAt: input.now,
    });
    user.record(new UserRegistered(user.id, input.now, user.role));
    return user;
  }

  static restore(props: UserProps): User {
    return new User({ ...props });
  }

  get id() {
    return this.props.id;
  }
  get email() {
    return this.props.email;
  }
  get name() {
    return this.props.name;
  }
  get role() {
    return this.props.role;
  }
  get status() {
    return this.props.status;
  }
  get passwordHash() {
    return this.props.passwordHash;
  }
  get tokenVersion() {
    return this.props.tokenVersion;
  }
  get lastLoginAt() {
    return this.props.lastLoginAt;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get isActive() {
    return this.props.status === 'active';
  }

  snapshot(): Readonly<UserProps> {
    return { ...this.props };
  }

  /** Throws unless the user may sign in. */
  assertCanSignIn(): void {
    if (this.props.status === 'blocked') throw new DomainError('ACCOUNT_BLOCKED', 'Учётная запись заблокирована');
  }

  recordLogin(now: Date): void {
    this.props.lastLoginAt = now;
  }

  changePassword(hash: string): void {
    this.props.passwordHash = hash;
    this.revokeSessions();
  }

  rename(name: string): void {
    const n = name.trim();
    if (!n) throw DomainError.rule('Укажите имя');
    this.props.name = n.slice(0, 120);
  }

  changeEmail(email: string): void {
    this.props.email = normalizeEmail(email);
  }

  changeRole(role: Role, actorId: string): void {
    if (actorId === this.id && role !== 'admin' && this.props.role === 'admin')
      throw DomainError.rule('Нельзя снять роль администратора с самого себя');
    this.props.role = role;
    this.revokeSessions();
  }

  block(actorId: string, now: Date): void {
    if (actorId === this.id) throw DomainError.rule('Нельзя заблокировать самого себя');
    if (this.props.status === 'blocked') return;
    this.props.status = 'blocked';
    this.revokeSessions();
    this.record(new UserBlocked(this.id, now));
  }

  unblock(): void {
    this.props.status = 'active';
  }

  /** Invalidates every issued access token (they carry the version). */
  revokeSessions(): void {
    this.props.tokenVersion += 1;
  }
}
