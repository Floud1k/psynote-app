import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type {
  ArchiveClientRequest,
  Availability,
  BookSessionRequest,
  CalendarView,
  ClientDetail,
  ClientGoal,
  ClientListQuery,
  ClientNote,
  ClientNoteRequest,
  ClientPackage,
  ClientProgress,
  ClientSummary,
  ClientTechniqueStat,
  CreateClientRequest,
  GoalMark,
  PackageRequest,
  PaymentRequest,
  RecordScaleRequest,
  RescheduleSessionRequest,
  ScaleResult,
  Service,
  ServicePatch,
  ServiceRequest,
  SessionDetail,
  SessionNote,
  SessionTechnique,
  SessionView,
  TodayView,
  UpdateClientRequest,
  Vacation,
  VacationRequest,
  WorkSettings,
} from '@psynote/contracts';
import { api } from '@/shared/api/client';

export const pk = {
  all: ['practice'] as const,
  today: () => [...pk.all, 'today'] as const,
  clients: (q?: Partial<ClientListQuery>) => [...pk.all, 'clients', q ?? {}] as const,
  client: (id: string) => [...pk.all, 'client', id] as const,
  clientPart: (id: string, part: string) => [...pk.all, 'client', id, part] as const,
  sessions: (q: object) => [...pk.all, 'sessions', q] as const,
  session: (id: string) => [...pk.all, 'session', id] as const,
  calendar: (month: string) => [...pk.all, 'calendar', month] as const,
  availability: (q: object) => [...pk.all, 'availability', q] as const,
  work: () => [...pk.all, 'work'] as const,
  vacations: () => [...pk.all, 'vacations'] as const,
  services: () => [...pk.all, 'services'] as const,
};

/** Practice data is interlinked (sessions ↔ clients ↔ finance): refresh everything derived. */
export function invalidatePractice(qc: QueryClient): Promise<void> {
  return Promise.all([
    qc.invalidateQueries({ queryKey: pk.all }),
    qc.invalidateQueries({ queryKey: ['finance'] }),
  ]).then(() => undefined);
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => invalidatePractice(qc);
}

/* ───── reads ───── */

export const useToday = () => useQuery({ queryKey: pk.today(), queryFn: () => api.get<TodayView>('/today'), refetchInterval: 60_000 });

export const useClients = (q: Partial<ClientListQuery>) =>
  useQuery({ queryKey: pk.clients(q), queryFn: () => api.get<ClientSummary[]>('/clients', q), placeholderData: (prev) => prev });

export const useClient = (id: string) => useQuery({ queryKey: pk.client(id), queryFn: () => api.get<ClientDetail>(`/clients/${id}`) });

export const useClientHistory = (id: string) =>
  useQuery({ queryKey: pk.clientPart(id, 'history'), queryFn: () => api.get<SessionView[]>(`/clients/${id}/history`) });

export const useClientProgress = (id: string) =>
  useQuery({ queryKey: pk.clientPart(id, 'progress'), queryFn: () => api.get<ClientProgress>(`/clients/${id}/progress`) });

export const useClientTechniques = (id: string) =>
  useQuery({ queryKey: pk.clientPart(id, 'techniques'), queryFn: () => api.get<ClientTechniqueStat[]>(`/clients/${id}/techniques`) });

export const useClientNotes = (id: string) =>
  useQuery({ queryKey: pk.clientPart(id, 'notes'), queryFn: () => api.get<ClientNote[]>(`/clients/${id}/notes`) });

export const useClientScales = (id: string) =>
  useQuery({ queryKey: pk.clientPart(id, 'scales'), queryFn: () => api.get<ScaleResult[]>(`/clients/${id}/scales`) });

export const useSessions = (q: { from: string; to: string; clientId?: string; includeCancelled?: boolean }, enabled = true) =>
  useQuery({ queryKey: pk.sessions(q), queryFn: () => api.get<SessionView[]>('/sessions', q), enabled });

export const useSession = (id: string) => useQuery({ queryKey: pk.session(id), queryFn: () => api.get<SessionDetail>(`/sessions/${id}`) });

export const useCalendar = (month: string) =>
  useQuery({ queryKey: pk.calendar(month), queryFn: () => api.get<CalendarView>('/calendar', { month }), placeholderData: (p) => p });

export const useAvailability = (q: { date: string; durationMin?: number; excludeSessionId?: string }, enabled = true) =>
  useQuery({ queryKey: pk.availability(q), queryFn: () => api.get<Availability>('/schedule/availability', q), enabled });

export const useWorkSettings = () => useQuery({ queryKey: pk.work(), queryFn: () => api.get<WorkSettings>('/settings/work') });
export const useVacations = () => useQuery({ queryKey: pk.vacations(), queryFn: () => api.get<Vacation[]>('/vacations') });
export const useServices = () => useQuery({ queryKey: pk.services(), queryFn: () => api.get<Service[]>('/services') });

