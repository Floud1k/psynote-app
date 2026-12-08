import { describe, expect, it } from 'vitest';
import { RefreshToken } from '../../src/contexts/identity/domain/refresh-token.js';
import { User, normalizeEmail } from '../../src/contexts/identity/domain/user.js';
import { DomainError } from '../../src/shared-kernel/domain/domain-error.js';

const now = new Date('2026-12-08T10:00:00Z');
const make = (role: 'user' | 'admin' = 'user') =>
  User.register({ email: ' Anna@Example.com ', passwordHash: 'h', name: '  Анна  ', role, now });

describe('User', () => {
  it('registers with normalized data and emits UserRegistered', () => {
    const u = make();
    expect(u.email).toBe('anna@example.com');
    expect(u.name).toBe('Анна');
    expect(u.isActive).toBe(true);
    const events = u.pullEvents();
    expect(events.map((e) => e.type)).toEqual(['identity.user_registered']);
    expect(u.pullEvents()).toEqual([]);
  });

  it('rejects empty names and bad emails', () => {
    expect(() => User.register({ email: 'a@b.co', passwordHash: 'h', name: '  ', now })).toThrow(DomainError);
    expect(() => normalizeEmail('nope')).toThrow('Неверный email');
  });

  it('blocks, revokes sessions and cannot block itself', () => {
    const u = make();
    const v = u.tokenVersion;
    expect(() => u.block(u.id, now)).toThrow('самого себя');
    u.block('admin-id', now);
    expect(u.status).toBe('blocked');
    expect(u.tokenVersion).toBe(v + 1);
    expect(() => u.assertCanSignIn()).toThrow('заблокирована');
    u.block('admin-id', now); // idempotent
    expect(u.tokenVersion).toBe(v + 1);
    u.unblock();
    expect(() => u.assertCanSignIn()).not.toThrow();
  });

  it('changes password, role, name and email', () => {
    const u = make('admin');
    u.changePassword('h2');
    expect(u.passwordHash).toBe('h2');
    expect(() => u.changeRole('user', u.id)).toThrow('самого себя');
    u.changeRole('user', 'other');
    expect(u.role).toBe('user');
    u.rename('Мария');
    expect(u.name).toBe('Мария');
    expect(() => u.rename(' ')).toThrow();
    u.changeEmail('NEW@x.io');
    expect(u.email).toBe('new@x.io');
    u.recordLogin(now);
    expect(u.lastLoginAt).toEqual(now);
    expect(User.restore(u.snapshot()).snapshot()).toEqual(u.snapshot());
  });
});

describe('RefreshToken', () => {
  it('is usable until rotated, revoked or expired', () => {
    const t = RefreshToken.issue({ userId: 'u', tokenHash: 'h', ttlMs: 1000, now });
    expect(t.isUsable(now)).toBe(true);
    expect(t.isUsable(new Date(now.getTime() + 2000))).toBe(false);
    const next = RefreshToken.issue({ userId: 'u', tokenHash: 'h2', ttlMs: 1000, now, familyId: t.familyId });
    t.rotateTo(next, now);
    expect(t.wasRotated).toBe(true);
    expect(t.isUsable(now)).toBe(false);
    expect(next.familyId).toBe(t.familyId);
    next.revoke(now);
    expect(next.isUsable(now)).toBe(false);
  });
});
