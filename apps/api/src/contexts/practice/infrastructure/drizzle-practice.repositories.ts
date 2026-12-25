import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gt, gte, inArray, isNull, lte, ne, sql, type SQL } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { FieldCodec } from '../../../infrastructure/crypto/field-codec.js';
import {
  clientGoals,
  clientNotes,
  clientPackages,
  clients,
  recurringSeries,
  scaleResults,
  services,
  sessionGoalMarks,
  sessions,
  sessionTechniques,
  vacations,
  workSettings,
} from '../../../infrastructure/db/schema/index.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { hhmm } from '../../../shared-kernel/domain/local-date.js';
import { Client, EMPTY_HISTORY, type ClientIdentity } from '../domain/client.js';
import type {
  ClientNoteData,
  ClientNoteRepository,
  ClientRepository,
  ScaleRepository,
  SeriesRepository,
  ServiceData,
  ServiceRepository,
  SessionQuery,
  SessionRepository,
  WorkScheduleRepository,
} from '../domain/ports.js';
import { ScaleResult } from '../domain/scales.js';
import { RecurringSeries } from '../domain/series.js';
import { Session, type GoalMark, type SessionNote, type TechniqueRating } from '../domain/session.js';
import { WorkSchedule } from '../domain/work-schedule.js';

abstract class Repo {
  constructor(
    @Inject(DATABASE) protected readonly database: Database,
    protected readonly codec: FieldCodec,
  ) {}
  protected get db() {
    return this.database.db;
  }
}

/* ───────────── Clients (with goals and packages) ───────────── */

@Injectable()
export class DrizzleClientRepository extends Repo implements ClientRepository {
  constructor(@Inject(DATABASE) database: Database, codec: FieldCodec) {
    super(database, codec);
  }

  async find(owner: OwnerId, id: string): Promise<Client | null> {
    const rows = await this.db.select().from(clients).where(and(eq(clients.ownerId, owner), eq(clients.id, id))).limit(1);
    return (await this.hydrate(owner, rows))[0] ?? null;
  }

  async list(owner: OwnerId): Promise<Client[]> {
    const rows = await this.db.select().from(clients).where(eq(clients.ownerId, owner));
    return this.hydrate(owner, rows);
  }

  private async hydrate(owner: OwnerId, rows: (typeof clients.$inferSelect)[]): Promise<Client[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const [goals, pkgs] = await Promise.all([
      this.db.select().from(clientGoals).where(and(eq(clientGoals.ownerId, owner), inArray(clientGoals.clientId, ids))),
      this.db.select().from(clientPackages).where(and(eq(clientPackages.ownerId, owner), inArray(clientPackages.clientId, ids))),
    ]);
    const c = this.codec;
    return rows.map((r) =>
      Client.restore({
        id: r.id,
        ownerId: r.ownerId as OwnerId,
        name: c.dec('clients', 'name', r.id, r.nameEnc),
        contact: c.dec('clients', 'contact', r.id, r.contactEnc),
        mode: r.mode,
        timezone: r.timezone,
        request: c.dec('clients', 'request', r.id, r.requestEnc),
        priorHistory: r.priorHistory ?? { ...EMPTY_HISTORY },
        identity: c.decJson<ClientIdentity>('clients', 'identity', r.id, r.identityEnc),
        archive:
          r.archivedOn && r.archiveReason
            ? { date: r.archivedOn, reason: r.archiveReason, summary: c.dec('clients', 'archive_summary', r.id, r.archiveSummaryEnc) }
            : null,
        goals: goals
          .filter((g) => g.clientId === r.id)
          .map((g) => ({ id: g.id, text: c.dec('client_goals', 'text', g.id, g.textEnc), sort: g.sort }))
          .sort((a, b) => a.sort - b.sort),
        packages: pkgs
          .filter((p) => p.clientId === r.id)
          .map((p) => ({ id: p.id, sessionsCount: p.sessionsCount, priceMinor: p.priceMinor, purchasedOn: p.purchasedOn })),
        createdAt: r.createdAt,
        legacyRef: r.legacyRef,
      }),
    );
  }

