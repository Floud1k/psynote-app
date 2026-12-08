import { Inject, Injectable } from '@nestjs/common';
import type {
  Availability,
  AvailabilityQuery,
  CalendarView,
  ServiceRequest,
  SessionDetail,
  SessionsQuery,
  SessionView,
  TodayView,
  WorkSettings,
} from '@psynote/contracts';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { addDays, daysInMonth, monthEnd, monthStart, toMinutes } from '../../../shared-kernel/domain/local-date.js';
import type { Client } from '../domain/client.js';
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
import { overlaps, slotStates } from '../domain/services/availability.js';
import type { Session } from '../domain/session.js';
import { OWNER_TIME, type OwnerTime } from './owner-time.js';
import { ReconcileService } from './reconcile.service.js';
import { sessionDetail, sessionView } from './views.js';

export const DAY_NOTE_DATES = Symbol('DayNoteDates');
/** Dates that carry a day note (journal context), for calendar markers. */
export interface DayNoteDates {
  datesBetween(owner: OwnerId, from: string, to: string): Promise<Set<string>>;
}

const byStart = (a: Session, b: Session) => (a.date + a.time < b.date + b.time ? -1 : a.date + a.time > b.date + b.time ? 1 : 0);

@Injectable()
export class ScheduleService {
  constructor(
    @Inject(CLIENT_REPOSITORY) private readonly clients: ClientRepository,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(SERIES_REPOSITORY) private readonly series: SeriesRepository,
    @Inject(SCHEDULE_REPOSITORY) private readonly schedules: WorkScheduleRepository,
    @Inject(SERVICE_REPOSITORY) private readonly services: ServiceRepository,
    @Inject(OWNER_TIME) private readonly time: OwnerTime,
    @Inject(DAY_NOTE_DATES) private readonly dayNotes: DayNoteDates,
    private readonly reconciler: ReconcileService,
  ) {}

  /* ───── work settings ───── */

  async getWorkSettings(owner: OwnerId): Promise<WorkSettings> {
    const s = (await this.schedules.get(owner)).snapshot();
    return { workDays: s.workDays, defaultDurationMin: s.defaultDurationMin, slots: s.slots };
  }

  async updateWorkSettings(owner: OwnerId, req: WorkSettings): Promise<WorkSettings> {
    const s = await this.schedules.get(owner);
    s.update(req);
    await this.schedules.save(s);
    return this.getWorkSettings(owner);
  }

  async listVacations(owner: OwnerId) {
    return (await this.schedules.get(owner)).vacations;
  }

  async addVacation(owner: OwnerId, from: string, to: string) {
    const s = await this.schedules.get(owner);
    const v = s.addVacation(from, to);
    await this.schedules.save(s);
    return v;
  }

  async removeVacation(owner: OwnerId, id: string) {
    const s = await this.schedules.get(owner);
    s.removeVacation(id);
    await this.schedules.save(s);
  }

  /* ───── services ───── */

  async listServices(owner: OwnerId): Promise<ServiceData[]> {
    return (await this.services.list(owner)).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }

  async createService(owner: OwnerId, req: ServiceRequest): Promise<ServiceData> {
    if (await this.services.findByName(owner, req.name)) throw DomainError.conflict('Такая услуга уже есть');
    const s = { id: newId(), ownerId: owner, name: req.name, priceMinor: req.priceMinor, archived: false };
    await this.services.save(s);
    return s;
  }

  async updateService(owner: OwnerId, id: string, req: Partial<ServiceRequest> & { archived?: boolean }): Promise<ServiceData> {
    const s = await this.services.find(owner, id);
    if (!s) throw DomainError.notFound('Услуга');
    if (req.name && req.name.toLowerCase() !== s.name.toLowerCase() && (await this.services.findByName(owner, req.name)))
      throw DomainError.conflict('Такая услуга уже есть');
    const next = { ...s, ...req };
    await this.services.save(next);
    return next;
  }

  async deleteService(owner: OwnerId, id: string): Promise<void> {
    if (!(await this.services.find(owner, id))) throw DomainError.notFound('Услуга');
    await this.services.delete(owner, id);
  }

  /* ───── reads ───── */

  async availability(owner: OwnerId, q: AvailabilityQuery): Promise<Availability> {
    const [schedule, now, day] = await Promise.all([
      this.schedules.get(owner),
      this.time.now(owner),
      this.sessions.list(owner, { from: q.date, to: q.date }),
    ]);
    const busy = day
      .filter((s) => s.status === 'scheduled')
      .map((s) => ({ id: s.id, time: s.time, durationMin: s.duration(schedule.defaultDurationMin) }));
    return {
      date: q.date,
      dayOff: schedule.dayOff(q.date),
      slots: slotStates({
        date: q.date,
        slots: schedule.slots,
        durationMin: q.durationMin ?? schedule.defaultDurationMin,
        busy,
        today: now.date,
        nowMinutes: now.minutes,
        ...(q.excludeSessionId ? { excludeId: q.excludeSessionId } : {}),
      }),
    };
  }

