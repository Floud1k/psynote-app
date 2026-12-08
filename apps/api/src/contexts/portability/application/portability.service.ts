import { Inject, Injectable } from '@nestjs/common';
import {
  EXPORT_FORMAT,
  EXPORT_VERSION,
  type ImportPreview,
  type ImportResult,
  type LegacyImportRequest,
} from '@psynote/contracts';
import type { LegacyBackupPayload, LegacyPsyData } from '@psynote/legacy';
import { AUDIT, type AuditPort } from '../../../shared-kernel/application/audit.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { CatalogService } from '../../catalog/application/catalog.service.js';
import { EXPENSE_REPOSITORY, FINANCE_SETTINGS, HOUSEHOLD_REPOSITORY, type ExpenseRepository, type FinanceSettingsRepository, type HouseholdRepository } from '../../finance/domain/ports.js';
import { SettingsService } from '../../identity/application/settings.service.js';
import { JOURNAL_REPOSITORY, type JournalRepository } from '../../journal/domain/ports.js';
import { LIBRARY_REPOSITORY, type LibraryRepository } from '../../library/domain/ports.js';
import { ReconcileService } from '../../practice/application/reconcile.service.js';
import {
  CLIENT_NOTE_REPOSITORY,
  CLIENT_REPOSITORY,
  SCALE_REPOSITORY,
  SCHEDULE_REPOSITORY,
  SERIES_REPOSITORY,
  SERVICE_REPOSITORY,
  SESSION_REPOSITORY,
  type ClientNoteRepository,
  type ClientRepository,
  type ScaleRepository,
  type SeriesRepository,
  type ServiceRepository,
  type SessionRepository,
  type WorkScheduleRepository,
} from '../../practice/domain/ports.js';
import { mapLegacyBackup, type ImportPlan } from './legacy-import.mapper.js';

export const OWNER_DATA = Symbol('OwnerDataStore');

/** Bulk operations over everything an owner has (implemented with SQL in infrastructure). */
export interface OwnerDataStore {
  counts(owner: OwnerId): Promise<{ clients: number; sessions: number }>;
  eraseAll(owner: OwnerId): Promise<void>;
}

@Injectable()
export class PortabilityService {
  constructor(
    @Inject(CLIENT_REPOSITORY) private readonly clients: ClientRepository,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(SERIES_REPOSITORY) private readonly series: SeriesRepository,
    @Inject(SCHEDULE_REPOSITORY) private readonly schedules: WorkScheduleRepository,
    @Inject(CLIENT_NOTE_REPOSITORY) private readonly notes: ClientNoteRepository,
    @Inject(SCALE_REPOSITORY) private readonly scales: ScaleRepository,
    @Inject(SERVICE_REPOSITORY) private readonly services: ServiceRepository,
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
    @Inject(FINANCE_SETTINGS) private readonly tax: FinanceSettingsRepository,
    @Inject(HOUSEHOLD_REPOSITORY) private readonly household: HouseholdRepository,
    @Inject(JOURNAL_REPOSITORY) private readonly journal: JournalRepository,
    @Inject(LIBRARY_REPOSITORY) private readonly library: LibraryRepository,
    @Inject(OWNER_DATA) private readonly ownerData: OwnerDataStore,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    @Inject(AUDIT) private readonly audit: AuditPort,
    private readonly settings: SettingsService,
    private readonly catalog: CatalogService,
    private readonly reconciler: ReconcileService,
  ) {}

  private async plan(owner: OwnerId, req: LegacyImportRequest): Promise<ImportPlan> {
    const baseSlugs = new Set((await this.catalog.publishedTechniques()).map((t) => t.slug));
    const payload: LegacyBackupPayload = {
      data: req.data as LegacyPsyData,
      theme: req.theme ?? null,
      ter: (req.ter ?? null) as LegacyBackupPayload['ter'],
      savedAt: req.savedAt ?? null,
    };
    return mapLegacyBackup(payload, { ownerId: owner, now: this.clock.now(), newId, baseSlugs });
  }

  async preview(owner: OwnerId, req: LegacyImportRequest): Promise<ImportPreview> {
    const plan = await this.plan(owner, req);
    return { counts: plan.counts, warnings: plan.warnings, existing: await this.ownerData.counts(owner) };
  }

