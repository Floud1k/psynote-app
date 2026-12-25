import { Inject, Injectable } from '@nestjs/common';
import type {
  ArchiveClientRequest,
  ClientDetail,
  ClientDocumentation,
  ClientListQuery,
  ClientNoteRequest,
  ClientProgress,
  ClientSummary,
  ClientTechniqueStat,
  CreateClientRequest,
  PackageRequest,
  RecordScaleRequest,
  SessionView,
  UpdateClientRequest,
} from '@psynote/contracts';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { EVENT_BUS, type EventBus } from '../../../shared-kernel/application/event-bus.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { Client, type ClientArchived } from '../domain/client.js';
import {
  CLIENT_NOTE_REPOSITORY,
  CLIENT_REPOSITORY,
  SCALE_REPOSITORY,
  SCHEDULE_REPOSITORY,
  SERIES_REPOSITORY,
  SESSION_REPOSITORY,
  type ClientNoteData,
  type ClientNoteRepository,
  type ClientRepository,
  type ScaleRepository,
  type SeriesRepository,
  type SessionRepository,
  type WorkScheduleRepository,
} from '../domain/ports.js';
import { ScaleResult } from '../domain/scales.js';
import { OWNER_TIME, type OwnerTime } from './owner-time.js';
import { ReconcileService } from './reconcile.service.js';
import { SessionsService } from './sessions.service.js';
import { clientDetail, clientStats, sessionView } from './views.js';

const snippet = (text: string, q: string): string => {
  const i = text.toLowerCase().indexOf(q);
  const start = Math.max(0, i - 40);
  return (start > 0 ? '…' : '') + text.slice(start, i + q.length + 60).trim() + (i + q.length + 60 < text.length ? '…' : '');
};

@Injectable()
export class ClientsService {
  constructor(
    @Inject(CLIENT_REPOSITORY) private readonly clients: ClientRepository,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(SERIES_REPOSITORY) private readonly series: SeriesRepository,
    @Inject(SCHEDULE_REPOSITORY) private readonly schedules: WorkScheduleRepository,
    @Inject(CLIENT_NOTE_REPOSITORY) private readonly notes: ClientNoteRepository,
    @Inject(SCALE_REPOSITORY) private readonly scales: ScaleRepository,
    @Inject(OWNER_TIME) private readonly time: OwnerTime,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    private readonly reconciler: ReconcileService,
    private readonly sessionsService: SessionsService,
  ) {
    // Archiving ends the client's weekly series.
    this.events.subscribe<ClientArchived>('practice.client_archived', async (e) => {
      for (const s of await this.series.listActiveForClient(e.ownerId, e.clientId))
        await this.sessionsService.stopSeriesAfter(e.ownerId, s, e.date);
    });
  }

  async require(owner: OwnerId, id: string): Promise<Client> {
    const c = await this.clients.find(owner, id);
    if (!c) throw DomainError.notFound('Клиент');
    return c;
  }

  async create(owner: OwnerId, req: CreateClientRequest): Promise<Client> {
    const c = Client.create({ ownerId: owner, ...req, now: this.clock.now() });
    await this.clients.save(c);
    return c;
  }

