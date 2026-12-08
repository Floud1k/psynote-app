import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { HouseholdExpense, HouseholdExpenseRequest, HouseholdStats } from '@psynote/contracts';
import { useApiMutation } from '@/shared/api/mutation';
import { api } from '@/shared/api/client';

export const hk = {
  all: ['household'] as const,
  list: (month: string) => [...hk.all, 'list', month] as const,
  stats: (month?: string) => [...hk.all, 'stats', month ?? 'current'] as const,
  budget: () => [...hk.all, 'budget'] as const,
};

export const useHousehold = (month: string) =>
  useQuery({
    queryKey: hk.list(month),
    queryFn: () => api.get<HouseholdExpense[]>('/household/expenses', { month }),
  });
export const useHouseholdStats = (month?: string) =>
  useQuery({
    queryKey: hk.stats(month),
    queryFn: () => api.get<HouseholdStats>('/household/stats', month ? { month } : undefined),
  });
export const useBudget = () =>
  useQuery({
    queryKey: hk.budget(),
    queryFn: () => api.get<{ monthlyBudgetMinor: number | null }>('/household/budget'),
  });

export function useHouseholdMutations() {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: hk.all });
  return {
    add: useApiMutation(
      (b: HouseholdExpenseRequest) => api.post<HouseholdExpense>('/household/expenses', b),
      inv,
    ),
    update: useApiMutation((a: { id: string } & HouseholdExpenseRequest) => {
      const { id, ...b } = a;
      return api.patch<HouseholdExpense>(`/household/expenses/${id}`, b);
    }, inv),
    remove: useApiMutation((id: string) => api.delete(`/household/expenses/${id}`), inv),
    setBudget: useApiMutation(
      (monthlyBudgetMinor: number | null) => api.put('/household/budget', { monthlyBudgetMinor }),
      inv,
    ),
  };
}
