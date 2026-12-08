import { describe, expect, it } from 'vitest';
import { formatMoney, moneyInput, parseMoney } from './money';

describe('money', () => {
  it('formats minor units in Russian', () => {
    expect(formatMoney(8000)).toBe('80 BYN');
    expect(formatMoney(8050)).toBe('80,5 BYN');
    expect(formatMoney(null)).toBe('0 BYN');
    expect(formatMoney(123456700).replace(/\s/g, ' ')).toBe('1 234 567 BYN');
  });
  it('parses user input', () => {
    expect(parseMoney('80')).toBe(8000);
    expect(parseMoney('80,5')).toBe(8050);
    expect(parseMoney('80.55')).toBe(8055);
    expect(parseMoney('1 200')).toBe(120000);
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney('1,234')).toBeNull();
    expect(parseMoney('-5')).toBeNull();
  });
  it('renders editable values', () => {
    expect(moneyInput(8050)).toBe('80,5');
    expect(moneyInput(8000)).toBe('80');
    expect(moneyInput(null)).toBe('');
  });
});