  async list(owner: OwnerId, q: ClientListQuery): Promise<ClientSummary[]> {
    await this.reconciler.reconcile(owner);
    const [all, sessions, schedule, now] = await Promise.all([
      this.clients.list(owner),
      this.sessions.list(owner, {}),
      this.schedules.get(owner),
      this.time.now(owner),
    ]);
    const query = q.q?.trim().toLowerCase() ?? '';
    // Encrypted columns: search happens here, after decryption, within this owner's data only.
    const matches = new Map<string, string>();
    if (query.length >= 3 && q.searchNotes) {
      for (const n of await this.notes.listAll(owner))
        if (!matches.has(n.clientId) && n.text.toLowerCase().includes(query)) matches.set(n.clientId, snippet(n.text, query));
      for (const s of sessions) {
        const note = s.note;
        if (!note || matches.has(s.clientId)) continue;
        const text = [note.did, note.obs, note.hw, note.plan].join('\n');
        if (text.toLowerCase().includes(query)) matches.set(s.clientId, snippet(text, query));
      }
      for (const c of all) {
        const req = c.snapshot().request;
        if (!matches.has(c.id) && req.toLowerCase().includes(query)) matches.set(c.id, snippet(req, query));
      }
    }
    return all
      .filter((c) => (q.status === 'all' ? true : q.status === 'archived' ? c.archived : !c.archived || !!query))
      .filter((c) => !query || c.name.toLowerCase().includes(query) || matches.has(c.id))
      .map((c) => {
        const st = clientStats(c, sessions, schedule.defaultDurationMin, now);
        const p = c.snapshot();
        return {
          id: c.id,
          name: c.name,
          contact: p.contact,
          mode: p.mode,
          timezone: p.timezone,
          archived: c.archived,
          sessionsDone: st.sessionsDone,
          sessionsPlanned: st.sessionsPlanned,
          nextSession: st.next ? { id: st.next.id, date: st.next.date, time: st.next.time } : null,
          debtMinor: st.debtMinor,
          match: matches.get(c.id) ?? null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  }

  async detail(owner: OwnerId, id: string): Promise<ClientDetail> {
    await this.reconciler.reconcile(owner);
    const c = await this.require(owner, id);
    const [sessions, schedule, now, used] = await Promise.all([
      this.sessions.list(owner, { clientId: id }),
      this.schedules.get(owner),
      this.time.now(owner),
      this.clients.packageUsage(owner),
    ]);
    return clientDetail(c, clientStats(c, sessions, schedule.defaultDurationMin, now), used);
  }

  async update(owner: OwnerId, id: string, req: UpdateClientRequest): Promise<Client> {
    const c = await this.require(owner, id);
    c.update(req);
    await this.clients.save(c);
    return c;
  }

  async delete(owner: OwnerId, id: string): Promise<void> {
    await this.require(owner, id);
    await this.clients.delete(owner, id);
  }

  async archive(owner: OwnerId, id: string, req: ArchiveClientRequest): Promise<Client> {
    return this.tx.run(async () => {
      const c = await this.require(owner, id);
      c.archiveOn(req, this.clock.now());
      await this.clients.save(c);
      await this.events.publish(c.pullEvents());
      return c;
    });
  }

  async unarchive(owner: OwnerId, id: string): Promise<Client> {
    const c = await this.require(owner, id);
    c.unarchive();
    await this.clients.save(c);
    return c;
  }

  async addGoal(owner: OwnerId, clientId: string, text: string) {
    const c = await this.require(owner, clientId);
    const g = c.addGoal(text);
    await this.clients.save(c);
    return g;
  }

  async updateGoal(owner: OwnerId, clientId: string, goalId: string, text: string) {
    const c = await this.require(owner, clientId);
    c.updateGoal(goalId, text);
    await this.clients.save(c);
  }

  async removeGoal(owner: OwnerId, clientId: string, goalId: string) {
    const c = await this.require(owner, clientId);
    c.removeGoal(goalId);
    await this.clients.save(c);
  }

  async addPackage(owner: OwnerId, clientId: string, req: PackageRequest) {
    const c = await this.require(owner, clientId);
    const pkg = c.addPackage(req);
    await this.clients.save(c);
    await this.reconciler.reconcile(owner);
    return pkg;
  }

  async removePackage(owner: OwnerId, clientId: string, packageId: string) {
    const c = await this.require(owner, clientId);
    c.removePackage(packageId);
    await this.clients.save(c);
  }

  /* ───── notes ───── */

  async listNotes(owner: OwnerId, clientId: string): Promise<ClientNoteData[]> {
    await this.require(owner, clientId);
    return (await this.notes.list(owner, clientId)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }

  async addNote(owner: OwnerId, clientId: string, req: ClientNoteRequest): Promise<ClientNoteData> {
    await this.require(owner, clientId);
    const note = { id: newId(), ownerId: owner, clientId, date: req.date, text: req.text };
    await this.notes.save(note);
    return note;
  }

  async updateNote(owner: OwnerId, noteId: string, req: ClientNoteRequest): Promise<ClientNoteData> {
    const note = await this.notes.find(owner, noteId);
    if (!note) throw DomainError.notFound('Заметка');
    const next = { ...note, date: req.date, text: req.text };
    await this.notes.save(next);
    return next;
  }

  async deleteNote(owner: OwnerId, noteId: string): Promise<void> {
    if (!(await this.notes.find(owner, noteId))) throw DomainError.notFound('Заметка');
    await this.notes.delete(owner, noteId);
  }

  /* ───── scales ───── */

  async recordScale(owner: OwnerId, clientId: string, req: RecordScaleRequest): Promise<ScaleResult> {
    await this.require(owner, clientId);
    if (req.type === 'wb') {
      // One wellbeing mark per client per day: the new one replaces the old.
      for (const s of await this.scales.list(owner, clientId))
        if (s.props.type === 'wb' && s.props.date === req.date) await this.scales.delete(owner, s.props.id);
      const r = ScaleResult.wellbeing({ ownerId: owner, clientId, date: req.date, score: req.score });
      await this.scales.save(r);
      return r;
    }
    const r = ScaleResult.questionnaire({ ownerId: owner, clientId, type: req.type, date: req.date, answers: req.answers });
    await this.scales.save(r);
    return r;
  }

  async listScales(owner: OwnerId, clientId: string): Promise<ScaleResult[]> {
    await this.require(owner, clientId);
    return (await this.scales.list(owner, clientId)).sort((a, b) =>
      a.props.date === b.props.date ? (a.props.id < b.props.id ? -1 : 1) : a.props.date < b.props.date ? -1 : 1,
    );
  }

  async deleteScale(owner: OwnerId, id: string): Promise<void> {
    if (!(await this.scales.find(owner, id))) throw DomainError.notFound('Результат');
    await this.scales.delete(owner, id);
  }

  /* ───── client card read models ───── */

  async history(owner: OwnerId, clientId: string): Promise<SessionView[]> {
    await this.reconciler.reconcile(owner);
    const c = await this.require(owner, clientId);
    const [sessions, schedule, now] = await Promise.all([
      this.sessions.list(owner, { clientId, includeCancelled: true }),
      this.schedules.get(owner),
      this.time.now(owner),
    ]);
    return sessions
      .sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1))
      .map((s) => sessionView(s, c, schedule.defaultDurationMin, now));
  }

  /**
   * Sessions that took place (no cancellations, no-shows or future meetings), oldest first, with
   * their notes, and the client's own notes: the material of the printable documentation.
   */
  async documentation(owner: OwnerId, clientId: string): Promise<ClientDocumentation> {
    const c = await this.require(owner, clientId);
    const [sessions, schedule, now, notes] = await Promise.all([
      this.sessions.list(owner, { clientId }),
      this.schedules.get(owner),
      this.time.now(owner),
      this.notes.list(owner, clientId),
    ]);
    const dur = schedule.defaultDurationMin;
    return {
      sessions: sessions
        .filter((s) => s.status === 'scheduled' && s.timing(now.date, now.minutes, dur) === 'done')
        .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1))
        .map((s) => {
          const p = s.snapshot();
          return {
            id: p.id,
            date: p.date,
            time: p.time,
            durationMin: p.durationMin ?? dur,
            mode: p.mode ?? c.mode,
            status: p.status,
            serviceName: p.serviceName,
            note: p.note ?? { did: '', obs: '', hw: '', plan: '' },
            techniques: p.techniques.map((t) => t.title),
          };
        }),
      notes: notes
        .map((n) => ({ id: n.id, clientId: n.clientId, date: n.date, text: n.text }))
        .sort((a, b) => (a.date < b.date ? -1 : 1)),
    };
  }

