import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type {
  ClientDocumentation,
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
import { useApiMutation } from '@/shared/api/mutation';
import { api } from '@/shared/api/client';
import { suggestInstall } from '@/shared/pwa/hint';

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

export const useToday = () =>
  useQuery({ queryKey: pk.today(), queryFn: () => api.get<TodayView>('/today'), refetchInterval: 60_000 });

export const useClients = (q: Partial<ClientListQuery>) =>
  useQuery({
    queryKey: pk.clients(q),
    queryFn: () => api.get<ClientSummary[]>('/clients', q),
    placeholderData: (prev) => prev,
  });

export const useClient = (id: string) =>
  useQuery({ queryKey: pk.client(id), queryFn: () => api.get<ClientDetail>(`/clients/${id}`) });

export const useClientHistory = (id: string) =>
  useQuery({
    queryKey: pk.clientPart(id, 'history'),
    queryFn: () => api.get<SessionView[]>(`/clients/${id}/history`),
  });

export const useClientProgress = (id: string) =>
  useQuery({
    queryKey: pk.clientPart(id, 'progress'),
    queryFn: () => api.get<ClientProgress>(`/clients/${id}/progress`),
  });

export const useClientTechniques = (id: string) =>
  useQuery({
    queryKey: pk.clientPart(id, 'techniques'),
    queryFn: () => api.get<ClientTechniqueStat[]>(`/clients/${id}/techniques`),
  });

export const useClientDocumentation = (id: string) =>
  useQuery({
    queryKey: pk.clientPart(id, 'documentation'),
    queryFn: () => api.get<ClientDocumentation>(`/clients/${id}/documentation`),
  });

export const useClientNotes = (id: string) =>
  useQuery({
    queryKey: pk.clientPart(id, 'notes'),
    queryFn: () => api.get<ClientNote[]>(`/clients/${id}/notes`),
  });

export const useClientScales = (id: string) =>
  useQuery({
    queryKey: pk.clientPart(id, 'scales'),
    queryFn: () => api.get<ScaleResult[]>(`/clients/${id}/scales`),
  });

export const useSessions = (
  q: { from: string; to: string; clientId?: string; includeCancelled?: boolean },
  enabled = true,
) => useQuery({ queryKey: pk.sessions(q), queryFn: () => api.get<SessionView[]>('/sessions', q), enabled });

export const useSession = (id: string) =>
  useQuery({ queryKey: pk.session(id), queryFn: () => api.get<SessionDetail>(`/sessions/${id}`) });

export const useCalendar = (month: string) =>
  useQuery({
    queryKey: pk.calendar(month),
    queryFn: () => api.get<CalendarView>('/calendar', { month }),
    placeholderData: (p) => p,
  });

export const useAvailability = (
  q: { date: string; durationMin?: number; excludeSessionId?: string },
  enabled = true,
) =>
  useQuery({
    queryKey: pk.availability(q),
    queryFn: () => api.get<Availability>('/schedule/availability', q),
    enabled,
  });

export const useWorkSettings = () =>
  useQuery({ queryKey: pk.work(), queryFn: () => api.get<WorkSettings>('/settings/work') });
export const useVacations = () =>
  useQuery({ queryKey: pk.vacations(), queryFn: () => api.get<Vacation[]>('/vacations') });
export const useServices = () =>
  useQuery({ queryKey: pk.services(), queryFn: () => api.get<Service[]>('/services') });

/* ───── client mutations ───── */

export function useCreateClient() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (b: CreateClientRequest) => api.post<ClientDetail>('/clients', b),
    onSuccess: inv,
  });
}

