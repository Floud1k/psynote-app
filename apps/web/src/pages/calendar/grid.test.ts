import { describe, expect, it } from 'vitest';
import { HEAT_MIN_PEAK, heatLevel } from './grid';

describe('calendar load heat', () => {
  it('is empty without sessions', () => {
    expect(heatLevel(0, 6)).toBe(0);
  });

  it('grows with the share of the month peak', () => {
    expect(heatLevel(1, 8)).toBe(1);
    expect(heatLevel(3, 8)).toBe(2);
    expect(heatLevel(6, 8)).toBe(3);
    expect(heatLevel(8, 8)).toBe(4);
  });

  it('does not call a light month "full"', () => {
    const peak = Math.max(HEAT_MIN_PEAK, 2);
    expect(heatLevel(2, peak)).toBe(2);
    expect(heatLevel(1, peak)).toBe(1);
  });
});
