import { describe, expect, it } from 'vitest';
import { passwordScore } from './PasswordInput';

describe('password strength', () => {
  it('scores length, mix of letters/digits and variety', () => {
    expect(passwordScore('')).toBe(0);
    expect(passwordScore('abc')).toBe(0);
    expect(passwordScore('abcdefgh')).toBe(1);
    expect(passwordScore('abcdefg1')).toBe(2);
    expect(passwordScore('Abcdefgh1234')).toBe(4);
  });
});
