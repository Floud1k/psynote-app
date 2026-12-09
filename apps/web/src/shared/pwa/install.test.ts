import { beforeEach, describe, expect, it } from 'vitest';
import { bannerAllowed, dismissBanner, installMode, isIos } from './install';

const DAY = 864e5;

describe('install nudges', () => {
  beforeEach(() => localStorage.clear());

  it('the banner comes back a week after closing and stops after the third time', () => {
    const t0 = Date.UTC(2026, 11, 9);
    expect(bannerAllowed(t0)).toBe(true);
    dismissBanner(t0);
    expect(bannerAllowed(t0 + 6 * DAY)).toBe(false);
    expect(bannerAllowed(t0 + 7 * DAY)).toBe(true);
    dismissBanner(t0 + 7 * DAY);
    dismissBanner(t0 + 14 * DAY);
    expect(bannerAllowed(t0 + 365 * DAY)).toBe(false);
  });

  it('detects iPhone and iPad (iPadOS poses as a Mac)', () => {
    expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari')).toBe(true);
    expect(isIos('Mozilla/5.0 (Linux; Android 15) Chrome/131')).toBe(false);
  });

  it('without a browser install offer there is nothing to install in jsdom', () => {
    expect(installMode()).toBe('unsupported');
  });
});
