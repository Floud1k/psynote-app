import { tx } from '@/shared/i18n';

/** Zones most of our users and their clients live in; listed first in pickers. */
export const POPULAR_ZONES = [
  'Europe/Minsk',
  'Europe/Moscow',
  'Europe/Kyiv',
  'Europe/Warsaw',
  'Europe/Vilnius',
  'Europe/Riga',
  'Asia/Almaty',
  'Asia/Tashkent',
  'Asia/Tbilisi',
  'Asia/Yerevan',
  'Europe/Berlin',
  'Europe/London',
  'Asia/Dubai',
  'America/New_York',
] as const;

/** City names (Russian source keys, translated by tx()). */
export const CITY: Record<string, string> = {
  'Europe/Minsk': tx('Минск'),
  'Europe/Moscow': tx('Москва'),
  'Europe/Kyiv': tx('Киев'),
  'Europe/Kiev': tx('Киев'),
  'Europe/Warsaw': tx('Варшава'),
  'Europe/Vilnius': tx('Вильнюс'),
  'Europe/Riga': tx('Рига'),
  'Asia/Almaty': tx('Алматы'),
  'Asia/Tashkent': tx('Ташкент'),
  'Asia/Tbilisi': tx('Тбилиси'),
  'Asia/Yerevan': tx('Ереван'),
  'Europe/Berlin': tx('Берлин'),
  'Europe/London': tx('Лондон'),
  'Asia/Dubai': tx('Дубай'),
  'America/New_York': tx('Нью-Йорк'),
  'Europe/Samara': tx('Самара'),
  'Asia/Yekaterinburg': tx('Екатеринбург'),
  'Asia/Novosibirsk': tx('Новосибирск'),
  'Asia/Vladivostok': tx('Владивосток'),
  'Europe/Kaliningrad': tx('Калининград'),
  UTC: 'UTC',
};

export function isValidTimeZone(tz: string | null | undefined): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** All zones the runtime knows, popular first. */
export function allTimeZones(): string[] {
  const all =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [...POPULAR_ZONES];
  const popular = POPULAR_ZONES.filter((z) => all.includes(z) || isValidTimeZone(z));
  return [...popular, ...all.filter((z) => !popular.includes(z as (typeof POPULAR_ZONES)[number]))];
}

/** "Минск" for a known zone, else the last segment of the id ("Sao Paulo"). */
export function tzCity(tz: string): string {
  const known = CITY[tz];
  if (known) return tx(known);
  return (tz.split('/').pop() ?? tz).replace(/_/g, ' ');
}

/** Offset of a zone at an instant, in minutes east of UTC. */
export function tzOffsetMinutes(tz: string, at: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
}

/** "UTC+3", "UTC−4:30", "UTC". */
export function tzOffsetLabel(tz: string, at: Date = new Date()): string {
  const m = tzOffsetMinutes(tz, at);
  if (m === 0) return 'UTC';
  const sign = m > 0 ? '+' : '−';
  const abs = Math.abs(m);
  const h = Math.floor(abs / 60);
  const mm = abs % 60;
  return `UTC${sign}${h}${mm ? `:${String(mm).padStart(2, '0')}` : ''}`;
}

/** "Минск · UTC+3". */
export function tzLabel(tz: string, at: Date = new Date()): string {
  return `${tzCity(tz)} · ${tzOffsetLabel(tz, at)}`;
}

/**
 * The same instant as a wall-clock date/time in another zone. DST-safe: the offset is taken
 * at the actual instant, refined once for wall times near a transition.
 */
export function convertWallTime(
  date: string,
  time: string,
  fromTz: string,
  toTz: string,
): { date: string; time: string } {
  if (fromTz === toTz) return { date, time };
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number];
  const [h, mi] = time.split(':').map(Number) as [number, number];
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let instant = wall - tzOffsetMinutes(fromTz, new Date(wall)) * 60_000;
  instant = wall - tzOffsetMinutes(fromTz, new Date(instant)) * 60_000;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: toTz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date(instant));
  const p = (type: string) => parts.find((x) => x.type === type)?.value ?? '00';
  return { date: `${p('year')}-${p('month')}-${p('day')}`, time: `${p('hour')}:${p('minute')}` };
}

/** Sensible currency for a time zone (used as the onboarding default). */
export function currencyForTimezone(tz: string): string {
  if (tz === 'Europe/Minsk') return 'BYN';
  if (tz === 'Europe/Kyiv' || tz === 'Europe/Kiev' || tz === 'Europe/Uzhgorod' || tz === 'Europe/Zaporozhye')
    return 'UAH';
  if (tz === 'Asia/Tbilisi') return 'GEL';
  if (tz === 'Asia/Yerevan') return 'AMD';
  if (tz === 'Europe/Warsaw') return 'PLN';
  if (/^Asia\/(Almaty|Qostanay|Aqtobe|Aqtau|Atyrau|Oral|Qyzylorda)$/.test(tz)) return 'KZT';
  const ru = [
    'Europe/Moscow',
    'Europe/Kaliningrad',
    'Europe/Samara',
    'Europe/Volgograd',
    'Europe/Saratov',
    'Europe/Ulyanovsk',
    'Europe/Astrakhan',
    'Europe/Kirov',
    'Asia/Yekaterinburg',
    'Asia/Omsk',
    'Asia/Novosibirsk',
    'Asia/Barnaul',
    'Asia/Tomsk',
    'Asia/Novokuznetsk',
    'Asia/Krasnoyarsk',
    'Asia/Irkutsk',
    'Asia/Chita',
    'Asia/Yakutsk',
    'Asia/Khandyga',
    'Asia/Vladivostok',
    'Asia/Ust-Nera',
    'Asia/Magadan',
    'Asia/Sakhalin',
    'Asia/Srednekolymsk',
    'Asia/Kamchatka',
    'Asia/Anadyr',
  ];
  if (ru.includes(tz)) return 'RUB';
  if (
    tz.startsWith('America/') &&
    /New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana|Boise/.test(tz)
  )
    return 'USD';
  if (tz.startsWith('Europe/')) return 'EUR';
  return 'BYN';
}

/** The browser's zone, if the runtime reports a valid one. */
export function browserTimeZone(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTimeZone(tz) ? tz : null;
  } catch {
    return null;
  }
}
