import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AnalyticsChannels,
  AnalyticsFeatures,
  AnalyticsFriction,
  AnalyticsFunnel,
  AnalyticsOverview,
  AnalyticsRevenue,
  MarketingSpend,
  MarketingSpendInput,
  UserAnalytics,
  AdminConcept,
  AdminCreateUserRequest,
  AdminFormat,
  AdminModality,
  AdminOverview,
  AdminTechnique,
  AdminTechniqueRequest,
  AdminTechniqueUpdate,
  AdminUpdateUserRequest,
  AdminUser,
  AdminUserStats,
  AuditEntry,
  ImpersonateResponse,
  Page,
  AdminPlan,
  Plan,
  SearchLabResponse,
  SetSubscriptionRequest,
  SubscriptionHistoryItem,
  SubscriptionView,
} from '@psynote/contracts';
import type { z } from 'zod';
import { api } from '@/shared/api/client';

export const adminKeys = {
  users: (params: object) => ['admin', 'users', params] as const,
  user: (id: string) => ['admin', 'user', id] as const,
  userStats: (id: string) => ['admin', 'user', id, 'stats'] as const,
  userSub: (id: string) => ['admin', 'user', id, 'subscription'] as const,
  userSubHistory: (id: string) => ['admin', 'user', id, 'subscription', 'history'] as const,
  plans: ['admin', 'plans'] as const,
  audit: (params: object) => ['admin', 'audit', params] as const,
  overview: ['admin', 'overview'] as const,
  techniques: ['admin', 'catalog', 'techniques'] as const,
  technique: (id: string) => ['admin', 'catalog', 'technique', id] as const,
  vocabulary: ['admin', 'catalog', 'vocabulary'] as const,
  searchLab: (q: string) => ['admin', 'catalog', 'search-lab', q] as const,
};

export interface Vocabulary {
  modalities: AdminModality[];
  concepts: AdminConcept[];
  formats: AdminFormat[];
}

/* ───── users ───── */

export function useAdminUsers(params: Record<string, string | number>) {
  return useQuery({
    queryKey: adminKeys.users(params),
    queryFn: () => api.get<Page<AdminUser>>('/admin/users', params),
    placeholderData: keepPreviousData,
  });
}

export function useAdminUser(id: string) {
  return useQuery({ queryKey: adminKeys.user(id), queryFn: () => api.get<AdminUser>(`/admin/users/${id}`) });
}

export function useAdminUserStats(id: string) {
  return useQuery({
    queryKey: adminKeys.userStats(id),
    queryFn: () => api.get<AdminUserStats>(`/admin/users/${id}/stats`),
  });
}

function useInvalidateUsers() {
  const qc = useQueryClient();
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    if (id) void qc.invalidateQueries({ queryKey: ['admin', 'user', id] });
    void qc.invalidateQueries({ queryKey: ['admin', 'audit'] });
  };
}

export function useCreateUser() {
  const inv = useInvalidateUsers();
  return useMutation({
    mutationFn: (body: AdminCreateUserRequest) => api.post<AdminUser>('/admin/users', body),
    onSuccess: () => inv(),
  });
}

export function useUpdateUser(id: string) {
  const inv = useInvalidateUsers();
  return useMutation({
    mutationFn: (body: AdminUpdateUserRequest) => api.patch<AdminUser>(`/admin/users/${id}`, body),
    onSuccess: () => inv(id),
  });
}

export function useSetBlocked() {
  const inv = useInvalidateUsers();
  return useMutation({
    mutationFn: ({ id, blocked }: { id: string; blocked: boolean }) =>
      api.post<AdminUser>(`/admin/users/${id}/${blocked ? 'block' : 'unblock'}`),
    onSuccess: (_d, v) => inv(v.id),
  });
}

export function useResetPassword(id: string) {
  const inv = useInvalidateUsers();
  return useMutation({
    mutationFn: (password: string) =>
      api.post<{ ok: true }>(`/admin/users/${id}/reset-password`, { password }),
    onSuccess: () => inv(id),
  });
}