  async save(client: Client): Promise<void> {
    const s = client.snapshot();
    const c = this.codec;
    const row = {
      id: s.id,
      ownerId: s.ownerId,
      nameEnc: c.encRequired('clients', 'name', s.id, s.name),
      contactEnc: c.enc('clients', 'contact', s.id, s.contact),
      mode: s.mode,
      timezone: s.timezone,
      requestEnc: c.enc('clients', 'request', s.id, s.request),
      priorHistory: s.priorHistory,
      identityEnc: c.encJson('clients', 'identity', s.id, s.identity),
      archivedOn: s.archive?.date ?? null,
      archiveReason: s.archive?.reason ?? null,
      archiveSummaryEnc: c.enc('clients', 'archive_summary', s.id, s.archive?.summary),
      legacyRef: s.legacyRef,
      createdAt: s.createdAt,
    };
    await this.db.insert(clients).values(row).onConflictDoUpdate({ target: clients.id, set: { ...row, updatedAt: new Date() } });

    // Goals: replace the set.
    const keepGoals = s.goals.map((g) => g.id);
    await this.db
      .delete(clientGoals)
      .where(
        and(
          eq(clientGoals.clientId, s.id),
          keepGoals.length ? sql`${clientGoals.id} not in (${sql.join(keepGoals.map((id) => sql`${id}`), sql`, `)})` : undefined,
        ),
      );
    for (const g of s.goals) {
      const v = { id: g.id, ownerId: s.ownerId, clientId: s.id, textEnc: c.encRequired('client_goals', 'text', g.id, g.text), sort: g.sort };
      await this.db.insert(clientGoals).values(v).onConflictDoUpdate({ target: clientGoals.id, set: { textEnc: v.textEnc, sort: v.sort } });
    }

    // Packages: replace the set.
    const keepPkgs = s.packages.map((p) => p.id);
    await this.db
      .delete(clientPackages)
      .where(
        and(
          eq(clientPackages.clientId, s.id),
          keepPkgs.length ? sql`${clientPackages.id} not in (${sql.join(keepPkgs.map((id) => sql`${id}`), sql`, `)})` : undefined,
        ),
      );
    for (const p of s.packages) {
      const v = { ...p, ownerId: s.ownerId, clientId: s.id };
      await this.db.insert(clientPackages).values(v).onConflictDoUpdate({ target: clientPackages.id, set: v });
    }
  }

  async delete(owner: OwnerId, id: string): Promise<void> {
    await this.db.delete(clients).where(and(eq(clients.ownerId, owner), eq(clients.id, id)));
  }

  async packageUsage(owner: OwnerId): Promise<Map<string, number>> {
    const rows = await this.db
      .select({ pkg: sessions.packageId, n: sql<number>`count(*)`.mapWith(Number) })
      .from(sessions)
      .where(and(eq(sessions.ownerId, owner), sql`${sessions.packageId} is not null`, ne(sessions.status, 'cancelled')))
      .groupBy(sessions.packageId);
    return new Map(rows.map((r) => [r.pkg!, r.n]));
  }
}

/* ───────────── Sessions (with techniques and goal marks) ───────────── */

@Injectable()
export class DrizzleSessionRepository extends Repo implements SessionRepository {
  constructor(@Inject(DATABASE) database: Database, codec: FieldCodec) {
    super(database, codec);
  }

  async find(owner: OwnerId, id: string): Promise<Session | null> {
    const rows = await this.db.select().from(sessions).where(and(eq(sessions.ownerId, owner), eq(sessions.id, id))).limit(1);
    return (await this.hydrate(owner, rows))[0] ?? null;
  }

