import { describe, expect, it } from 'vitest';
import { monthlyMinor, planSaving } from './saving';

const month = { months: 1, priceMinor: 1500, currency: 'EUR' };
const half = { months: 6, priceMinor: 8100, currency: 'EUR' };
const year = { months: 12, priceMinor: 14400, currency: 'EUR' };

describe('plan saving', () => {
  it('compares the price per month with the dearest plan', () => {
    expect(planSaving(year, [month, half, year])).toBe(20);
    expect(planSaving(half, [month, half, year])).toBe(10);
  });

  it('shows nothing for the monthly plan or a plan that is not cheaper', () => {
    expect(planSaving(month, [month, year])).toBe(0);
    expect(planSaving({ months: 12, priceMinor: 18000, currency: 'EUR' }, [month])).toBe(0);
  });

  it('only compares plans in the same currency', () => {
    expect(planSaving(year, [year, { months: 1, priceMinor: 5000, currency: 'BYN' }])).toBe(0);
  });

  it('spreads the price over the months', () => {
    expect(monthlyMinor(year)).toBe(1200);
  });
});