  async progress(owner: OwnerId, clientId: string): Promise<ClientProgress> {
    const c = await this.require(owner, clientId);
    const sessions = (await this.sessions.list(owner, { clientId })).sort((a, b) =>
      a.date + a.time < b.date + b.time ? -1 : 1,
    );
    const scales = await this.listScales(owner, clientId);
    return {
      goals: c.goals.map((g) => {
        const marks = sessions.map((s) => s.snapshot().goalMarks[g.id]).filter((m): m is -1 | 0 | 1 => m !== undefined);
        return {
          id: g.id,
          text: g.text,
          marks,
          closer: marks.filter((m) => m === 1).length,
          same: marks.filter((m) => m === 0).length,
          further: marks.filter((m) => m === -1).length,
        };
      }),
      scales: scales.map((s) => ({
        id: s.props.id,
        clientId,
        type: s.props.type,
        date: s.props.date,
        score: s.props.score,
        level: s.level,
        item9: s.props.item9,
      })),
      load: sessions.filter((s) => s.snapshot().load).map((s) => ({ date: s.date, load: s.snapshot().load! })),
    };
  }

  async techniques(owner: OwnerId, clientId: string): Promise<ClientTechniqueStat[]> {
    await this.require(owner, clientId);
    const sessions = await this.sessions.list(owner, { clientId });
    const map = new Map<string, ClientTechniqueStat>();
    for (const s of sessions)
      for (const t of s.snapshot().techniques) {
        const cur = map.get(t.slug) ?? { slug: t.slug, title: t.title, times: 0, worked: 0, partly: 0, failed: 0, lastDate: s.date };
        cur.times += 1;
        if (t.rating === 2) cur.worked += 1;
        if (t.rating === 1) cur.partly += 1;
        if (t.rating === 0) cur.failed += 1;
        if (s.date >= cur.lastDate) {
          cur.lastDate = s.date;
          cur.title = t.title;
        }
        map.set(t.slug, cur);
      }
    return [...map.values()].sort((a, b) => b.times - a.times || (a.lastDate < b.lastDate ? 1 : -1));
  }
}
