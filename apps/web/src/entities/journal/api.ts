import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  DayNote,
  DayNoteRequest,
  DiaryEntry,
  DiaryEntryRequest,
  SupervisionRecord,
  SupervisionRecordRequest,
  SupervisionTopic,
  SupervisionTopicPatch,
  SupervisionTopicRequest,
} from '@psynote/contracts';
import { useApiMutation } from '@/shared/api/mutation';
import { api } from '@/shared/api/client';

export const jk = {
  all: ['journal'] as const,
  diary: (month?: string) => [...jk.all, 'diary', month ?? 'all'] as const,
  dayNotes: (month: string) => [...jk.all, 'day-notes', month] as const,
  supervision: (year?: number) => [...jk.all, 'supervision', year ?? 'all'] as const,
  topics: (clientId?: string) => [...jk.all, 'topics', clientId ?? 'all'] as const,
  crisis: () => [...jk.all, 'crisis'] as const,
};

export const useDiary = (month?: string) =>
  useQuery({
    queryKey: jk.diary(month),
    queryFn: () => api.get<DiaryEntry[]>('/diary', month ? { month } : undefined),
  });
export const useDayNotes = (month: string) =>
  useQuery({ queryKey: jk.dayNotes(month), queryFn: () => api.get<DayNote[]>('/day-notes', { month }) });
export const useSupervision = (year?: number) =>
  useQuery({
    queryKey: jk.supervision(year),
    queryFn: () => api.get<SupervisionRecord[]>('/supervision', year ? { year } : undefined),
  });
export const useTopics = (clientId?: string) =>
  useQuery({
    queryKey: jk.topics(clientId),
    queryFn: () => api.get<SupervisionTopic[]>('/supervision-topics', clientId ? { clientId } : undefined),
  });
export const useCrisisPlan = () =>
  useQuery({ queryKey: jk.crisis(), queryFn: () => api.get<{ text: string }>('/crisis-plan') });

export function useJournalMutations() {
  const qc = useQueryClient();
  const inv = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: jk.all }),
      qc.invalidateQueries({ queryKey: ['practice', 'calendar'] }),
      qc.invalidateQueries({ queryKey: ['finance'] }),
    ]);
  return {
    addDiary: useApiMutation((b: DiaryEntryRequest) => api.post<DiaryEntry>('/diary', b), inv),
    updateDiary: useApiMutation((a: { id: string } & DiaryEntryRequest) => {
      const { id, ...b } = a;
      return api.patch<DiaryEntry>(`/diary/${id}`, b);
    }, inv),
    removeDiary: useApiMutation((id: string) => api.delete(`/diary/${id}`), inv),
    addDayNote: useApiMutation((b: DayNoteRequest) => api.post<DayNote>('/day-notes', b), inv),
    updateDayNote: useApiMutation((a: { id: string } & DayNoteRequest) => {
      const { id, ...b } = a;
      return api.patch<DayNote>(`/day-notes/${id}`, b);
    }, inv),
    removeDayNote: useApiMutation((id: string) => api.delete(`/day-notes/${id}`), inv),
    addSupervision: useApiMutation(
      (b: SupervisionRecordRequest) => api.post<SupervisionRecord>('/supervision', b),
      inv,
    ),
    updateSupervision: useApiMutation((a: { id: string } & SupervisionRecordRequest) => {
      const { id, ...b } = a;
      return api.patch<SupervisionRecord>(`/supervision/${id}`, b);
    }, inv),
    removeSupervision: useApiMutation((id: string) => api.delete(`/supervision/${id}`), inv),
    addTopic: useApiMutation(
      (b: SupervisionTopicRequest) => api.post<SupervisionTopic>('/supervision-topics', b),
      inv,
    ),
    updateTopic: useApiMutation((a: { id: string } & SupervisionTopicPatch) => {
      const { id, ...b } = a;
      return api.patch<SupervisionTopic>(`/supervision-topics/${id}`, b);
    }, inv),
    removeTopic: useApiMutation((id: string) => api.delete(`/supervision-topics/${id}`), inv),
    saveCrisisPlan: useApiMutation(
      (text: string) => api.put<{ text: string }>('/crisis-plan', { text }),
      inv,
    ),
  };
}
