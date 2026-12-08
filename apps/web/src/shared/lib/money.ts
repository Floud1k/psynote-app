import { formatMoney as fmt } from '@psynote/contracts';

/** 8050 → "80,5 BYN". */
export function formatMoney(minor: number | null | undefined, currency = 'BYN'): string {
  return fmt(minor ?? 0, currency);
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
