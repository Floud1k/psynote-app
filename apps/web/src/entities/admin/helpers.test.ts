import { describe, expect, it } from 'vitest';
import {
  activeFilterCount,
  bynToMinor,
  EMPTY_USER_FILTERS,
  minorToByn,
  removeTag,
  setTag,
  slugify,
  sortedTags,
  subscriptionText,
  subscriptionTone,
  usersQuery,
} from './helpers';

describe('subscription badge', () => {
  it('maps states to tones', () => {
    expect(subscriptionTone('active')).toBe('success');
    expect(subscriptionTone('trial')).toBe('info');
    expect(subscriptionTone('expiring')).toBe('warning');
    expect(subscriptionTone('expired')).toBe('danger');
    expect(subscriptionTone(null)).toBe('neutral');
  });
  it('describes the subscription', () => {
    const base = { kind: 'trial' as const, planKey: null, startsAt: '', expiresAt: '' };
    expect(subscriptionText({ ...base, state: 'trial', daysLeft: 5 })).toBe('Пробный · 5 дн.');
    expect(subscriptionText({ ...base, state: 'expired', daysLeft: 0 })).toBe('Истекла');
    expect(subscriptionText(null)).toBe('Нет подписки');
  });
});

describe('users filters → query', () => {
  it('omits empty values and trims search', () => {
    expect(usersQuery(EMPTY_USER_FILTERS, 1, 20, '-createdAt')).toEqual({
      page: 1,
      pageSize: 20,
      sort: '-createdAt',
    });
    expect(
      usersQuery({ q: '  anna ', role: 'user', status: 'blocked', subscription: 'expired' }, 2, 50, 'email'),
    ).toEqual({
      page: 2,
      pageSize: 50,
      sort: 'email',
      q: 'anna',
      role: 'user',
      status: 'blocked',
      subscription: 'expired',
    });
    expect(activeFilterCount({ q: ' ', role: 'admin', status: '', subscription: 'trial' })).toBe(2);
  });
});

describe('plan price BYN ↔ minor', () => {
  it('parses decimal comma and dot', () => {
    expect(bynToMinor('80')).toBe(8000);
    expect(bynToMinor('80,5')).toBe(8050);
    expect(bynToMinor(' 1 000.25 ')).toBe(100025);
    expect(bynToMinor('80,555')).toBeNull();
    expect(bynToMinor('abc')).toBeNull();
    expect(bynToMinor('-5')).toBeNull();
  });
  it('formats back', () => {
    expect(minorToByn(8000)).toBe('80');
    expect(minorToByn(8050)).toBe('80,50');
    expect(bynToMinor(minorToByn(12345))).toBe(12345);
  });
});

describe('technique tags editor state', () => {
  it('sets, clamps and removes weights', () => {
    let t = setTag({}, 'panic', 3);
    t = setTag(t, 'anxiety', 2);
    t = setTag(t, 'sleep', 2);
    expect(sortedTags(t)).toEqual([
      ['panic', 3],
      ['anxiety', 2],
      ['sleep', 2],
    ]);
    expect(setTag(t, 'panic', 0)).not.toHaveProperty('panic');
    expect(setTag(t, 'panic', 4)).not.toHaveProperty('panic');
    expect(removeTag(t, 'sleep')).toEqual({ panic: 3, anxiety: 2 });
    expect(t).toHaveProperty('sleep'); // immutable
  });
  it('slugifies Cyrillic titles', () => {
    expect(slugify('Заземление «5-4-3-2-1»')).toBe('zazemlenie-5-4-3-2-1');
    expect(slugify('  Щит и меч!  ')).toBe('schit-i-mech');
  });
});