export function useImpersonate() {
  return useMutation({
    mutationFn: (id: string) =>
      api.post<z.infer<typeof ImpersonateResponse>>(`/admin/users/${id}/impersonate`),
  });
}

export function useDeleteUser() {
  const inv = useInvalidateUsers();
  return useMutation({
    mutationFn: ({ id, confirmEmail }: { id: string; confirmEmail: string }) =>
      api.delete<{ ok: true }>(`/admin/users/${id}`, { confirmEmail }),
    onSuccess: () => inv(),
  });
}

/* ───── subscriptions & plans ───── */

export function useUserSubscription(id: string) {
  return useQuery({
    queryKey: adminKeys.userSub(id),
    queryFn: () => api.get<SubscriptionView | null>(`/admin/users/${id}/subscription`),
  });
}

export function useSubscriptionHistory(id: string) {
  return useQuery({
    queryKey: adminKeys.userSubHistory(id),
    queryFn: () => api.get<SubscriptionHistoryItem[]>(`/admin/users/${id}/subscription/history`),
  });
}

function useInvalidateSub(id: string) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'user', id] });
    void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    void qc.invalidateQueries({ queryKey: ['admin', 'audit'] });
  };
}

export function useExtendSubscription(id: string) {
  const inv = useInvalidateSub(id);
  return useMutation({
    mutationFn: (body: { planKey: string; note: string }) =>
      api.post<SubscriptionView>(`/admin/users/${id}/subscription/extend`, body),
    onSuccess: inv,
  });
}

export function useSetSubscription(id: string) {
  const inv = useInvalidateSub(id);
  return useMutation({
    mutationFn: (body: SetSubscriptionRequest) =>
      api.put<SubscriptionView>(`/admin/users/${id}/subscription`, body),
    onSuccess: inv,
  });
}

export function usePlans() {
  return useQuery({ queryKey: adminKeys.plans, queryFn: () => api.get<AdminPlan[]>('/admin/plans') });
}

export function useSavePlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ plan, isNew }: { plan: Plan; isNew: boolean }) =>
      isNew ? api.post<Plan>('/admin/plans', plan) : api.patch<Plan>(`/admin/plans/${plan.key}`, plan),
    onSuccess: () => void qc.invalidateQueries({ queryKey: adminKeys.plans }),
  });
}

/** Push every plan and the trial fee to the Stripe catalog again. */
export function useSyncPlansWithStripe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<AdminPlan[]>('/admin/plans/stripe-sync'),
    onSuccess: (plans) => qc.setQueryData(adminKeys.plans, plans),
  });
}

/* ───── audit & stats ───── */

export function useAudit(params: Record<string, string | number>) {
  return useQuery({
    queryKey: adminKeys.audit(params),
    queryFn: () => api.get<Page<AuditEntry>>('/admin/audit', params),
    placeholderData: keepPreviousData,
  });
}

export function useOverview() {
  return useQuery({
    queryKey: adminKeys.overview,
    queryFn: () => api.get<AdminOverview>('/admin/stats/overview'),
  });
}

/* ───── catalog ───── */

export function useAdminTechniques() {
  return useQuery({
    queryKey: adminKeys.techniques,
    queryFn: () => api.get<AdminTechnique[]>('/admin/catalog/techniques'),
  });
}

export function useAdminTechnique(id: string | undefined) {
  return useQuery({
    queryKey: adminKeys.technique(id ?? 'new'),
    queryFn: () => api.get<AdminTechnique>(`/admin/catalog/techniques/${id}`),
    enabled: Boolean(id),
  });
}

function useInvalidateCatalog() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: ['admin', 'catalog'] });
}

export function useCreateTechnique() {
  const inv = useInvalidateCatalog();
  return useMutation({
    mutationFn: (body: AdminTechniqueRequest) => api.post<AdminTechnique>('/admin/catalog/techniques', body),
    onSuccess: inv,
  });
}

export function useUpdateTechnique(id: string) {
  const inv = useInvalidateCatalog();
  return useMutation({
    mutationFn: (body: AdminTechniqueUpdate) =>
      api.patch<AdminTechnique>(`/admin/catalog/techniques/${id}`, body),
    onSuccess: inv,
  });
}