export function useClientMutations(id: string) {
  const inv = useInvalidate();
  return {
    update: useApiMutation((b: UpdateClientRequest) => api.patch<ClientDetail>(`/clients/${id}`, b), inv),
    remove: useApiMutation(() => api.delete(`/clients/${id}`), inv),
    archive: useApiMutation(
      (b: ArchiveClientRequest) => api.post<ClientDetail>(`/clients/${id}/archive`, b),
      inv,
    ),
    unarchive: useApiMutation(() => api.post<ClientDetail>(`/clients/${id}/unarchive`), inv),
    addGoal: useApiMutation((text: string) => api.post<ClientGoal>(`/clients/${id}/goals`, { text }), inv),
    updateGoal: useApiMutation(
      (a: { goalId: string; text: string }) =>
        api.patch(`/clients/${id}/goals/${a.goalId}`, { text: a.text }),
      inv,
    ),
    removeGoal: useApiMutation((goalId: string) => api.delete(`/clients/${id}/goals/${goalId}`), inv),
    addPackage: useApiMutation(
      (b: PackageRequest) => api.post<ClientPackage>(`/clients/${id}/packages`, b),
      inv,
    ),
    removePackage: useApiMutation(
      (packageId: string) => api.delete(`/clients/${id}/packages/${packageId}`),
      inv,
    ),
    addNote: useApiMutation((b: ClientNoteRequest) => api.post<ClientNote>(`/clients/${id}/notes`, b), inv),
    updateNote: useApiMutation(
      (a: { noteId: string } & ClientNoteRequest) =>
        api.patch(`/client-notes/${a.noteId}`, { date: a.date, text: a.text }),
      inv,
    ),
    removeNote: useApiMutation((noteId: string) => api.delete(`/client-notes/${noteId}`), inv),
    recordScale: useApiMutation(
      (b: RecordScaleRequest) => api.post<ScaleResult>(`/clients/${id}/scales`, b),
      inv,
    ),
    removeScale: useApiMutation((scaleId: string) => api.delete(`/scales/${scaleId}`), inv),
  };
}

/* ───── session mutations ───── */

export function useBookSession() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (b: BookSessionRequest) => api.post<SessionDetail>('/sessions', b),
    onSuccess: () => {
      inv();
      // A good moment to offer the home-screen app (once per device).
      suggestInstall();
    },
  });
}

export function useSessionMutations(id: string) {
  const qc = useQueryClient();
  const inv = useInvalidate();
  const onSession = (data: unknown) => {
    if (data && typeof data === 'object' && 'id' in data) qc.setQueryData(pk.session(id), data);
    return inv();
  };
  return {
    reschedule: useApiMutation(
      (b: RescheduleSessionRequest) => api.patch<SessionDetail>(`/sessions/${id}`, b),
      onSession,
    ),
    remove: useApiMutation(() => api.delete(`/sessions/${id}`), onSession),
    cancel: useApiMutation(() => api.post<SessionDetail>(`/sessions/${id}/cancel`), onSession),
    noShow: useApiMutation(() => api.post<SessionDetail>(`/sessions/${id}/no-show`), onSession),
    restore: useApiMutation(() => api.post<SessionDetail>(`/sessions/${id}/restore`), onSession),
    payment: useApiMutation(
      (b: PaymentRequest) => api.put<SessionDetail>(`/sessions/${id}/payment`, b),
      onSession,
    ),
    noPackage: useApiMutation(
      (noPackage: boolean) => api.put<SessionDetail>(`/sessions/${id}/package`, { noPackage }),
      onSession,
    ),
    note: useApiMutation((b: SessionNote) => api.put<SessionDetail>(`/sessions/${id}/note`, b), onSession),
    techniques: useApiMutation(
      (techniques: SessionTechnique[]) =>
        api.put<SessionDetail>(`/sessions/${id}/techniques`, { techniques }),
      onSession,
    ),
    goalMarks: useApiMutation(
      (marks: Record<string, GoalMark>) => api.put<SessionDetail>(`/sessions/${id}/goal-marks`, { marks }),
      onSession,
    ),
    load: useApiMutation(
      (load: number | null) => api.put<SessionDetail>(`/sessions/${id}/load`, { load }),
      onSession,
    ),
  };
}

/** One-tap payment from lists (today, history). */
export function useMarkPaid() {
  const inv = useInvalidate();
  return useMutation({
    mutationFn: (a: { id: string; paid: boolean }) =>
      api.put<SessionDetail>(`/sessions/${a.id}/payment`, { paid: a.paid }),
    onSuccess: inv,
  });
}

/* ───── schedule settings ───── */

export function useScheduleMutations() {
  const inv = useInvalidate();
  return {
    saveWork: useApiMutation((b: WorkSettings) => api.put<WorkSettings>('/settings/work', b), inv),
    addVacation: useApiMutation((b: VacationRequest) => api.post<Vacation>('/vacations', b), inv),
    removeVacation: useApiMutation((id: string) => api.delete(`/vacations/${id}`), inv),
    addService: useApiMutation((b: ServiceRequest) => api.post<Service>('/services', b), inv),
    updateService: useApiMutation((a: { id: string } & ServicePatch) => {
      const { id, ...patch } = a;
      return api.patch<Service>(`/services/${id}`, patch);
    }, inv),
    removeService: useApiMutation((id: string) => api.delete(`/services/${id}`), inv),
  };
}
