import { Inject, Injectable } from '@nestjs/common';
import type {
  DayNoteRequest,
  DiaryEntryRequest,
  SupervisionRecordRequest,
  SupervisionTopicPatch,
  SupervisionTopicRequest,
} from '@psynote/contracts';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { monthEnd, monthStart } from '../../../shared-kernel/domain/local-date.js';
import { assertDiary, assertSupervision, SUPERVISION_EXPENSE_NAME, type DiaryEntry, type SupervisionRecord } from '../domain/journal.js';
import {
  CLIENT_DIRECTORY,
  EXPENSE_LEDGER,
  JOURNAL_REPOSITORY,
  type ClientDirectory,
  type ExpenseLedger,
  type JournalRepository,
} from '../domain/ports.js';

@Injectable()
export class JournalService {
  constructor(
    @Inject(JOURNAL_REPOSITORY) private readonly repo: JournalRepository,
    @Inject(CLIENT_DIRECTORY) private readonly clients: ClientDirectory,
    @Inject(EXPENSE_LEDGER) private readonly ledger: ExpenseLedger,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
  ) {}

  /* ───── diary ───── */

  async listDiary(owner: OwnerId, month?: string): Promise<DiaryEntry[]> {
    const list = month ? await this.repo.listDiary(owner, monthStart(month), monthEnd(month)) : await this.repo.listDiary(owner);
    return list.sort((a, b) => (a.date === b.date ? b.writtenAt.getTime() - a.writtenAt.getTime() : a.date < b.date ? 1 : -1));
  }

  async addDiary(owner: OwnerId, req: DiaryEntryRequest): Promise<DiaryEntry> {
    const e: DiaryEntry = { id: newId(), ownerId: owner, writtenAt: this.clock.now(), ...req };
    assertDiary(e);
    await this.repo.saveDiary(e);
    return e;
  }

  async updateDiary(owner: OwnerId, id: string, req: DiaryEntryRequest): Promise<DiaryEntry> {
    const e = await this.repo.findDiary(owner, id);
    if (!e) throw DomainError.notFound('Запись');
    const next = { ...e, ...req };
    assertDiary(next);
    await this.repo.saveDiary(next);
    return next;
  }

  async deleteDiary(owner: OwnerId, id: string): Promise<void> {
    if (!(await this.repo.findDiary(owner, id))) throw DomainError.notFound('Запись');
    await this.repo.deleteDiary(owner, id);
  }

  /* ───── day notes ───── */

  async listDayNotes(owner: OwnerId, month: string) {
    return (await this.repo.listDayNotes(owner, monthStart(month), monthEnd(month))).sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  async addDayNote(owner: OwnerId, req: DayNoteRequest) {
    const n = { id: newId(), ownerId: owner, ...req };
    await this.repo.saveDayNote(n);
    return n;
  }

  async updateDayNote(owner: OwnerId, id: string, req: DayNoteRequest) {
    const n = await this.repo.findDayNote(owner, id);
    if (!n) throw DomainError.notFound('Заметка');
    const next = { ...n, ...req };
    await this.repo.saveDayNote(next);
    return next;
  }

  async deleteDayNote(owner: OwnerId, id: string) {
    if (!(await this.repo.findDayNote(owner, id))) throw DomainError.notFound('Заметка');
    await this.repo.deleteDayNote(owner, id);
  }

  /* ───── supervision ───── */

  async listSupervision(owner: OwnerId, year?: number): Promise<SupervisionRecord[]> {
    const all = await this.repo.listSupervision(owner);
    return all.filter((r) => !year || r.date.startsWith(String(year))).sort((a, b) => (a.date < b.date ? 1 : -1));
  }

  async addSupervision(owner: OwnerId, req: SupervisionRecordRequest): Promise<SupervisionRecord> {
    return this.tx.run(async () => {
      const r: SupervisionRecord = {
        id: newId(),
        ownerId: owner,
        type: req.type,
        date: req.date,
        hours: req.hours,
        costMinor: req.costMinor,
        text: req.text,
        expenseId: null,
      };
      assertSupervision(r);
      if (req.addExpense && r.costMinor > 0)
        r.expenseId = await this.ledger.add(owner, r.date.slice(0, 7), SUPERVISION_EXPENSE_NAME[r.type], r.costMinor);
      await this.repo.saveSupervision(r);
      return r;
    });
  }

  async updateSupervision(owner: OwnerId, id: string, req: SupervisionRecordRequest): Promise<SupervisionRecord> {
    const r = await this.repo.findSupervision(owner, id);
    if (!r) throw DomainError.notFound('Запись');
    const next = { ...r, type: req.type, date: req.date, hours: req.hours, costMinor: req.costMinor, text: req.text };
    assertSupervision(next);
    await this.repo.saveSupervision(next);
    return next;
  }

  async deleteSupervision(owner: OwnerId, id: string): Promise<void> {
    await this.tx.run(async () => {
      const r = await this.repo.findSupervision(owner, id);
      if (!r) throw DomainError.notFound('Запись');
      if (r.expenseId) await this.ledger.remove(owner, r.expenseId);
      await this.repo.deleteSupervision(owner, id);
    });
  }

  /* ───── topics ───── */

  async listTopics(owner: OwnerId, clientId?: string) {
    const [topics, names] = await Promise.all([this.repo.listTopics(owner), this.clients.names(owner)]);
    return topics
      .filter((t) => !clientId || t.clientId === clientId)
      .sort((a, b) => Number(a.resolved) - Number(b.resolved) || (a.date < b.date ? 1 : -1))
      .map((t) => ({ ...t, clientName: t.clientId ? (names.get(t.clientId) ?? null) : null }));
  }

  async addTopic(owner: OwnerId, req: SupervisionTopicRequest) {
    await this.assertClient(owner, req.clientId);
    const t = { id: newId(), ownerId: owner, ...req, resolved: false };
    await this.repo.saveTopic(t);
    return t;
  }

  async updateTopic(owner: OwnerId, id: string, patch: SupervisionTopicPatch) {
    const t = await this.repo.findTopic(owner, id);
    if (!t) throw DomainError.notFound('Тема');
    if (patch.clientId !== undefined) await this.assertClient(owner, patch.clientId);
    const next = { ...t, ...patch };
    await this.repo.saveTopic(next);
    return next;
  }

  async deleteTopic(owner: OwnerId, id: string) {
    if (!(await this.repo.findTopic(owner, id))) throw DomainError.notFound('Тема');
    await this.repo.deleteTopic(owner, id);
  }

  private async assertClient(owner: OwnerId, clientId: string | null) {
    if (clientId && !(await this.clients.names(owner)).has(clientId)) throw DomainError.notFound('Клиент');
  }

  /* ───── crisis plan ───── */

  getCrisisPlan(owner: OwnerId) {
    return this.repo.getCrisisPlan(owner);
  }

  saveCrisisPlan(owner: OwnerId, text: string) {
    return this.repo.saveCrisisPlan(owner, text);
  }
}
