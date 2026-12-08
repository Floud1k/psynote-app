import { describe, expect, it } from 'vitest';
import { isSnowSeason } from './Snowfall';

describe('snow season', () => {
  it('runs from 1 December to 15 January', () => {
    expect(isSnowSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isSnowSeason(new Date(2026, 11, 31))).toBe(true);
    expect(isSnowSeason(new Date(2027, 0, 15))).toBe(true);
    expect(isSnowSeason(new Date(2027, 0, 16))).toBe(false);
    expect(isSnowSeason(new Date(2026, 10, 30))).toBe(false);
    expect(isSnowSeason(new Date(2026, 6, 1))).toBe(false);
  });
});
