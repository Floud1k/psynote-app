import { z } from 'zod';
import { Id, LocalDate, MoneyMinor, RequiredText, Text, TimeOfDay } from './common.js';
import {
  ArchiveReason,
  GoalMark,
  PaymentMethod,
  ScaleType,
  SessionMode,
  SessionStatus,
  SessionTiming,
  TechniqueRating,
} from './enums.js';

/* ───────────── Clients ───────────── */

export const PriorHistory = z.object({
  count: z.int().min(0).default(0),
  receivedMinor: z.int().min(0).default(0),
  debtMinor: z.int().min(0).default(0),
  last: z.array(z.string().max(500)).max(50).default([]),
});
export type PriorHistory = z.infer<typeof PriorHistory>;

/**
 * How the client is identified in the records Polish law requires (Art. 28 sec. 2 item 1 of the
 * Act of 23 January 2026 on the profession of psychologist). Kept apart from the working name,
 * which may stay a code or initials. Every field is optional: the psychologist fills what applies.
 */
export const ClientIdentity = z.object({
  fullName: Text(200).default(''),
  birthDate: LocalDate.nullable().default(null),
  address: Text(500).default(''),
  /** PESEL, or when there is none: the identity document's name, number and issuing country. */
  pesel: Text(20).default(''),
  idDocument: Text(300).default(''),
  /** For a minor or an incapacitated person: legal representatives' names and addresses. */
  representatives: Text(1000).default(''),
});
export type ClientIdentity = z.infer<typeof ClientIdentity>;

/** IANA time zone, e.g. "Europe/Moscow". */
export const TimeZone = z.string().min(1).max(64);

export const CreateClientRequest = z.object({
  name: RequiredText(200),
  contact: Text(500).default(''),
  mode: SessionMode.default('online'),
  timezone: TimeZone.nullable().default(null),
  request: Text(5000).default(''),
});
export type CreateClientRequest = z.infer<typeof CreateClientRequest>;

export const UpdateClientRequest = z
  .object({
    name: RequiredText(200),
    contact: Text(500),
    mode: SessionMode,
    timezone: TimeZone.nullable(),
    request: Text(5000),
    priorHistory: PriorHistory,
    identity: ClientIdentity.nullable(),
  })
  .partial();
export type UpdateClientRequest = z.infer<typeof UpdateClientRequest>;

export const ArchiveClientRequest = z.object({
  date: LocalDate,
  reason: ArchiveReason,
  summary: Text(5000).default(''),
});
export type ArchiveClientRequest = z.infer<typeof ArchiveClientRequest>;

export const ClientGoal = z.object({ id: Id, text: z.string(), sort: z.int() });
export type ClientGoal = z.infer<typeof ClientGoal>;

export const ClientPackage = z.object({
  id: Id,
  sessionsCount: z.int(),
  used: z.int(),
  priceMinor: MoneyMinor,
  purchasedOn: LocalDate,
});
export type ClientPackage = z.infer<typeof ClientPackage>;

export const ClientSummary = z.object({
  id: Id,
  name: z.string(),
  contact: z.string(),
  mode: SessionMode,
  timezone: z.string().nullable(),
  archived: z.boolean(),
  sessionsDone: z.int(),
  /** Scheduled meetings that have not happened yet. */
  sessionsPlanned: z.int(),
  nextSession: z.object({ id: Id, date: LocalDate, time: TimeOfDay }).nullable(),
  debtMinor: z.int(),
  /** Text matched in notes when searching with searchNotes. */
  match: z.string().nullable().optional(),
});
export type ClientSummary = z.infer<typeof ClientSummary>;

export const ClientDetail = z.object({
  id: Id,
  name: z.string(),
  contact: z.string(),
  mode: SessionMode,
  timezone: z.string().nullable(),
  request: z.string(),
  priorHistory: PriorHistory,
  identity: ClientIdentity.nullable(),
  archive: z.object({ date: LocalDate, reason: ArchiveReason, summary: z.string() }).nullable(),
  goals: z.array(ClientGoal),
  packages: z.array(ClientPackage),
  stats: z.object({
    sessionsDone: z.int(),
    noShows: z.int(),
    paidMinor: z.int(),
    debtMinor: z.int(),
    firstDate: LocalDate.nullable(),
    lastDate: LocalDate.nullable(),
  }),
  createdAt: z.string(),
});
export type ClientDetail = z.infer<typeof ClientDetail>;

export const ClientListQuery = z.object({
  q: z.string().trim().max(200).optional(),
  status: z.enum(['active', 'archived', 'all']).default('active'),
  searchNotes: z.coerce.boolean().default(false),
});
export type ClientListQuery = z.infer<typeof ClientListQuery>;

