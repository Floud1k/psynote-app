import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import type { Client } from './client.js';
import type { ScaleResult } from './scales.js';
import type { RecurringSeries } from './series.js';
import type { Session } from './session.js';
import type { WorkSchedule } from './work-schedule.js';

export const CLIENT_REPOSITORY = Symbol('ClientRepository');
export const SESSION_REPOSITORY = Symbol('SessionRepository');
export const SERIES_REPOSITORY = Symbol('SeriesRepository');
export const SCHEDULE_REPOSITORY = Symbol('WorkScheduleRepository');
export const CLIENT_NOTE_REPOSITORY = Symbol('ClientNoteRepository');
export const SCALE_REPOSITORY = Symbol('ScaleRepository');
export const SERVICE_REPOSITORY = Symbol('ServiceRepository');

export interface ClientRepository {
  find(owner: OwnerId, id: string): Promise<Client | null>;
  list(owner: OwnerId): Promise<Client[]>;
  save(client: Client): Promise<void>;
  delete(owner: OwnerId, id: string): Promise<void>;
  /** Sessions charged per package for the owner (excluding cancelled ones). */
  packageUsage(owner: OwnerId): Promise<Map<string, number>>;
}

export interface SessionQuery {
  from?: string;
  to?: string;
  clientId?: string;
  includeCancelled?: boolean;
}

export interface SessionRepository {
  find(owner: OwnerId, id: string): Promise<Session | null>;
  list(owner: OwnerId, q: SessionQuery): Promise<Session[]>;
  save(session: Session): Promise<void>;
  saveMany(sessions: readonly Session[]): Promise<void>;
  /** Inserts new series occurrences, silently skipping ones that already exist. */
  insertOccurrences(sessions: readonly Session[]): Promise<void>;
  delete(owner: OwnerId, id: string): Promise<void>;
  /** Scheduled, unpaid, not package-charged, not excluded sessions on or before `date`. */
  allocationCandidates(owner: OwnerId, clientIds: readonly string[], untilDate: string): Promise<Session[]>;
  /** Future unpaid scheduled occurrences of a series strictly after `afterDate`. */
  futureOfSeries(owner: OwnerId, seriesId: string, afterDate: string): Promise<Session[]>;
}

export interface SeriesRepository {
  find(owner: OwnerId, id: string): Promise<RecurringSeries | null>;
  listActive(owner: OwnerId): Promise<RecurringSeries[]>;
  listActiveForClient(owner: OwnerId, clientId: string): Promise<RecurringSeries[]>;
  save(series: RecurringSeries): Promise<void>;
}

export interface WorkScheduleRepository {
  get(owner: OwnerId): Promise<WorkSchedule>;
  save(schedule: WorkSchedule): Promise<void>;
}

export interface ClientNoteData {
  id: string;
  ownerId: OwnerId;
  clientId: string;
  date: string;
  text: string;
  legacyRef?: string | null;
}

export interface ClientNoteRepository {
  list(owner: OwnerId, clientId: string): Promise<ClientNoteData[]>;
  listAll(owner: OwnerId): Promise<ClientNoteData[]>;
  find(owner: OwnerId, id: string): Promise<ClientNoteData | null>;
  save(note: ClientNoteData): Promise<void>;
  delete(owner: OwnerId, id: string): Promise<void>;
}

export interface ScaleRepository {
  list(owner: OwnerId, clientId: string): Promise<ScaleResult[]>;
  find(owner: OwnerId, id: string): Promise<ScaleResult | null>;
  save(result: ScaleResult): Promise<void>;
  delete(owner: OwnerId, id: string): Promise<void>;
}

export interface ServiceData {
  id: string;
  ownerId: OwnerId;
  name: string;
  priceMinor: number | null;
  archived: boolean;
}

export interface ServiceRepository {
  list(owner: OwnerId): Promise<ServiceData[]>;
  find(owner: OwnerId, id: string): Promise<ServiceData | null>;
  findByName(owner: OwnerId, name: string): Promise<ServiceData | null>;
  save(service: ServiceData): Promise<void>;
  delete(owner: OwnerId, id: string): Promise<void>;
}
