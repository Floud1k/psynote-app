import { currentLocale, tx } from '@/shared/i18n';
import { plural } from '@/shared/lib/plural';

/** 1500 EUR → "15 €" / "€15", 250 → "2,50 €", by the UI language. */
export function price(minor: number, currency: string): string {
  return new Intl.NumberFormat(currentLocale(), {
    style: 'currency',
    currency,
    minimumFractionDigits: minor % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

/** Shown name of a plan, in the UI language (admin titles are internal and Russian). */
export function planName(months: number): string {
  if (months === 1) return tx('Помесячно');
  if (months === 12) return tx('На год');
  return tx('На {{v0}}', { v0: `${months} ${plural(months, ['месяц', 'месяца', 'месяцев'])}` });
}

/** "в месяц" / "за 6 месяцев" / "в год". */
export function periodLabel(months: number): string {
  if (months === 1) return tx('в месяц');
  if (months === 12) return tx('в год');
  return tx('за {{v0}}', { v0: `${months} ${plural(months, ['месяц', 'месяца', 'месяцев'])}` });
}