export const GoalRequest = z.object({ text: RequiredText(1000) });
export type GoalRequest = z.infer<typeof GoalRequest>;

export const ClientNote = z.object({ id: Id, clientId: Id, date: LocalDate, text: z.string() });
export type ClientNote = z.infer<typeof ClientNote>;
export const ClientNoteRequest = z.object({ date: LocalDate, text: RequiredText(20_000) });
export type ClientNoteRequest = z.infer<typeof ClientNoteRequest>;

export const ScaleResult = z.object({
  id: Id,
  clientId: Id,
  type: ScaleType,
  date: LocalDate,
  score: z.int(),
  level: z.string(),
  /** PHQ-9 item 9 (self-harm thoughts) answer 0–3. */
  item9: z.int().nullable(),
});
export type ScaleResult = z.infer<typeof ScaleResult>;

export const RecordScaleRequest = z.discriminatedUnion('type', [
  z.object({ type: z.literal('wb'), date: LocalDate, score: z.int().min(0).max(10) }),
  z.object({ type: z.literal('gad7'), date: LocalDate, answers: z.array(z.int().min(0).max(3)).length(7) }),
  z.object({ type: z.literal('phq9'), date: LocalDate, answers: z.array(z.int().min(0).max(3)).length(9) }),
]);
export type RecordScaleRequest = z.infer<typeof RecordScaleRequest>;

export const PackageRequest = z.object({
  sessionsCount: z.int().min(1).max(200),
  priceMinor: MoneyMinor,
  purchasedOn: LocalDate,
});
export type PackageRequest = z.infer<typeof PackageRequest>;

/* ───────────── Services & schedule ───────────── */

export const Service = z.object({ id: Id, name: z.string(), priceMinor: MoneyMinor.nullable(), archived: z.boolean() });
export type Service = z.infer<typeof Service>;
export const ServiceRequest = z.object({ name: RequiredText(120), priceMinor: MoneyMinor.nullable().default(null) });
export type ServiceRequest = z.infer<typeof ServiceRequest>;
export const ServicePatch = z
  .object({ name: RequiredText(120), priceMinor: MoneyMinor.nullable(), archived: z.boolean() })
  .partial();
export type ServicePatch = z.infer<typeof ServicePatch>;

export const WorkSettings = z.object({
  workDays: z.array(z.int().min(0).max(6)).max(7),
  defaultDurationMin: z.int().min(10).max(240),
  slots: z.array(TimeOfDay).max(48),
});
export type WorkSettings = z.infer<typeof WorkSettings>;

export const Vacation = z.object({ id: Id, from: LocalDate, to: LocalDate });
export type Vacation = z.infer<typeof Vacation>;
export const VacationRequest = z
  .object({ from: LocalDate, to: LocalDate })
  .refine((v) => v.from <= v.to, { message: 'Начало позже конца', path: ['to'] });
export type VacationRequest = z.infer<typeof VacationRequest>;

/* ───────────── Sessions ───────────── */

export const SessionNote = z.object({
  did: Text(20_000).default(''),
  obs: Text(20_000).default(''),
  hw: Text(20_000).default(''),
  plan: Text(20_000).default(''),
});
export type SessionNote = z.infer<typeof SessionNote>;

export const SessionTechnique = z.object({
  slug: z.string().min(1).max(120),
  title: z.string().max(300),
  rating: TechniqueRating.nullable(),
});
export type SessionTechnique = z.infer<typeof SessionTechnique>;

export const SessionView = z.object({
  id: Id,
  clientId: Id,
  clientName: z.string(),
  /** Client's own time zone, when set and different from the psychologist's. */
  clientTimezone: z.string().nullable(),
  seriesId: Id.nullable(),
  date: LocalDate,
  time: TimeOfDay,
  durationMin: z.int(),
  priceMinor: MoneyMinor,
  paymentMethod: PaymentMethod,
  paid: z.boolean(),
  packageId: Id.nullable(),
  noPackage: z.boolean(),
  serviceId: Id.nullable(),
  serviceName: z.string().nullable(),
  mode: SessionMode,
  status: SessionStatus,
  timing: SessionTiming,
  recurring: z.boolean(),
  hasNote: z.boolean(),
  load: z.int().nullable(),
});
export type SessionView = z.infer<typeof SessionView>;

export const SessionDetail = SessionView.extend({
  note: SessionNote,
  techniques: z.array(SessionTechnique),
  goalMarks: z.record(z.string(), GoalMark),
  previousNote: z.object({ sessionId: Id, date: LocalDate, hw: z.string(), plan: z.string() }).nullable(),
  goals: z.array(z.object({ id: Id, text: z.string() })),
});
export type SessionDetail = z.infer<typeof SessionDetail>;

