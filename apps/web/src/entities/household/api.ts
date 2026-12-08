import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { HouseholdExpense, HouseholdExpenseRequest, HouseholdStats } from '@psynote/contracts';
import { api } from '@/shared/api/client';

export const hk = {
  all: ['household'] as const,
  list: (month: string) => [...hk.all, 'list', month] as const,
  stats: (month?: string) => [...hk.all, 'stats', month ?? 'current'] as const,
  budget: () => [...hk.all, 'budget'] as const,
};

export const useHousehold = (month: string) =>
  useQuery({ queryKey: hk.list(month), queryFn: () => api.get<HouseholdExpense[]>('/household/expenses', { month }) });
export const useHouseholdStats = (month?: string) =>
  useQuery({ queryKey: hk.stats(month), queryFn: () => api.get<HouseholdStats>('/household/stats', month ? { month } : undefined) });
export const useBudget = () =>
  useQuery({ queryKey: hk.budget(), queryFn: () => api.get<{ monthlyBudgetMinor: number | null }>('/household/budget') });

export function useHouseholdMutations() {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: hk.all });
  const m = <A, R>(fn: (a: A) => Promise<R>) => useMutation({ mutationFn: fn, onSuccess: inv });
  return {
    add: m((b: HouseholdExpenseRequest) => api.post<HouseholdExpense>('/household/expenses', b)),
    update: m((a: { id: string } & HouseholdExpenseRequest) => {
      const { id, ...b } = a;
      return api.patch<HouseholdExpense>(`/household/expenses/${id}`, b);
    }),
    remove: m((id: string) => api.delete(`/household/expenses/${id}`)),
    setBudget: m((monthlyBudgetMinor: number | null) => api.put('/household/budget', { monthlyBudgetMinor })),
  };
}
