import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  useQuery({ queryKey: jk.diary(month), queryFn: () => api.get<DiaryEntry[]>('/diary', month ? { month } : undefined) });
export const useDayNotes = (month: string) =>
  useQuery({ queryKey: jk.dayNotes(month), queryFn: () => api.get<DayNote[]>('/day-notes', { month }) });
export const useSupervision = (year?: number) =>
  useQuery({ queryKey: jk.supervision(year), queryFn: () => api.get<SupervisionRecord[]>('/supervision', year ? { year } : undefined) });
export const useTopics = (clientId?: string) =>
  useQuery({
    queryKey: jk.topics(clientId),
    queryFn: () => api.get<SupervisionTopic[]>('/supervision-topics', clientId ? { clientId } : undefined),
  });
export const useCrisisPlan = () => useQuery({ queryKey: jk.crisis(), queryFn: () => api.get<{ text: string }>('/crisis-plan') });

export function useJournalMutations() {
  const qc = useQueryClient();
  const inv = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: jk.all }),
      qc.invalidateQueries({ queryKey: ['practice', 'calendar'] }),
      qc.invalidateQueries({ queryKey: ['finance'] }),
    ]);
  const m = <A, R>(fn: (a: A) => Promise<R>) => useMutation({ mutationFn: fn, onSuccess: inv });
  return {
    addDiary: m((b: DiaryEntryRequest) => api.post<DiaryEntry>('/diary', b)),
    updateDiary: m((a: { id: string } & DiaryEntryRequest) => {
      const { id, ...b } = a;
      return api.patch<DiaryEntry>(`/diary/${id}`, b);
    }),
    removeDiary: m((id: string) => api.delete(`/diary/${id}`)),
    addDayNote: m((b: DayNoteRequest) => api.post<DayNote>('/day-notes', b)),
    updateDayNote: m((a: { id: string } & DayNoteRequest) => {
      const { id, ...b } = a;
      return api.patch<DayNote>(`/day-notes/${id}`, b);
    }),
    removeDayNote: m((id: string) => api.delete(`/day-notes/${id}`)),
    addSupervision: m((b: SupervisionRecordRequest) => api.post<SupervisionRecord>('/supervision', b)),
    updateSupervision: m((a: { id: string } & SupervisionRecordRequest) => {
      const { id, ...b } = a;
      return api.patch<SupervisionRecord>(`/supervision/${id}`, b);
    }),
    removeSupervision: m((id: string) => api.delete(`/supervision/${id}`)),
    addTopic: m((b: SupervisionTopicRequest) => api.post<SupervisionTopic>('/supervision-topics', b)),
    updateTopic: m((a: { id: string } & SupervisionTopicPatch) => {
      const { id, ...b } = a;
      return api.patch<SupervisionTopic>(`/supervision-topics/${id}`, b);
    }),
    removeTopic: m((id: string) => api.delete(`/supervision-topics/${id}`)),
    saveCrisisPlan: m((text: string) => api.put<{ text: string }>('/crisis-plan', { text })),
  };
}
