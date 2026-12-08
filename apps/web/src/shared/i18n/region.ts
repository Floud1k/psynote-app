import { LANGUAGES, type Lang } from './languages';

/** Time zones treated as Belarus / Russia. */
export const BY_RU_ZONES: ReadonlySet<string> = new Set([
  'Europe/Minsk',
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
]);

export function isByRuTimeZone(tz: string | null | undefined): boolean {
  return !!tz && BY_RU_ZONES.has(tz);
}

/** Languages to offer in the picker: Ukrainian is not offered in BY/RU (unless already chosen). */
export function offeredLanguages(tz: string | null | undefined, current: Lang): typeof LANGUAGES {
  if (!isByRuTimeZone(tz)) return LANGUAGES;
  return LANGUAGES.filter((l) => l.code !== 'uk' || current === 'uk');
}

/** The device's time zone (guests), or null. */
export function deviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}