  async list(owner: OwnerId, q: SessionQuery): Promise<Session[]> {
    const where: SQL[] = [eq(sessions.ownerId, owner)];
    if (q.from) where.push(gte(sessions.date, q.from));
    if (q.to) where.push(lte(sessions.date, q.to));
    if (q.clientId) where.push(eq(sessions.clientId, q.clientId));
    if (!q.includeCancelled) where.push(ne(sessions.status, 'cancelled'));
    const rows = await this.db.select().from(sessions).where(and(...where)).orderBy(asc(sessions.date), asc(sessions.startTime));
    return this.hydrate(owner, rows);
  }

  async allocationCandidates(owner: OwnerId, clientIds: readonly string[], untilDate: string): Promise<Session[]> {
    if (!clientIds.length) return [];
    const rows = await this.db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.ownerId, owner),
          inArray(sessions.clientId, [...clientIds]),
          eq(sessions.status, 'scheduled'),
          eq(sessions.paid, false),
          isNull(sessions.packageId),
          eq(sessions.noPackage, false),
          lte(sessions.date, untilDate),
        ),
      );
    return this.hydrate(owner, rows);
  }

  async futureOfSeries(owner: OwnerId, seriesId: string, afterDate: string): Promise<Session[]> {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.ownerId, owner),
          eq(sessions.seriesId, seriesId),
          gt(sessions.date, afterDate),
          eq(sessions.paid, false),
          eq(sessions.status, 'scheduled'),
        ),
      );
    return this.hydrate(owner, rows);
  }

  private async hydrate(owner: OwnerId, rows: (typeof sessions.$inferSelect)[]): Promise<Session[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const [techs, marks] = await Promise.all([
      this.db
        .select()
        .from(sessionTechniques)
        .where(and(eq(sessionTechniques.ownerId, owner), inArray(sessionTechniques.sessionId, ids)))
        .orderBy(asc(sessionTechniques.sort)),
      this.db.select().from(sessionGoalMarks).where(and(eq(sessionGoalMarks.ownerId, owner), inArray(sessionGoalMarks.sessionId, ids))),
    ]);
    return rows.map((r) =>
      Session.restore({
        id: r.id,
        ownerId: r.ownerId as OwnerId,
        clientId: r.clientId,
        seriesId: r.seriesId,
        originalDate: r.originalDate,
        date: r.date,
        time: hhmm(r.startTime),
        durationMin: r.durationMin,
        priceMinor: r.priceMinor,
        paymentMethod: r.paymentMethod,
        paid: r.paid,
        serviceId: r.serviceId,
        serviceName: r.serviceName,
        mode: r.mode,
        status: r.status,
        packageId: r.packageId,
        noPackage: r.noPackage,
        note: this.codec.decJson<SessionNote>('sessions', 'note', r.id, r.noteEnc),
        techniques: techs
          .filter((t) => t.sessionId === r.id)
          .map((t) => ({ slug: t.techniqueSlug, title: t.titleSnapshot, rating: t.rating as TechniqueRating | null })),
        goalMarks: Object.fromEntries(marks.filter((m) => m.sessionId === r.id).map((m) => [m.goalId, m.mark as GoalMark])),
        load: r.load,
        legacyRef: r.legacyRef,
      }),
    );
  }

  private row(s: Session) {
    const p = s.snapshot();
    return {
      id: p.id,
      ownerId: p.ownerId,
      clientId: p.clientId,
      seriesId: p.seriesId,
      originalDate: p.originalDate,
      date: p.date,
      startTime: p.time,
      durationMin: p.durationMin,
      priceMinor: p.priceMinor,
      paymentMethod: p.paymentMethod,
      paid: p.paid,
      serviceId: p.serviceId,
      serviceName: p.serviceName,
      mode: p.mode,
      status: p.status,
      packageId: p.packageId,
      noPackage: p.noPackage,
      noteEnc: this.codec.encJson('sessions', 'note', p.id, p.note),
      load: p.load,
      legacyRef: p.legacyRef,
    };
  }

  private async saveChildren(s: Session): Promise<void> {
    const p = s.snapshot();
    await this.db.delete(sessionTechniques).where(eq(sessionTechniques.sessionId, p.id));
    if (p.techniques.length)
      await this.db.insert(sessionTechniques).values(
        p.techniques.map((t, i) => ({
          id: newId(),
          ownerId: p.ownerId,
          sessionId: p.id,
          techniqueSlug: t.slug,
          titleSnapshot: t.title.slice(0, 300),
          rating: t.rating,
          sort: i,
        })),
      );
    await this.db.delete(sessionGoalMarks).where(eq(sessionGoalMarks.sessionId, p.id));
    const marks = Object.entries(p.goalMarks);
    if (marks.length)
      await this.db
        .insert(sessionGoalMarks)
        .values(marks.map(([goalId, mark]) => ({ sessionId: p.id, goalId, ownerId: p.ownerId, mark })));
  }

  async save(s: Session): Promise<void> {
    const row = this.row(s);
    await this.db.insert(sessions).values(row).onConflictDoUpdate({ target: sessions.id, set: { ...row, updatedAt: new Date() } });
    await this.saveChildren(s);
  }

  async saveMany(list: readonly Session[]): Promise<void> {
    for (const s of list) await this.save(s);
  }

  async insertOccurrences(list: readonly Session[]): Promise<void> {
    if (!list.length) return;
    await this.db.insert(sessions).values(list.map((s) => this.row(s))).onConflictDoNothing();
  }

  async delete(owner: OwnerId, id: string): Promise<void> {
    await this.db.delete(sessions).where(and(eq(sessions.ownerId, owner), eq(sessions.id, id)));
  }
}