/* ───── client mutations ───── */

export function useCreateClient() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: CreateClientRequest) => api.post<ClientDetail>('/clients', b), onSuccess: inv });
}

export function useClientMutations(id: string) {
  const inv = useInvalidate();
  const m = <A, R>(fn: (a: A) => Promise<R>) => useMutation({ mutationFn: fn, onSuccess: inv });
  return {
    update: m((b: UpdateClientRequest) => api.patch<ClientDetail>(`/clients/${id}`, b)),
    remove: m(() => api.delete(`/clients/${id}`)),
    archive: m((b: ArchiveClientRequest) => api.post<ClientDetail>(`/clients/${id}/archive`, b)),
    unarchive: m(() => api.post<ClientDetail>(`/clients/${id}/unarchive`)),
    addGoal: m((text: string) => api.post<ClientGoal>(`/clients/${id}/goals`, { text })),
    updateGoal: m((a: { goalId: string; text: string }) => api.patch(`/clients/${id}/goals/${a.goalId}`, { text: a.text })),
    removeGoal: m((goalId: string) => api.delete(`/clients/${id}/goals/${goalId}`)),
    addPackage: m((b: PackageRequest) => api.post<ClientPackage>(`/clients/${id}/packages`, b)),
    removePackage: m((packageId: string) => api.delete(`/clients/${id}/packages/${packageId}`)),
    addNote: m((b: ClientNoteRequest) => api.post<ClientNote>(`/clients/${id}/notes`, b)),
    updateNote: m((a: { noteId: string } & ClientNoteRequest) => api.patch(`/client-notes/${a.noteId}`, { date: a.date, text: a.text })),
    removeNote: m((noteId: string) => api.delete(`/client-notes/${noteId}`)),
    recordScale: m((b: RecordScaleRequest) => api.post<ScaleResult>(`/clients/${id}/scales`, b)),
    removeScale: m((scaleId: string) => api.delete(`/scales/${scaleId}`)),
  };
}

/* ───── session mutations ───── */

export function useBookSession() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (b: BookSessionRequest) => api.post<SessionDetail>('/sessions', b), onSuccess: inv });
}

export function useSessionMutations(id: string) {
  const qc = useQueryClient();
  const inv = useInvalidate();
  const m = <A,>(fn: (a: A) => Promise<SessionDetail | unknown>) =>
    useMutation({
      mutationFn: fn,
      onSuccess: (data) => {
        if (data && typeof data === 'object' && 'id' in data) qc.setQueryData(pk.session(id), data);
        return inv();
      },
    });
  return {
    reschedule: m((b: RescheduleSessionRequest) => api.patch<SessionDetail>(`/sessions/${id}`, b)),
    remove: m(() => api.delete(`/sessions/${id}`)),
    cancel: m(() => api.post<SessionDetail>(`/sessions/${id}/cancel`)),
    noShow: m(() => api.post<SessionDetail>(`/sessions/${id}/no-show`)),
    restore: m(() => api.post<SessionDetail>(`/sessions/${id}/restore`)),
    payment: m((b: PaymentRequest) => api.put<SessionDetail>(`/sessions/${id}/payment`, b)),
    noPackage: m((noPackage: boolean) => api.put<SessionDetail>(`/sessions/${id}/package`, { noPackage })),
    note: m((b: SessionNote) => api.put<SessionDetail>(`/sessions/${id}/note`, b)),
    techniques: m((techniques: SessionTechnique[]) => api.put<SessionDetail>(`/sessions/${id}/techniques`, { techniques })),
    goalMarks: m((marks: Record<string, GoalMark>) => api.put<SessionDetail>(`/sessions/${id}/goal-marks`, { marks })),
    load: m((load: number | null) => api.put<SessionDetail>(`/sessions/${id}/load`, { load })),
  };
}

/** One-tap payment from lists (today, history). */
export function useMarkPaid() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (a: { id: string; paid: boolean }) => api.put<SessionDetail>(`/sessions/${a.id}/payment`, { paid: a.paid }),
    onSuccess: inv,
  });
}

/* ───── schedule settings ───── */

export function useScheduleMutations() {
  const inv = useInvalidate();
  const m = <A, R>(fn: (a: A) => Promise<R>) => useMutation({ mutationFn: fn, onSuccess: inv });
  return {
    saveWork: m((b: WorkSettings) => api.put<WorkSettings>('/settings/work', b)),
    addVacation: m((b: VacationRequest) => api.post<Vacation>('/vacations', b)),
    removeVacation: m((id: string) => api.delete(`/vacations/${id}`)),
    addService: m((b: ServiceRequest) => api.post<Service>('/services', b)),
    updateService: m((a: { id: string } & ServicePatch) => {
      const { id, ...patch } = a;
      return api.patch<Service>(`/services/${id}`, patch);
    }),
    removeService: m((id: string) => api.delete(`/services/${id}`)),
  };
}