  async listSessions(owner: OwnerId, q: SessionsQuery): Promise<SessionView[]> {
    await this.reconciler.reconcile(owner);
    const [list, clients, schedule, now] = await Promise.all([
      this.sessions.list(owner, { from: q.from, to: q.to, includeCancelled: q.includeCancelled, ...(q.clientId ? { clientId: q.clientId } : {}) }),
      this.clientMap(owner),
      this.schedules.get(owner),
      this.time.now(owner),
    ]);
    return list.sort(byStart).map((s) => sessionView(s, clients.get(s.clientId), schedule.defaultDurationMin, now));
  }

  async sessionDetail(owner: OwnerId, id: string): Promise<SessionDetail> {
    const s = await this.sessions.find(owner, id);
    if (!s) throw DomainError.notFound('Запись');
    const [client, schedule, now, history] = await Promise.all([
      this.clients.find(owner, s.clientId),
      this.schedules.get(owner),
      this.time.now(owner),
      this.sessions.list(owner, { clientId: s.clientId, to: s.date }),
    ]);
    // Previous session of this client with homework or a plan (legacy prevNoteOf).
    const previous =
      history
        .filter((x) => x.id !== s.id && x.date + x.time < s.date + s.time && x.hasHomeworkOrPlan())
        .sort(byStart)
        .pop() ?? null;
    const series = s.seriesId ? await this.series.find(owner, s.seriesId) : null;
    return sessionDetail(s, client ?? undefined, schedule.defaultDurationMin, now, previous, !!series?.active);
  }

  async today(owner: OwnerId): Promise<TodayView> {
    await this.reconciler.reconcile(owner);
    const [schedule, now, clients] = await Promise.all([
      this.schedules.get(owner),
      this.time.now(owner),
      this.clientMap(owner),
    ]);
    const dur = schedule.defaultDurationMin;
    const weekEnd = addDays(now.date, 6);
    const [upcoming, past] = await Promise.all([
      this.sessions.list(owner, { from: now.date }),
      this.sessions.list(owner, { to: now.date }),
    ]);
    const view = (s: Session) => sessionView(s, clients.get(s.clientId), dur, now);
    const scheduled = upcoming.filter((s) => s.status === 'scheduled').sort(byStart);
    const todays = upcoming.filter((s) => s.date === now.date).sort(byStart);
    const next = scheduled.find((s) => s.timing(now.date, now.minutes, dur) !== 'done') ?? null;
    const unpaid = past
      .filter((s) => s.status === 'scheduled' && !s.paid && s.timing(now.date, now.minutes, dur) === 'done')
      .sort(byStart)
      .reverse();
    const dayOff = schedule.dayOff(now.date);
    const busy = todays
      .filter((s) => s.status === 'scheduled')
      .map((s) => ({ id: s.id, time: s.time, durationMin: s.duration(dur) }));
    const freeSlots = dayOff
      ? []
      : schedule.slots.filter((t) => !overlaps(t, dur, busy) && toMinutes(t) > now.minutes);
    const week = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(now.date, i);
      return {
        date,
        count: scheduled.filter((s) => s.date === date).length,
        dayOff: schedule.dayOff(date),
      };
    }).filter((d) => d.date <= weekEnd);
    return {
      date: now.date,
      now: now.time,
      next: next ? view(next) : null,
      sessions: todays.map(view),
      unpaid: unpaid.map(view),
      freeSlots,
      dayOff,
      week,
    };
  }

  async calendar(owner: OwnerId, month: string): Promise<CalendarView> {
    await this.reconciler.reconcile(owner);
    const from = monthStart(month);
    const to = monthEnd(month);
    const [schedule, list, notes] = await Promise.all([
      this.schedules.get(owner),
      this.sessions.list(owner, { from, to, includeCancelled: true }),
      this.dayNotes.datesBetween(owner, from, to),
    ]);
    return {
      month,
      days: Array.from({ length: daysInMonth(month) }, (_, i) => {
        const date = addDays(from, i);
        const day = list.filter((s) => s.date === date);
        return {
          date,
          sessions: day.filter((s) => s.status !== 'cancelled').length,
          cancelled: day.filter((s) => s.status === 'cancelled').length,
          dayOff: schedule.dayOff(date),
          hasNote: notes.has(date),
        };
      }),
    };
  }

  private async clientMap(owner: OwnerId): Promise<Map<string, Client>> {
    return new Map((await this.clients.list(owner)).map((c) => [c.id, c]));
  }
}
