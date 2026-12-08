import { Inject, Injectable } from '@nestjs/common';
import type {
  BookSessionRequest,
  GoalMark,
  PaymentRequest,
  RescheduleSessionRequest,
  SessionNote,
  SessionTechnique,
} from '@psynote/contracts';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { addDays } from '../../../shared-kernel/domain/local-date.js';
import { Client } from '../domain/client.js';
import {
  CLIENT_REPOSITORY,
  SCHEDULE_REPOSITORY,
  SERIES_REPOSITORY,
  SERVICE_REPOSITORY,
  SESSION_REPOSITORY,
  type ClientRepository,
  type SeriesRepository,
  type ServiceData,
  type ServiceRepository,
  type SessionRepository,
  type WorkScheduleRepository,
} from '../domain/ports.js';
import { HORIZON_DAYS, RecurringSeries } from '../domain/series.js';
import { Session } from '../domain/session.js';
import { overlaps } from '../domain/services/availability.js';
import { materializeSeries } from '../domain/services/series-materializer.js';
import type { WorkSchedule } from '../domain/work-schedule.js';
import { OWNER_TIME, type OwnerTime } from './owner-time.js';
import { ReconcileService } from './reconcile.service.js';
import { toMinutes } from '../../../shared-kernel/domain/local-date.js';

@Injectable()
export class SessionsService {
  constructor(
    @Inject(CLIENT_REPOSITORY) private readonly clients: ClientRepository,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(SERIES_REPOSITORY) private readonly series: SeriesRepository,
    @Inject(SCHEDULE_REPOSITORY) private readonly schedules: WorkScheduleRepository,
    @Inject(SERVICE_REPOSITORY) private readonly services: ServiceRepository,
    @Inject(OWNER_TIME) private readonly time: OwnerTime,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    private readonly reconciler: ReconcileService,
  ) {}

  async require(owner: OwnerId, id: string): Promise<Session> {
    const s = await this.sessions.find(owner, id);
    if (!s) throw DomainError.notFound('Запись');
    return s;
  }

  /** Books a session (optionally weekly). Creates the client by name if needed. */
  async book(owner: OwnerId, req: BookSessionRequest): Promise<Session> {
    const session = await this.tx.run(async () => {
      const schedule = await this.schedules.get(owner);
      const client = await this.resolveClient(owner, req);
      client.assertBookable();
      const durationMin = req.durationMin ?? null;
      await this.assertSlotFree(owner, schedule, req.date, req.time, durationMin, null);
      const mode = req.mode ?? client.mode;
      const service = await this.resolveService(owner, req.serviceName ?? null, req.priceMinor);
      if (mode !== client.mode) client.rememberMode(mode);
      await this.clients.save(client);

      let seriesId: string | null = null;
      let rec: RecurringSeries | null = null;
      if (req.repeatWeekly) {
        rec = RecurringSeries.start({
          ownerId: owner,
          clientId: client.id,
          anchorDate: req.date,
          startTime: req.time,
          durationMin,
          priceMinor: req.priceMinor,
          paymentMethod: req.paymentMethod,
          serviceId: service?.id ?? null,
          serviceName: service?.name ?? null,
          mode,
        });
        seriesId = rec.id;
        await this.series.save(rec);
      }
      const s = Session.book({
        ownerId: owner,
        clientId: client.id,
        slot: { date: req.date, time: req.time, durationMin },
        priceMinor: req.priceMinor,
        paymentMethod: req.paymentMethod,
        serviceId: service?.id ?? null,
        serviceName: service?.name ?? null,
        mode,
        seriesId,
      });
      await this.sessions.save(s);
      if (rec) await this.extend(owner, rec, schedule);
      return s;
    });
    return session;
  }

