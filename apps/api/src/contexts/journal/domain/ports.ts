import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import type { DayNote, DiaryEntry, SupervisionRecord, SupervisionTopic } from './journal.js';

export const JOURNAL_REPOSITORY = Symbol('JournalRepository');
export const CLIENT_DIRECTORY = Symbol('ClientDirectory');
export const EXPENSE_LEDGER = Symbol('ExpenseLedger');

export interface JournalRepository {
  listDiary(owner: OwnerId, from?: string, to?: string): Promise<DiaryEntry[]>;
  findDiary(owner: OwnerId, id: string): Promise<DiaryEntry | null>;
  saveDiary(e: DiaryEntry): Promise<void>;
  deleteDiary(owner: OwnerId, id: string): Promise<void>;

  listDayNotes(owner: OwnerId, from: string, to: string): Promise<DayNote[]>;
  findDayNote(owner: OwnerId, id: string): Promise<DayNote | null>;
  saveDayNote(n: DayNote): Promise<void>;
  deleteDayNote(owner: OwnerId, id: string): Promise<void>;

  listSupervision(owner: OwnerId): Promise<SupervisionRecord[]>;
  findSupervision(owner: OwnerId, id: string): Promise<SupervisionRecord | null>;
  saveSupervision(r: SupervisionRecord): Promise<void>;
  deleteSupervision(owner: OwnerId, id: string): Promise<void>;

  listTopics(owner: OwnerId): Promise<SupervisionTopic[]>;
  findTopic(owner: OwnerId, id: string): Promise<SupervisionTopic | null>;
  saveTopic(t: SupervisionTopic): Promise<void>;
  deleteTopic(owner: OwnerId, id: string): Promise<void>;

  getCrisisPlan(owner: OwnerId): Promise<string>;
  saveCrisisPlan(owner: OwnerId, text: string): Promise<void>;
}

/** Practice facade: client names for topics (decrypted inside practice). */
export interface ClientDirectory {
  names(owner: OwnerId): Promise<Map<string, string>>;
}

/** Finance facade: supervision costs can be booked as business expenses. */
export interface ExpenseLedger {
  add(owner: OwnerId, period: string, name: string, amountMinor: number): Promise<string>;
  remove(owner: OwnerId, id: string): Promise<void>;
}