/* ───────────── Series ───────────── */

@Injectable()
export class DrizzleSeriesRepository extends Repo implements SeriesRepository {
  constructor(@Inject(DATABASE) database: Database, codec: FieldCodec) {
    super(database, codec);
  }

  private toDomain(r: typeof recurringSeries.$inferSelect): RecurringSeries {
    return RecurringSeries.restore({
      id: r.id,
      ownerId: r.ownerId as OwnerId,
      clientId: r.clientId,
      anchorDate: r.anchorDate,
      startTime: hhmm(r.startTime),
      durationMin: r.durationMin,
      priceMinor: r.priceMinor,
      paymentMethod: r.paymentMethod,
      serviceId: r.serviceId,
      serviceName: r.serviceName,
      mode: r.mode,
      materializedUntil: r.materializedUntil,
      active: r.active,
      endedOn: r.endedOn,
      legacyRef: r.legacyRef,
    });
  }

  async find(owner: OwnerId, id: string): Promise<RecurringSeries | null> {
    const [r] = await this.db
      .select()
      .from(recurringSeries)
      .where(and(eq(recurringSeries.ownerId, owner), eq(recurringSeries.id, id)))
      .limit(1);
    return r ? this.toDomain(r) : null;
  }

  async listActive(owner: OwnerId): Promise<RecurringSeries[]> {
    const rows = await this.db
      .select()
      .from(recurringSeries)
      .where(and(eq(recurringSeries.ownerId, owner), eq(recurringSeries.active, true)));
    return rows.map((r) => this.toDomain(r));
  }

  async listActiveForClient(owner: OwnerId, clientId: string): Promise<RecurringSeries[]> {
    return (await this.listActive(owner)).filter((s) => s.clientId === clientId);
  }

  async save(series: RecurringSeries): Promise<void> {
    const s = series.snapshot();
    await this.db
      .insert(recurringSeries)
      .values(s)
      .onConflictDoUpdate({ target: recurringSeries.id, set: { ...s, updatedAt: new Date() } });
  }
}

/* ───────────── Work schedule (+ vacations) ───────────── */

@Injectable()
export class DrizzleWorkScheduleRepository extends Repo implements WorkScheduleRepository {
  constructor(@Inject(DATABASE) database: Database, codec: FieldCodec) {
    super(database, codec);
  }

