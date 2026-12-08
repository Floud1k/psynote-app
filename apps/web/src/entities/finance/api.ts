import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  Expense,
  ExpenseRequest,
  MonthOverview,
  ReportPeriod,
  TaxReport,
  TaxSettings,
  TechniqueEffectiveness,
  TimeStats,
} from '@psynote/contracts';
import { useApiMutation } from '@/shared/api/mutation';
import { api, http } from '@/shared/api/client';

export const fk = {
  all: ['finance'] as const,
  overview: (month?: string) => [...fk.all, 'overview', month ?? 'current'] as const,
  expenses: (month: string) => [...fk.all, 'expenses', month] as const,
  tax: () => [...fk.all, 'tax'] as const,
  report: (p: ReportPeriod) => [...fk.all, 'report', p] as const,
  time: () => [...fk.all, 'time'] as const,
  techniques: () => [...fk.all, 'techniques'] as const,
};

export const useOverview = (month?: string) =>
  useQuery({
    queryKey: fk.overview(month),
    queryFn: () => api.get<MonthOverview>('/finance/overview', month ? { month } : undefined),
    placeholderData: (p) => p,
  });
export const useTaxSettings = () =>
  useQuery({ queryKey: fk.tax(), queryFn: () => api.get<TaxSettings>('/finance/tax-settings') });
export const useTaxReport = (period: ReportPeriod) =>
  useQuery({
    queryKey: fk.report(period),
    queryFn: () => api.get<TaxReport>('/finance/tax-report', { period }),
  });
export const useTimeStats = () =>
  useQuery({ queryKey: fk.time(), queryFn: () => api.get<TimeStats>('/insights/time') });
export const useTechniqueStats = () =>
  useQuery({
    queryKey: fk.techniques(),
    queryFn: () => api.get<TechniqueEffectiveness>('/insights/techniques'),
  });

export function useFinanceMutations() {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: fk.all });
  return {
    addExpense: useApiMutation((b: ExpenseRequest) => api.post<Expense>('/finance/expenses', b), inv),
    updateExpense: useApiMutation((a: { id: string; name?: string; amountMinor?: number }) => {
      const { id, ...patch } = a;
      return api.patch<Expense>(`/finance/expenses/${id}`, patch);
    }, inv),
    removeExpense: useApiMutation((id: string) => api.delete(`/finance/expenses/${id}`), inv),
    copyExpenses: useApiMutation(
      (b: { from: string; to: string }) => api.post<Expense[]>('/finance/expenses/copy', b),
      inv,
    ),
    saveTax: useApiMutation((b: TaxSettings) => api.put<TaxSettings>('/finance/tax-settings', b), inv),
  };
}

const CSV_NAMES: Record<ReportPeriod, string> = { q0: 'kvartal', q1: 'pr-kvartal', y0: 'god', y1: 'pr-god' };

/** Downloads the CSV report with the bearer token (a plain link would lack it). */
export async function downloadTaxCsv(period: ReportPeriod): Promise<void> {
  const res = await http.get<Blob>('/finance/tax-report', {
    params: { period, format: 'csv' },
    responseType: 'blob',
  });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = `psynote-otchet-${CSV_NAMES[period]}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