/** Everything recorded about a client's sessions, for the printable documentation. */
export const ClientDocumentation = z.object({
  sessions: z.array(
    z.object({
      id: Id,
      date: LocalDate,
      time: TimeOfDay,
      durationMin: z.int(),
      mode: SessionMode,
      status: SessionStatus,
      serviceName: z.string().nullable(),
      note: SessionNote,
      techniques: z.array(z.string()),
    }),
  ),
  notes: z.array(ClientNote),
});
export type ClientDocumentation = z.infer<typeof ClientDocumentation>;

export const BookSessionRequest = z
  .object({
    clientId: Id.optional(),
    newClientName: z.string().trim().min(1).max(200).optional(),
    date: LocalDate,
    time: TimeOfDay,
    durationMin: z.int().min(10).max(240).optional(),
    priceMinor: MoneyMinor,
    paymentMethod: PaymentMethod.default('cash'),
    serviceName: z.string().trim().max(120).nullable().optional(),
    mode: SessionMode.optional(),
    repeatWeekly: z.boolean().default(false),
  })
  .refine((v) => Boolean(v.clientId) !== Boolean(v.newClientName), {
    message: 'Укажите клиента или имя нового клиента',
    path: ['clientId'],
  });
export type BookSessionRequest = z.infer<typeof BookSessionRequest>;

export const RescheduleSessionRequest = z.object({
  date: LocalDate,
  time: TimeOfDay,
  durationMin: z.int().min(10).max(240).optional(),
  priceMinor: MoneyMinor.optional(),
  paymentMethod: PaymentMethod.optional(),
  serviceName: z.string().trim().max(120).nullable().optional(),
  mode: SessionMode.optional(),
  repeatWeekly: z.boolean().optional(),
  scope: z.enum(['this', 'following']).default('this'),
});
export type RescheduleSessionRequest = z.infer<typeof RescheduleSessionRequest>;

export const PaymentRequest = z.object({
  paid: z.boolean(),
  paymentMethod: PaymentMethod.optional(),
  priceMinor: MoneyMinor.optional(),
});
export type PaymentRequest = z.infer<typeof PaymentRequest>;

export const PackageUseRequest = z.object({ noPackage: z.boolean() });
export const LoadRequest = z.object({ load: z.int().min(1).max(5).nullable() });
export const TechniquesRequest = z.object({ techniques: z.array(SessionTechnique).max(50) });
export const GoalMarksRequest = z.object({ marks: z.record(z.string(), GoalMark) });

export const SessionsQuery = z.object({
  from: LocalDate,
  to: LocalDate,
  clientId: Id.optional(),
  includeCancelled: z.coerce.boolean().default(false),
});
export type SessionsQuery = z.infer<typeof SessionsQuery>;

export const AvailabilityQuery = z.object({
  date: LocalDate,
  durationMin: z.coerce.number().int().min(10).max(240).optional(),
  excludeSessionId: Id.optional(),
});
export type AvailabilityQuery = z.infer<typeof AvailabilityQuery>;

export const Availability = z.object({
  date: LocalDate,
  dayOff: z.string().nullable(),
  slots: z.array(z.object({ time: TimeOfDay, taken: z.boolean() })),
});
export type Availability = z.infer<typeof Availability>;

export const TodayView = z.object({
  date: LocalDate,
  now: TimeOfDay,
  next: SessionView.nullable(),
  sessions: z.array(SessionView),
  unpaid: z.array(SessionView),
  freeSlots: z.array(TimeOfDay),
  dayOff: z.string().nullable(),
  week: z.array(z.object({ date: LocalDate, count: z.int(), dayOff: z.string().nullable() })),
});
export type TodayView = z.infer<typeof TodayView>;

export const CalendarView = z.object({
  month: z.string(),
  days: z.array(
    z.object({
      date: LocalDate,
      sessions: z.int(),
      cancelled: z.int(),
      dayOff: z.string().nullable(),
      hasNote: z.boolean(),
    }),
  ),
});
export type CalendarView = z.infer<typeof CalendarView>;

export const ClientTechniqueStat = z.object({
  slug: z.string(),
  title: z.string(),
  times: z.int(),
  worked: z.int(),
  partly: z.int(),
  failed: z.int(),
  lastDate: LocalDate,
});
export type ClientTechniqueStat = z.infer<typeof ClientTechniqueStat>;

export const ClientProgress = z.object({
  goals: z.array(
    z.object({ id: Id, text: z.string(), marks: z.array(GoalMark), closer: z.int(), same: z.int(), further: z.int() }),
  ),
  scales: z.array(ScaleResult),
  load: z.array(z.object({ date: LocalDate, load: z.int() })),
});
export type ClientProgress = z.infer<typeof ClientProgress>;