  async get(owner: OwnerId): Promise<WorkSchedule> {
    const [row] = await this.db.select().from(workSettings).where(eq(workSettings.ownerId, owner)).limit(1);
    const vac = await this.db.select().from(vacations).where(eq(vacations.ownerId, owner)).orderBy(asc(vacations.fromDate));
    const base = WorkSchedule.defaults(owner).snapshot();
    return WorkSchedule.restore({
      ownerId: owner,
      workDays: row?.workDays ?? base.workDays,
      defaultDurationMin: row?.defaultDurationMin ?? base.defaultDurationMin,
      slots: row?.slots ?? base.slots,
      vacations: vac.map((v) => ({ id: v.id, from: v.fromDate, to: v.toDate })),
    });
  }

  async save(schedule: WorkSchedule): Promise<void> {
    const s = schedule.snapshot();
    const row = { ownerId: s.ownerId, workDays: s.workDays, defaultDurationMin: s.defaultDurationMin, slots: s.slots };
    await this.db.insert(workSettings).values(row).onConflictDoUpdate({ target: workSettings.ownerId, set: { ...row, updatedAt: new Date() } });
    const keep = s.vacations.map((v) => v.id);
    await this.db
      .delete(vacations)
      .where(
        and(
          eq(vacations.ownerId, s.ownerId),
          keep.length ? sql`${vacations.id} not in (${sql.join(keep.map((id) => sql`${id}`), sql`, `)})` : undefined,
        ),
      );
    for (const v of s.vacations)
      await this.db
        .insert(vacations)
        .values({ id: v.id, ownerId: s.ownerId, fromDate: v.from, toDate: v.to })
        .onConflictDoUpdate({ target: vacations.id, set: { fromDate: v.from, toDate: v.to } });
  }
}

/* ───────────── Client notes ───────────── */

@Injectable()
export class DrizzleClientNoteRepository extends Repo implements ClientNoteRepository {
  constructor(@Inject(DATABASE) database: Database, codec: FieldCodec) {
    super(database, codec);
  }

  private toData(r: typeof clientNotes.$inferSelect): ClientNoteData {
    return {
      id: r.id,
      ownerId: r.ownerId as OwnerId,
      clientId: r.clientId,
      date: r.date,
      text: this.codec.dec('client_notes', 'text', r.id, r.textEnc),
      legacyRef: r.legacyRef,
    };
  }

  async list(owner: OwnerId, clientId: string): Promise<ClientNoteData[]> {
    const rows = await this.db
      .select()
      .from(clientNotes)
      .where(and(eq(clientNotes.ownerId, owner), eq(clientNotes.clientId, clientId)));
    return rows.map((r) => this.toData(r));
  }

  async listAll(owner: OwnerId): Promise<ClientNoteData[]> {
    const rows = await this.db.select().from(clientNotes).where(eq(clientNotes.ownerId, owner));
    return rows.map((r) => this.toData(r));
  }

  async find(owner: OwnerId, id: string): Promise<ClientNoteData | null> {
    const [r] = await this.db
      .select()
      .from(clientNotes)
      .where(and(eq(clientNotes.ownerId, owner), eq(clientNotes.id, id)))
      .limit(1);
    return r ? this.toData(r) : null;
  }

  async save(n: ClientNoteData): Promise<void> {
    const row = {
      id: n.id,
      ownerId: n.ownerId,
      clientId: n.clientId,
      date: n.date,
      textEnc: this.codec.encRequired('client_notes', 'text', n.id, n.text),
      legacyRef: n.legacyRef ?? null,
    };
    await this.db.insert(clientNotes).values(row).onConflictDoUpdate({ target: clientNotes.id, set: { date: row.date, textEnc: row.textEnc, updatedAt: new Date() } });
  }

  async delete(owner: OwnerId, id: string): Promise<void> {
    await this.db.delete(clientNotes).where(and(eq(clientNotes.ownerId, owner), eq(clientNotes.id, id)));
  }
}