export function useArchiveTechnique() {
  const inv = useInvalidateCatalog();
  return useMutation({
    mutationFn: (id: string) => api.delete<AdminTechnique>(`/admin/catalog/techniques/${id}`),
    onSuccess: inv,
  });
}

export function useVocabulary() {
  return useQuery({
    queryKey: adminKeys.vocabulary,
    queryFn: () => api.get<Vocabulary>('/admin/catalog/vocabulary'),
  });
}

export type VocabKind = 'modalities' | 'concepts' | 'formats';

export function useSaveVocab<T extends { [k: string]: unknown }>(kind: VocabKind, idField: keyof T) {
  const inv = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ item, isNew }: { item: T; isNew: boolean }) =>
      isNew
        ? api.post<T>(`/admin/catalog/${kind}`, item)
        : api.put<T>(`/admin/catalog/${kind}/${encodeURIComponent(String(item[idField]))}`, item),
    onSuccess: inv,
  });
}

export function useDeleteVocab(kind: VocabKind) {
  const inv = useInvalidateCatalog();
  return useMutation({
    mutationFn: (id: string) => api.delete<{ ok: true }>(`/admin/catalog/${kind}/${encodeURIComponent(id)}`),
    onSuccess: inv,
  });
}

export function useSearchLab(q: string) {
  return useQuery({
    queryKey: adminKeys.searchLab(q),
    queryFn: () => api.get<SearchLabResponse>('/admin/catalog/search-lab', { q }),
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
  });
}

/* ───── product analytics ───── */

export type AnalyticsRangeParams = { from?: string; to?: string };

export const analyticsKeys = {
  report: (kind: string, params: object) => ['admin', 'analytics', kind, params] as const,
  user: (id: string) => ['admin', 'analytics', 'user', id] as const,
  spend: ['admin', 'analytics', 'spend'] as const,
};

const rangeQuery = <T>(kind: string, params: AnalyticsRangeParams & Record<string, string | undefined>) =>
  ({
    queryKey: analyticsKeys.report(kind, params),
    queryFn: () => api.get<T>(`/admin/analytics/${kind}`, params),
    placeholderData: keepPreviousData,
  }) as const;

export const useAnalyticsOverview = (p: AnalyticsRangeParams) =>
  useQuery(rangeQuery<AnalyticsOverview>('overview', p));
export const useAnalyticsFeatures = (p: AnalyticsRangeParams) =>
  useQuery(rangeQuery<AnalyticsFeatures>('features', p));
export const useAnalyticsFriction = (p: AnalyticsRangeParams) =>
  useQuery(rangeQuery<AnalyticsFriction>('friction', p));
export const useAnalyticsFunnel = (p: AnalyticsRangeParams) =>
  useQuery(rangeQuery<AnalyticsFunnel>('funnel', p));
export const useAnalyticsChannels = (p: AnalyticsRangeParams & { by: 'source' | 'campaign' }) =>
  useQuery(rangeQuery<AnalyticsChannels>('channels', p));
export const useAnalyticsRevenue = () => useQuery(rangeQuery<AnalyticsRevenue>('revenue', {}));

export function useUserAnalytics(id: string) {
  return useQuery({
    queryKey: analyticsKeys.user(id),
    queryFn: () => api.get<UserAnalytics>(`/admin/analytics/users/${id}`),
  });
}

export function useMarketingSpend() {
  return useQuery({
    queryKey: analyticsKeys.spend,
    queryFn: () => api.get<MarketingSpend[]>('/admin/analytics/spend'),
  });
}

export function useSaveSpend() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: MarketingSpendInput & { id?: string }) =>
      id
        ? api.put<MarketingSpend>(`/admin/analytics/spend/${id}`, body)
        : api.post<MarketingSpend>('/admin/analytics/spend', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'analytics'] }),
  });
}

export function useDeleteSpend() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/admin/analytics/spend/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'analytics'] }),
  });
}

export function useBackfillPayments() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ invoices: number }>('/admin/payments/backfill'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'analytics'] }),
  });
}
