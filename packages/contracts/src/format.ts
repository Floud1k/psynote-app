/** Formatting helpers shared by the API (CSV) and the web app. */

export const MONTHS_NOM = [
  'январь', 'февраль', 'март', 'апрель', 'май', 'июнь',
  'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь',
];
export const MONTHS_GEN = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];
export const WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

/** Russian plural form: plural(5, ['сессия', 'сессии', 'сессий']). */
export function plural(n: number, forms: readonly [string, string, string]): string {
  const a = Math.abs(n) % 10;
  const b = Math.abs(n) % 100;
  if (b >= 11 && b <= 14) return forms[2];
  if (a === 1) return forms[0];
  if (a >= 2 && a <= 4) return forms[1];
  return forms[2];
}

/** Minor units -> major number (2 decimals). */
export const toMajor = (minor: number): number => Math.round(minor) / 100;

/** Major (possibly "5,5" string) -> minor units; invalid or negative -> 0 (legacy `num`). */
export function toMinor(v: unknown): number {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
}

/** Legacy number parser: "5,5" -> 5.5, invalid or ≤0 -> 0. */
export function parseLooseNumber(v: unknown): number {
  const n = parseFloat(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** 12345 -> "123,45" (CSV decimal comma, always two digits). */
export function minorToCsv(minor: number): string {
  return (Math.round(minor) / 100).toFixed(2).replace('.', ',');
}

/** 1234500 -> "12 345" / 12345 -> "123,45" — ru-RU, up to 2 fraction digits. */
export function formatMoney(minor: number, currency = 'BYN'): string {
  const s = toMajor(minor).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
  return currency ? `${s} ${currency}` : s;
}

export function monthName(monthKey: string, capitalize = false): string {
  const m = MONTHS_NOM[+monthKey.slice(5, 7) - 1] ?? '';
  return capitalize ? m.charAt(0).toUpperCase() + m.slice(1) : m;
}