/* ───────────── Scales ───────────── */

interface ScalePayload {
  score: number;
  item9: number | null;
  answers: number[] | null;
}

@Injectable()
export class DrizzleScaleRepository extends Repo implements ScaleRepository {
  constructor(@Inject(DATABASE) database: Database, codec: FieldCodec) {
    super(database, codec);
  }

  private toDomain(r: typeof scaleResults.$inferSelect): ScaleResult {
    const p = this.codec.decJson<ScalePayload>('scale_results', 'payload', r.id, r.payloadEnc)!;
    return ScaleResult.restore({
      id: r.id,
      ownerId: r.ownerId as OwnerId,
      clientId: r.clientId,
      type: r.type,
      date: r.date,
      score: p.score,
      item9: p.item9,
      answers: p.answers,
      legacyRef: r.legacyRef,
    });
  }

  async list(owner: OwnerId, clientId: string): Promise<ScaleResult[]> {
    const rows = await this.db
      .select()
      .from(scaleResults)
      .where(and(eq(scaleResults.ownerId, owner), eq(scaleResults.clientId, clientId)));
    return rows.map((r) => this.toDomain(r));
  }

  async find(owner: OwnerId, id: string): Promise<ScaleResult | null> {
    const [r] = await this.db
      .select()
      .from(scaleResults)
      .where(and(eq(scaleResults.ownerId, owner), eq(scaleResults.id, id)))
      .limit(1);
    return r ? this.toDomain(r) : null;
  }

  async save(result: ScaleResult): Promise<void> {
    const p = result.props;
    const payload: ScalePayload = { score: p.score, item9: p.item9, answers: p.answers };
    await this.db.insert(scaleResults).values({
      id: p.id,
      ownerId: p.ownerId,
      clientId: p.clientId,
      type: p.type,
      date: p.date,
      payloadEnc: this.codec.encJson('scale_results', 'payload', p.id, payload)!,
      legacyRef: p.legacyRef,
    });
  }

  async delete(owner: OwnerId, id: string): Promise<void> {
    await this.db.delete(scaleResults).where(and(eq(scaleResults.ownerId, owner), eq(scaleResults.id, id)));
  }
}

/* ───────────── Services ───────────── */

@Injectable()
export class DrizzleServiceRepository extends Repo implements ServiceRepository {
  constructor(@Inject(DATABASE) database: Database, codec: FieldCodec) {
    super(database, codec);
  }

  private toData(r: typeof services.$inferSelect): ServiceData {
    return { id: r.id, ownerId: r.ownerId as OwnerId, name: r.name, priceMinor: r.priceMinor, archived: r.archived };
  }

  async list(owner: OwnerId): Promise<ServiceData[]> {
    return (await this.db.select().from(services).where(eq(services.ownerId, owner))).map((r) => this.toData(r));
  }

  async find(owner: OwnerId, id: string): Promise<ServiceData | null> {
    const [r] = await this.db.select().from(services).where(and(eq(services.ownerId, owner), eq(services.id, id))).limit(1);
    return r ? this.toData(r) : null;
  }

  async findByName(owner: OwnerId, name: string): Promise<ServiceData | null> {
    const [r] = await this.db
      .select()
      .from(services)
      .where(and(eq(services.ownerId, owner), sql`lower(${services.name}) = ${name.trim().toLowerCase()}`))
      .limit(1);
    return r ? this.toData(r) : null;
  }

  async save(s: ServiceData): Promise<void> {
    await this.db
      .insert(services)
      .values(s)
      .onConflictDoUpdate({ target: services.id, set: { name: s.name, priceMinor: s.priceMinor, archived: s.archived, updatedAt: new Date() } });
  }

  async delete(owner: OwnerId, id: string): Promise<void> {
    await this.db.delete(services).where(and(eq(services.ownerId, owner), eq(services.id, id)));
  }
}
