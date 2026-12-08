import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CatalogMeta,
  LibraryView,
  ModalityView,
  SessionDetail,
  SimilarTechnique,
  TechniqueFields,
  TechniqueListItem,
  TechniqueNote,
  TechniqueView,
} from '@psynote/contracts';
import { api } from '@/shared/api/client';
import { useApiMutation } from '@/shared/api/mutation';
import { mergePicked, techniqueParams, type TechniqueFilters } from './lib';

export const ck = {
  all: ['catalog'] as const,
  meta: () => [...ck.all, 'meta'] as const,
  list: (p: Record<string, string>) => [...ck.all, 'list', p] as const,
  one: (slug: string) => [...ck.all, 'one', slug] as const,
  similar: (slug: string) => [...ck.all, 'similar', slug] as const,
  modalities: () => [...ck.all, 'modalities'] as const,
  modality: (key: string) => [...ck.all, 'modality', key] as const,
  library: () => [...ck.all, 'library'] as const,
  notes: (slug?: string) => [...ck.all, 'notes', slug ?? 'all'] as const,
};

export const useCatalogMeta = () =>
  useQuery({
    queryKey: ck.meta(),
    queryFn: () => api.get<CatalogMeta>('/catalog/meta'),
    staleTime: 5 * 60_000,
  });

export function useTechniques(f: TechniqueFilters, enabled = true) {
  const params = techniqueParams(f);
  return useQuery({
    queryKey: ck.list(params),
    queryFn: () => api.get<TechniqueListItem[]>('/catalog/techniques', params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export const useTechnique = (slug: string) =>
  useQuery({
    queryKey: ck.one(slug),
    queryFn: () => api.get<TechniqueView>(`/catalog/techniques/${slug}`),
    enabled: !!slug,
  });
export const useSimilar = (slug: string) =>
  useQuery({
    queryKey: ck.similar(slug),
    queryFn: () => api.get<SimilarTechnique[]>(`/catalog/techniques/${slug}/similar`),
    enabled: !!slug,
  });
export const useModalities = () =>
  useQuery({
    queryKey: ck.modalities(),
    queryFn: () => api.get<ModalityView[]>('/catalog/modalities'),
    staleTime: 5 * 60_000,
  });
export const useModality = (key: string) =>
  useQuery({
    queryKey: ck.modality(key),
    queryFn: () => api.get<ModalityView>(`/catalog/modalities/${key}`),
  });
export const useLibrary = () =>
  useQuery({ queryKey: ck.library(), queryFn: () => api.get<LibraryView>('/library') });
export const useTechniqueNotes = (slug?: string) =>
  useQuery({
    queryKey: ck.notes(slug),
    queryFn: () => api.get<TechniqueNote[]>(slug ? `/library/techniques/${slug}/notes` : '/library/notes'),
  });

export function useLibraryMutations() {
  const qc = useQueryClient();
  const inv = () => qc.invalidateQueries({ queryKey: ck.all });
  return {
    favorite: useApiMutation(
      (a: { slug: string; on: boolean }) =>
        a.on ? api.put(`/library/favorites/${a.slug}`) : api.delete(`/library/favorites/${a.slug}`),
      inv,
    ),
    addNote: useApiMutation(
      (a: { slug: string; text: string }) =>
        api.post<TechniqueNote>(`/library/techniques/${a.slug}/notes`, { text: a.text }),
      inv,
    ),
    removeNote: useApiMutation((id: string) => api.delete(`/library/notes/${id}`), inv),
    createCustom: useApiMutation((f: TechniqueFields) => api.post<TechniqueView>('/library/custom', f), inv),
    updateCustom: useApiMutation(
      (a: { slug: string; fields: TechniqueFields }) =>
        api.patch<TechniqueView>(`/library/custom/${a.slug}`, a.fields),
      inv,
    ),
    removeCustom: useApiMutation((slug: string) => api.delete(`/library/custom/${slug}`), inv),
    setOverride: useApiMutation(
      (a: { slug: string; fields: TechniqueFields }) =>
        api.put<TechniqueView>(`/library/overrides/${a.slug}`, a.fields),
      inv,
    ),
    resetOverride: useApiMutation(
      (slug: string) => api.delete<TechniqueView>(`/library/overrides/${slug}`),
      inv,
    ),
  };
}

/** Remembers a viewed technique (recents); silent on failure. */
export function useTouchRecent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slug: string) => api.post(`/library/recents/${slug}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ck.library() }),
    meta: { silent: true },
  });
}

/** Adds a technique to a session (pick mode). */
export function usePickForSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: { sessionId: string; slug: string; title: string }) => {
      const s = await api.get<SessionDetail>(`/sessions/${a.sessionId}`);
      return api.put<SessionDetail>(`/sessions/${a.sessionId}/techniques`, {
        techniques: mergePicked(s.techniques, a),
      });
    },
    onSuccess: (data) => {
      qc.setQueryData(['practice', 'session', data.id], data);
      return qc.invalidateQueries({ queryKey: ['practice'] });
    },
  });
}