  /** Replaces all of the owner's data with the legacy backup, atomically. */
  async importLegacy(owner: OwnerId, req: LegacyImportRequest): Promise<ImportResult> {
    const plan = await this.plan(owner, req);
    await this.tx.run(async () => {
      await this.ownerData.eraseAll(owner);
      for (const s of plan.services) await this.services.save(s);
      for (const c of plan.clients) await this.clients.save(c);
      for (const n of plan.notes) await this.notes.save(n);
      for (const s of plan.scales) await this.scales.save(s);
      for (const s of plan.series) await this.series.save(s);
      await this.sessions.saveMany(plan.sessions);
      if (plan.workSettings) {
        const schedule = await this.schedules.get(owner);
        schedule.update(plan.workSettings);
        for (const v of plan.workSettings.vacations) schedule.addVacation(v.from, v.to);
        await this.schedules.save(schedule);
      }
      for (const e of plan.expenses) await this.expenses.save(e);
      if (plan.tax) await this.tax.save(owner, plan.tax);
      for (const h of plan.household) await this.household.save(h);
      if (plan.householdBudgetMinor !== null) await this.household.setBudget(owner, plan.householdBudgetMinor);
      for (const r of plan.supervision) await this.journal.saveSupervision(r);
      for (const t of plan.topics) await this.journal.saveTopic(t);
      for (const d of plan.diary) await this.journal.saveDiary(d);
      for (const n of plan.dayNotes) await this.journal.saveDayNote(n);
      if (plan.crisisPlan) await this.journal.saveCrisisPlan(owner, plan.crisisPlan);
      for (const c of plan.customs) await this.library.saveCustom(c);
      for (const o of plan.overrides) await this.library.setOverride(owner, o.slug, o.fields);
      for (const f of [...plan.favorites].reverse()) await this.library.addFavorite(owner, f);
      const now = this.clock.now().getTime();
      for (const [i, r] of plan.recents.entries()) await this.library.touchRecent(owner, r, new Date(now - i * 1000), 8);
      for (const n of plan.techniqueNotes) await this.library.saveNote(n);
      if (Object.keys(plan.settings).length) await this.settings.update(owner, plan.settings);
      await this.reconciler.reconcile(owner);
      await this.audit.record({ action: 'portability.import_legacy', targetType: 'user', targetId: owner, ownerId: owner, meta: { counts: plan.counts } });
    });
    return { counts: plan.counts, warnings: plan.warnings };
  }

  /** Full plaintext export of the owner's data (v2), for backups and portability. */
  async exportAll(owner: OwnerId): Promise<Record<string, unknown>> {
    const [clients, sessions, series, schedule, services, expenses, tax, household, budget, diary, supervision, topics, crisisPlan, settings] =
      await Promise.all([
        this.clients.list(owner),
        this.sessions.list(owner, { includeCancelled: true }),
        this.series.listActive(owner),
        this.schedules.get(owner),
        this.services.list(owner),
        this.expenses.list(owner),
        this.tax.get(owner),
        this.household.list(owner),
        this.household.getBudget(owner),
        this.journal.listDiary(owner),
        this.journal.listSupervision(owner),
        this.journal.listTopics(owner),
        this.journal.getCrisisPlan(owner),
        this.settings.get(owner),
      ]);
    const [notes, dayNotes, favorites, recents, techniqueNotes, customs, overrides] = await Promise.all([
      this.notes.listAll(owner),
      this.journal.listDayNotes(owner, '1900-01-01', '9999-12-31'),
      this.library.favorites(owner),
      this.library.recents(owner),
      this.library.notes(owner),
      this.library.customs(owner),
      this.library.overrides(owner),
    ]);
    const scales = (await Promise.all(clients.map((c) => this.scales.list(owner, c.id)))).flat();
    const strip = <T extends { ownerId?: unknown }>({ ownerId: _o, ...rest }: T) => rest;
    await this.audit.record({ action: 'portability.export', targetType: 'user', targetId: owner, ownerId: owner });
    return {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: this.clock.now().toISOString(),
      settings,
      clients: clients.map((c) => strip(c.snapshot())),
      clientNotes: notes.map(strip),
      scales: scales.map((s) => strip(s.props)),
      services: services.map(strip),
      series: series.map((s) => strip(s.snapshot())),
      sessions: sessions.map((s) => strip(s.snapshot())),
      workSettings: strip(schedule.snapshot()),
      expenses: expenses.map(strip),
      tax,
      household: household.map(strip),
      householdBudgetMinor: budget,
      diary: diary.map(strip),
      dayNotes: dayNotes.map(strip),
      supervision: supervision.map(strip),
      supervisionTopics: topics.map(strip),
      crisisPlan,
      library: {
        favorites,
        recents,
        notes: techniqueNotes.map(strip),
        custom: customs.map(strip),
        overrides: Object.fromEntries(overrides),
      },
    };
  }
}
