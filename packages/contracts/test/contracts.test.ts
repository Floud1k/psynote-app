import { describe, expect, it } from 'vitest';
import {
  BookSessionRequest,
  Email,
  LocalDate,
  Password,
  RecordScaleRequest,
  VacationRequest,
  formatMoney,
  minorToCsv,
  monthName,
  parseLooseNumber,
  plural,
  scaleLevel,
  toMinor,
} from '../src/index.js';

describe('primitives', () => {
  it('validates local dates', () => {
    expect(LocalDate.safeParse('2026-12-08').success).toBe(true);
    expect(LocalDate.safeParse('2026-13-40').success).toBe(false);
    expect(LocalDate.safeParse('08.12.2026').success).toBe(false);
  });
  it('normalizes email and checks password policy', () => {
    expect(Email.parse('  Foo@Example.COM ')).toBe('foo@example.com');
    expect(Password.safeParse('short1').success).toBe(false);
    expect(Password.safeParse('longenough').success).toBe(false);
    expect(Password.safeParse('пароль123').success).toBe(true);
  });
});

describe('requests', () => {
  it('requires exactly one of clientId / newClientName', () => {
    const base = { date: '2026-12-08', time: '10:00', priceMinor: 8000 };
    expect(BookSessionRequest.safeParse(base).success).toBe(false);
    expect(BookSessionRequest.safeParse({ ...base, newClientName: 'Анна' }).success).toBe(true);
    expect(
      BookSessionRequest.safeParse({
        ...base,
        newClientName: 'Анна',
        clientId: '0190a5b8-7c1e-7000-8000-000000000000',
      }).success,
    ).toBe(false);
  });
  it('validates questionnaire answers length', () => {
    expect(RecordScaleRequest.safeParse({ type: 'gad7', date: '2026-01-01', answers: [1, 2, 3] }).success).toBe(false);
    expect(RecordScaleRequest.safeParse({ type: 'wb', date: '2026-01-01', score: 7 }).success).toBe(true);
  });
  it('rejects inverted vacations', () => {
    expect(VacationRequest.safeParse({ from: '2026-02-10', to: '2026-02-01' }).success).toBe(false);
  });
});

describe('format', () => {
  it('pluralizes in Russian', () => {
    expect(plural(1, ['сессия', 'сессии', 'сессий'])).toBe('сессия');
    expect(plural(3, ['сессия', 'сессии', 'сессий'])).toBe('сессии');
    expect(plural(11, ['сессия', 'сессии', 'сессий'])).toBe('сессий');
    expect(plural(25, ['сессия', 'сессии', 'сессий'])).toBe('сессий');
  });
  it('converts money', () => {
    expect(toMinor('5,5')).toBe(550);
    expect(toMinor(-1)).toBe(0);
    expect(toMinor('abc')).toBe(0);
    expect(parseLooseNumber('5,5')).toBe(5.5);
    expect(minorToCsv(12345)).toBe('123,45');
    expect(formatMoney(8000)).toMatch(/^80 BYN$/);
    expect(formatMoney(8050, '')).toBe('80,5');
  });
  it('names months', () => {
    expect(monthName('2026-03')).toBe('март');
    expect(monthName('2026-03', true)).toBe('Март');
  });
  it('maps scale levels', () => {
    expect(scaleLevel('gad7', 3)).toBe('минимальная тревога');
    expect(scaleLevel('gad7', 15)).toBe('выраженная тревога');
    expect(scaleLevel('phq9', 27)).toBe('тяжёлая депрессия');
    expect(scaleLevel('phq9', 99)).toBe('тяжёлая депрессия');
    expect(scaleLevel('wb', 5)).toBe('');
  });
});