  async reschedule(owner: OwnerId, id: string, req: RescheduleSessionRequest): Promise<Session> {
    return this.tx.run(async () => {
      const s = await this.require(owner, id);
      const schedule = await this.schedules.get(owner);
      const snap = s.snapshot();
      const durationMin = req.durationMin ?? snap.durationMin;
      if (req.date !== snap.date || req.time !== snap.time || durationMin !== snap.durationMin)
        await this.assertSlotFree(owner, schedule, req.date, req.time, durationMin, s.id);
      const service =
        req.serviceName !== undefined
          ? await this.resolveService(owner, req.serviceName, req.priceMinor ?? snap.priceMinor)
          : undefined;
      s.reschedule({ date: req.date, time: req.time, durationMin });
      s.updateTerms({
        ...(req.priceMinor !== undefined ? { priceMinor: req.priceMinor } : {}),
        ...(req.paymentMethod !== undefined ? { paymentMethod: req.paymentMethod } : {}),
        ...(req.mode !== undefined ? { mode: req.mode } : {}),
        ...(service !== undefined ? { serviceId: service?.id ?? null, serviceName: service?.name ?? null } : {}),
      });
      if (req.mode) {
        const client = await this.clients.find(owner, s.clientId);
        if (client && client.mode !== req.mode) {
          client.rememberMode(req.mode);
          await this.clients.save(client);
        }
      }

      const existing = snap.seriesId ? await this.series.find(owner, snap.seriesId) : null;
      const wantsRepeat = req.repeatWeekly ?? Boolean(existing?.active);
      if (existing?.active && (!wantsRepeat || req.scope === 'following')) {
        // Stop the old series from this occurrence on (legacy: un-ticking "постоянный").
        await this.stopSeriesAfter(owner, existing, snap.date);
        s.detachFromSeries();
      }
      if (wantsRepeat && (!existing?.active || req.scope === 'following')) {
        const snap2 = s.snapshot();
        const rec = RecurringSeries.start({
          ownerId: owner,
          clientId: s.clientId,
          anchorDate: snap2.date,
          startTime: snap2.time,
          durationMin: snap2.durationMin,
          priceMinor: snap2.priceMinor,
          paymentMethod: snap2.paymentMethod,
          serviceId: snap2.serviceId,
          serviceName: snap2.serviceName,
          mode: snap2.mode,
        });
        await this.series.save(rec);
        s.attachToSeries(rec.id);
        await this.sessions.save(s);
        await this.extend(owner, rec, schedule);
        return s;
      }
      await this.sessions.save(s);
      return s;
    });
  }

  async stopSeries(owner: OwnerId, seriesId: string, fromDate?: string): Promise<void> {
    await this.tx.run(async () => {
      const rec = await this.series.find(owner, seriesId);
      if (!rec) throw DomainError.notFound('Серия');
      const today = (await this.time.now(owner)).date;
      await this.stopSeriesAfter(owner, rec, fromDate ?? addDays(today, -1));
    });
  }

  /** Stops a series and cancels its unpaid scheduled occurrences after `date`. */
  async stopSeriesAfter(owner: OwnerId, rec: RecurringSeries, date: string): Promise<void> {
    rec.stop(date);
    await this.series.save(rec);
    const future = await this.sessions.futureOfSeries(owner, rec.id, date);
    for (const f of future) f.cancel();
    if (future.length) await this.sessions.saveMany(future);
  }

  async setPayment(owner: OwnerId, id: string, req: PaymentRequest): Promise<Session> {
    const s = await this.require(owner, id);
    s.setPaid(req.paid, req.paymentMethod, req.priceMinor);
    await this.sessions.save(s);
    return s;
  }

  async setNoPackage(owner: OwnerId, id: string, noPackage: boolean): Promise<Session> {
    const s = await this.require(owner, id);
    s.setNoPackage(noPackage);
    await this.sessions.save(s);
    if (!noPackage) await this.reconciler.reconcile(owner);
    return (await this.sessions.find(owner, id))!;
  }

  async cancel(owner: OwnerId, id: string): Promise<Session> {
    const s = await this.require(owner, id);
    s.cancel();
    await this.sessions.save(s);
    return s;
  }

  async noShow(owner: OwnerId, id: string): Promise<Session> {
    const s = await this.require(owner, id);
    s.markNoShow();
    await this.sessions.save(s);
    return s;
  }

