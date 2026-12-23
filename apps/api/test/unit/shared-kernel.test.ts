import { describe, expect, it } from 'vitest';
import { loadEnv, parsePreviousKeys } from '../../src/config/env.js';
import { AesGcmFieldCipher } from '../../src/infrastructure/crypto/aes-gcm-field-cipher.js';
import { FixedClock } from '../../src/infrastructure/clock/system-clock.js';
import { InProcessEventBus } from '../../src/infrastructure/events/in-process-event-bus.js';
import { sanitizeMeta } from '../../src/contexts/audit/application/audit.service.js';
import * as d from '../../src/shared-kernel/domain/local-date.js';
import { DomainError, invariant } from '../../src/shared-kernel/domain/domain-error.js';

const key1 = Buffer.alloc(32, 1);
const key2 = Buffer.alloc(32, 2);

describe('AesGcmFieldCipher', () => {
  it('round-trips and binds ciphertext to its AAD', () => {
    const c = new AesGcmFieldCipher(key1, 1);
    const blob = c.encrypt('Клиентка в остром стрессе', 'sessions.note:1');
    expect(blob.toString('utf8')).not.toContain('стресс');
    expect(c.decrypt(blob, 'sessions.note:1')).toBe('Клиентка в остром стрессе');
    expect(() => c.decrypt(blob, 'sessions.note:2')).toThrow();
    expect(c.versionOf(blob)).toBe(1);
    expect(() => c.decrypt(Buffer.alloc(5), 'x')).toThrow('truncated');
  });

  it('decrypts with previous keys after rotation', () => {
    const old = new AesGcmFieldCipher(key1, 1);
    const blob = old.encrypt('секрет', 'a');
    const rotated = new AesGcmFieldCipher(key2, 2, new Map([[1, key1]]));
    expect(rotated.decrypt(blob, 'a')).toBe('секрет');
    expect(rotated.versionOf(rotated.encrypt('x', 'a'))).toBe(2);
    expect(() => new AesGcmFieldCipher(key2, 2).decrypt(blob, 'a')).toThrow('No encryption key');
    expect(() => new AesGcmFieldCipher(Buffer.alloc(8), 1)).toThrow('32 bytes');
  });
});

describe('env', () => {
  const base = {
    DATABASE_URL: 'postgres://x',
    JWT_ACCESS_SECRET: 'x'.repeat(32),
    ENCRYPTION_KEY: key1.toString('base64'),
  };
  it('applies defaults and coerces booleans', () => {
    const env = loadEnv({ ...base, ALLOW_REGISTRATION: 'false' });
    expect(env.PORT).toBe(3000);
    expect(env.ALLOW_REGISTRATION).toBe(false);
    expect(env.ALLOW_IMPERSONATION).toBe(false);
    expect(env.TRIAL_DAYS).toBe(14);
    expect(env.INTRO_PRICE_MINOR).toBe(100);
  });
  it('fails fast with readable errors', () => {
    expect(() => loadEnv({ ...base, ENCRYPTION_KEY: 'short' })).toThrow(/ENCRYPTION_KEY/);
    expect(() => loadEnv({ ...base, JWT_ACCESS_SECRET: 'short' })).toThrow(/JWT_ACCESS_SECRET/);
  });
  it('normalizes APP_ORIGIN (a bare domain means https) and requires a webhook secret with a Stripe key', () => {
    expect(loadEnv({ ...base, APP_ORIGIN: 'psynote.org' }).APP_ORIGIN).toBe('https://psynote.org');
    expect(loadEnv({ ...base, APP_ORIGIN: ' https://psynote.org/app/ ' }).APP_ORIGIN).toBe('https://psynote.org');
    expect(loadEnv({ ...base, APP_ORIGIN: 'localhost:5173' }).APP_ORIGIN).toBe('http://localhost:5173');
    expect(loadEnv(base).APP_ORIGIN).toBe('http://localhost:5173');
    expect(() => loadEnv({ ...base, APP_ORIGIN: 'ftp://x.y' })).toThrow(/APP_ORIGIN/);
    expect(() => loadEnv({ ...base, STRIPE_SECRET_KEY: 'sk_test_x' })).toThrow(/STRIPE_WEBHOOK_SECRET/);
  });
  it('parses previous keys', () => {
    const m = parsePreviousKeys(`1:${key1.toString('base64')}, 2:${key2.toString('base64')}`);
    expect([...m.keys()]).toEqual([1, 2]);
    expect(parsePreviousKeys('').size).toBe(0);
    expect(() => parsePreviousKeys('nope')).toThrow();
    expect(() => parsePreviousKeys('1:abc')).toThrow();
  });
});

describe('local dates', () => {
  it('does calendar arithmetic without time zones', () => {
    expect(d.addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(d.diffDays('2027-01-02', '2026-12-30')).toBe(3);
    expect(d.weekday('2026-12-08')).toBe(2);
    expect(d.monthOf('2026-12-08')).toBe('2026-12');
    expect(d.shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(d.shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(d.monthStart('2026-02')).toBe('2026-02-01');
    expect(d.monthEnd('2028-02')).toBe('2028-02-29');
    expect(d.daysInMonth('2026-02')).toBe(28);
    expect(d.toMinutes('11:30')).toBe(690);
    expect(d.fromMinutes(690)).toBe('11:30');
    expect(d.hhmm('09:05:00')).toBe('09:05');
  });
});

describe('clock', () => {
  it('reports wall-clock time in the user time zone', () => {
    const c = new FixedClock(new Date('2026-12-08T21:30:00Z'));
    expect(c.nowIn('Europe/Minsk')).toEqual({ date: '2026-12-09', time: '00:30', minutes: 30 });
    c.advance(60_000);
    expect(c.nowIn('UTC').time).toBe('21:31');
    c.set('2026-01-01T00:00:00Z');
    expect(c.now().toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });
});

describe('event bus and errors', () => {
  it('dispatches events to subscribers in order', async () => {
    const bus = new InProcessEventBus();
    const seen: string[] = [];
    bus.subscribe('a', () => {
      seen.push('a1');
    });
    bus.subscribe('a', async () => {
      seen.push('a2');
    });
    await bus.publish([{ type: 'a', occurredAt: new Date() }, { type: 'b', occurredAt: new Date() }]);
    expect(seen).toEqual(['a1', 'a2']);
  });

  it('builds domain errors', () => {
    expect(DomainError.notFound('Клиент').message).toBe('Клиент не найдена');
    expect(DomainError.conflict('x').code).toBe('CONFLICT');
    expect(() => invariant(false, 'boom')).toThrow('boom');
  });

  it('sanitizes audit metadata', () => {
    expect(sanitizeMeta({ password: 'x', note: 'secret note', planKey: 'year', count: 2 })).toEqual({
      note: '[redacted]',
      planKey: 'year',
      count: 2,
    });
  });
});
