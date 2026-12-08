import { describe, expect, it } from 'vitest';
import { convertWallTime, currencyForTimezone, isValidTimeZone, tzLabel, tzOffsetLabel } from './timezones';
import { copyrightText } from '@/pages/legal/Copyright';

describe('convertWallTime', () => {
  it('converts between fixed-offset zones', () => {
    expect(convertWallTime('2026-12-08', '17:00', 'Europe/Minsk', 'Asia/Almaty')).toEqual({
      date: '2026-12-08',
      time: '19:00',
    });
    expect(convertWallTime('2026-12-08', '17:00', 'Europe/Minsk', 'Europe/Minsk')).toEqual({
      date: '2026-12-08',
      time: '17:00',
    });
  });
  it('handles DST on either side', () => {
    // Warsaw is UTC+1 in winter, UTC+2 in summer; Minsk is UTC+3 all year.
    expect(convertWallTime('2026-12-08', '12:00', 'Europe/Minsk', 'Europe/Warsaw').time).toBe('10:00');
    expect(convertWallTime('2026-07-08', '12:00', 'Europe/Minsk', 'Europe/Warsaw').time).toBe('11:00');
    expect(convertWallTime('2026-07-08', '11:00', 'Europe/Warsaw', 'America/New_York').time).toBe('05:00');
  });
  it('shifts the date across midnight', () => {
    expect(convertWallTime('2026-12-08', '23:30', 'Europe/Minsk', 'Asia/Tokyo')).toEqual({
      date: '2026-12-09',
      time: '05:30',
    });
    expect(convertWallTime('2026-12-08', '01:00', 'Europe/Minsk', 'America/New_York')).toEqual({
      date: '2026-12-07',
      time: '17:00',
    });
  });
});

describe('time zone helpers', () => {
  it('labels zones with their offset', () => {
    const winter = new Date('2026-12-08T12:00:00Z');
    expect(tzOffsetLabel('Europe/Minsk', winter)).toBe('UTC+3');
    expect(tzOffsetLabel('UTC', winter)).toBe('UTC');
    expect(tzOffsetLabel('Asia/Kolkata', winter)).toBe('UTC+5:30');
    expect(tzOffsetLabel('America/New_York', winter)).toBe('UTC−5');
    expect(tzLabel('Europe/Minsk', winter)).toBe('Минск · UTC+3');
    expect(tzLabel('America/Sao_Paulo', winter)).toBe('Sao Paulo · UTC−3');
  });
  it('validates zones', () => {
    expect(isValidTimeZone('Europe/Kyiv')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone(null)).toBe(false);
  });
  it('picks a default currency for the onboarding', () => {
    expect(currencyForTimezone('Europe/Minsk')).toBe('BYN');
    expect(currencyForTimezone('Europe/Moscow')).toBe('RUB');
    expect(currencyForTimezone('Asia/Novosibirsk')).toBe('RUB');
    expect(currencyForTimezone('Europe/Kyiv')).toBe('UAH');
    expect(currencyForTimezone('Asia/Almaty')).toBe('KZT');
    expect(currencyForTimezone('Asia/Tbilisi')).toBe('GEL');
    expect(currencyForTimezone('Asia/Yerevan')).toBe('AMD');
    expect(currencyForTimezone('Europe/Warsaw')).toBe('PLN');
    expect(currencyForTimezone('Europe/Berlin')).toBe('EUR');
    expect(currencyForTimezone('America/New_York')).toBe('USD');
    expect(currencyForTimezone('Asia/Tokyo')).toBe('BYN');
  });
});

describe('copyright', () => {
  it('shows the year range up to the current year', () => {
    expect(copyrightText(new Date('2026-12-08'))).toBe('© 2025–2026 PsyNote · Lets Improove');
    expect(copyrightText(new Date('2025-06-01'))).toBe('© 2025 PsyNote · Lets Improove');
  });
});