  async restore(owner: OwnerId, id: string): Promise<Session> {
    return this.tx.run(async () => {
      const s = await this.require(owner, id);
      if (s.status === 'cancelled') {
        const schedule = await this.schedules.get(owner);
        const snap = s.snapshot();
        await this.assertSlotFree(owner, schedule, snap.date, snap.time, snap.durationMin, s.id, false);
      }
      s.restoreScheduled();
      await this.sessions.save(s);
      return s;
    });
  }

  async setNote(owner: OwnerId, id: string, note: SessionNote): Promise<Session> {
    const s = await this.require(owner, id);
    s.setNote(note);
    await this.sessions.save(s);
    return s;
  }

  async setTechniques(owner: OwnerId, id: string, list: SessionTechnique[]): Promise<Session> {
    const s = await this.require(owner, id);
    s.setTechniques(list);
    await this.sessions.save(s);
    return s;
  }

  async setGoalMarks(owner: OwnerId, id: string, marks: Record<string, GoalMark>): Promise<Session> {
    const s = await this.require(owner, id);
    const client = await this.clients.find(owner, s.clientId);
    s.setGoalMarks(marks, (g) => !!client?.hasGoal(g));
    await this.sessions.save(s);
    return s;
  }

  async setLoad(owner: OwnerId, id: string, load: number | null): Promise<Session> {
    const s = await this.require(owner, id);
    s.setLoad(load);
    await this.sessions.save(s);
    return s;
  }

  async delete(owner: OwnerId, id: string): Promise<void> {
    await this.require(owner, id);
    await this.sessions.delete(owner, id);
  }

  private async extend(owner: OwnerId, rec: RecurringSeries, schedule: WorkSchedule): Promise<void> {
    const today = (await this.time.now(owner)).date;
    const until = addDays(today > rec.snapshot().anchorDate ? today : rec.snapshot().anchorDate, HORIZON_DAYS);
    const created = materializeSeries(rec, schedule, until, owner);
    await this.sessions.insertOccurrences(created);
    await this.series.save(rec);
  }

  private async resolveClient(owner: OwnerId, req: BookSessionRequest): Promise<Client> {
    if (req.clientId) {
      const c = await this.clients.find(owner, req.clientId);
      if (!c) throw DomainError.notFound('Клиент');
      return c;
    }
    const name = req.newClientName!.trim();
    const existing = (await this.clients.list(owner)).find(
      (c) => c.name.toLowerCase() === name.toLowerCase() && !c.archived,
    );
    if (existing) return existing;
    return Client.create({ ownerId: owner, name, mode: req.mode ?? 'online', now: this.clock.now() });
  }

  /** Finds or creates the service by name and remembers its last price (legacy behaviour). */
  private async resolveService(owner: OwnerId, name: string | null, priceMinor: number): Promise<ServiceData | null> {
    const n = name?.trim();
    if (!n) return null;
    const found = await this.services.findByName(owner, n);
    const service: ServiceData = found
      ? { ...found, priceMinor, archived: false }
      : { id: newId(), ownerId: owner, name: n.slice(0, 120), priceMinor, archived: false };
    await this.services.save(service);
    return service;
  }

  private async assertSlotFree(
    owner: OwnerId,
    schedule: WorkSchedule,
    date: string,
    time: string,
    durationMin: number | null,
    excludeId: string | null,
    checkPast = true,
  ): Promise<void> {
    const now = await this.time.now(owner);
    if (checkPast && (date < now.date || (date === now.date && toMinutes(time) <= now.minutes)))
      throw DomainError.rule('Нельзя записать на прошедшее время');
    const day = await this.sessions.list(owner, { from: date, to: date });
    const busy = day
      .filter((x) => x.id !== excludeId && x.status === 'scheduled')
      .map((x) => ({ id: x.id, time: x.time, durationMin: x.duration(schedule.defaultDurationMin) }));
    if (overlaps(time, durationMin ?? schedule.defaultDurationMin, busy))
      throw new DomainError('SLOT_TAKEN', 'Это время уже занято');
  }
}
