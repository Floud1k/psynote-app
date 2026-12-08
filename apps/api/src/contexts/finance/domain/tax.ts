import { invariant } from '../../../shared-kernel/domain/domain-error.js';
import { shiftMonth } from '../../../shared-kernel/domain/local-date.js';

export type TaxBase = 'income' | 'profit';

export interface TaxSettings {
  /** Percent, e.g. 5 or 5.5. */
  rate: number;
  base: TaxBase;
}

export const DEFAULT_TAX: TaxSettings = { rate: 5, base: 'income' };

export function validateTax(s: TaxSettings): TaxSettings {
  invariant(Number.isFinite(s.rate) && s.rate >= 0 && s.rate <= 100, 'Ставка налога от 0 до 100%');
  return { rate: Math.round(s.rate * 100) / 100, base: s.base };
}

/**
 * Legacy formula: tax = round(base × rate) / 100 in major units, where base is income or
 * max(0, income − expenses). In minor units that is round(baseMinor × rate / 100).
 */
export function computeTaxMinor(incomeMinor: number, expensesMinor: number, s: TaxSettings): number {
  const base = s.base === 'income' ? incomeMinor : Math.max(0, incomeMinor - expensesMinor);
  return Math.round((base / 100) * s.rate);
}

export type ReportPeriod = 'q0' | 'q1' | 'y0' | 'y1';

/** Months of a report period relative to the current month, like the legacy RPER. */
export function reportMonths(period: ReportPeriod, currentMonth: string): { name: string; months: string[] } {
  const year = +currentMonth.slice(0, 4);
  const m0 = +currentMonth.slice(5, 7) - 1;
  const qStart = Math.floor(m0 / 3) * 3;
  const first = `${year}-01`;
  const monthAt = (offset: number) => shiftMonth(first, offset);
  switch (period) {
    case 'q0':
      return { name: `${qStart / 3 + 1} кв. ${year}`, months: [0, 1, 2].map((i) => monthAt(qStart + i)) };
    case 'q1': {
      const q = ((qStart / 3 + 3) % 4) + 1;
      return { name: `${q} кв. ${qStart === 0 ? year - 1 : year}`, months: [0, 1, 2].map((i) => monthAt(qStart - 3 + i)) };
    }
    case 'y0':
      return { name: `${year} год`, months: Array.from({ length: 12 }, (_, i) => monthAt(i)) };
    case 'y1':
      return { name: `${year - 1} год`, months: Array.from({ length: 12 }, (_, i) => monthAt(i - 12)) };
  }
}
