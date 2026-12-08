import { currentLocale, tx } from '@/shared/i18n';

let displayCurrency = 'BYN';

/** The user's currency (from settings) used when a call does not name one. */
export function setDisplayCurrency(code: string | null | undefined): void {
  if (code && /^[A-Z]{3}$/.test(code)) displayCurrency = code;
}

export function getDisplayCurrency(): string {
  return displayCurrency;
}

/** 8050 → "80,5 BYN" (number format of the UI language, ISO code after it). */
export function formatMoney(minor: number | null | undefined, currency?: string): string {
  const n = new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 2 }).format((minor ?? 0) / 100);
  const code = currency ?? displayCurrency;
  return code ? `${n} ${code}` : n;
}

/** User input "80", "80,5", "80.50", "1 200" → minor units; invalid → null. */
export function parseMoney(input: string): number | null {
  const s = input.replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

/** Minor units → editable string: 8050 → "80,5", 8000 → "80". */
export function moneyInput(minor: number | null | undefined): string {
  if (minor == null) return '';
  return (minor / 100).toLocaleString('ru-RU', { maximumFractionDigits: 2, useGrouping: false });
}

/** Field label with the user's currency: withCurrency('Цена') → "Цена, BYN". */
export function withCurrency(label: string): string {
  return `${tx(label)}, ${displayCurrency}`;
}
