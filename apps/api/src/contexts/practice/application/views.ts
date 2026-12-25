import type { ClientDetail, ClientPackage as PackageView, SessionDetail, SessionView } from '@psynote/contracts';
import type { LocalNow } from '../../../shared-kernel/application/clock.js';
import type { Client } from '../domain/client.js';
import type { Session } from '../domain/session.js';

export function sessionView(s: Session, client: Client | undefined, defaultDur: number, now: LocalNow): SessionView {
  const p = s.snapshot();
  return {
    id: p.id,
    clientId: p.clientId,
    clientName: client?.name ?? '—',
    clientTimezone: client?.timezone ?? null,
    seriesId: p.seriesId,
    date: p.date,
    time: p.time,
    durationMin: p.durationMin ?? defaultDur,
    priceMinor: p.priceMinor,
    paymentMethod: p.paymentMethod,
    paid: p.paid,
    packageId: p.packageId,
    noPackage: p.noPackage,
    serviceId: p.serviceId,
    serviceName: p.serviceName,
    mode: p.mode ?? client?.mode ?? 'online',
    status: p.status,
    timing: s.timing(now.date, now.minutes, defaultDur),
    recurring: p.seriesId !== null,
    hasNote: p.note !== null,
    load: p.load,
  };
}

export function sessionDetail(
  s: Session,
  client: Client | undefined,
  defaultDur: number,
  now: LocalNow,
  previous: Session | null,
  seriesActive: boolean,
): SessionDetail {
  const p = s.snapshot();
  return {
    ...sessionView(s, client, defaultDur, now),
    recurring: p.seriesId !== null && seriesActive,
    note: p.note ?? { did: '', obs: '', hw: '', plan: '' },
    techniques: p.techniques,
    goalMarks: p.goalMarks,
    previousNote: previous
      ? {
          sessionId: previous.id,
          date: previous.date,
          hw: previous.note?.hw ?? '',
          plan: previous.note?.plan ?? '',
        }
      : null,
    goals: (client?.goals ?? []).map((g) => ({ id: g.id, text: g.text })),
  };
}

export interface ClientStats {
  sessionsDone: number;
  /** Scheduled meetings that have not finished yet (incl. weekly-series occurrences already created). */
  sessionsPlanned: number;
  noShows: number;
  paidMinor: number;
  debtMinor: number;
  firstDate: string | null;
  lastDate: string | null;
  next: Session | null;
}

/** Legacy `cstats`: meetings, received and debt include the client's prior history. */
export function clientStats(client: Client, sessions: readonly Session[], defaultDur: number, now: LocalNow): ClientStats {
  const mine = sessions
    .filter((s) => s.clientId === client.id && s.status !== 'cancelled')
    .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
  const finished = mine.filter((s) => s.timing(now.date, now.minutes, defaultDur) === 'done');
  const done = finished.filter((s) => s.status === 'scheduled');
  const prior = client.snapshot().priorHistory;
  const packagesMinor = client.packages.reduce((a, p) => a + p.priceMinor, 0);
  const paidMinor =
    prior.receivedMinor + done.filter((s) => s.paid && !s.packageId).reduce((a, s) => a + s.priceMinor, 0) + packagesMinor;
  const debtMinor = prior.debtMinor + done.filter((s) => !s.paid).reduce((a, s) => a + s.priceMinor, 0);
  const upcoming = mine.filter((s) => s.status === 'scheduled' && s.timing(now.date, now.minutes, defaultDur) !== 'done');
  const next = upcoming[0] ?? null;
  return {
    sessionsDone: prior.count + done.length,
    sessionsPlanned: upcoming.length,
    noShows: finished.filter((s) => s.status === 'no_show').length,
    paidMinor,
    debtMinor,
    firstDate: done[0]?.date ?? null,
    lastDate: done[done.length - 1]?.date ?? null,
    next,
  };
}

export function clientDetail(client: Client, stats: ClientStats, used: ReadonlyMap<string, number>): ClientDetail {
  const p = client.snapshot();
  const packages: PackageView[] = p.packages
    .map((pkg) => ({
      id: pkg.id,
      sessionsCount: pkg.sessionsCount,
      used: used.get(pkg.id) ?? 0,
      priceMinor: pkg.priceMinor,
      purchasedOn: pkg.purchasedOn,
    }))
    .sort((a, b) => (a.purchasedOn < b.purchasedOn ? 1 : -1));
  return {
    id: p.id,
    name: p.name,
    contact: p.contact,
    mode: p.mode,
    timezone: p.timezone,
    request: p.request,
    priorHistory: p.priorHistory,
    identity: p.identity,
    archive: p.archive,
    goals: [...p.goals].sort((a, b) => a.sort - b.sort),
    packages,
    stats: {
      sessionsDone: stats.sessionsDone,
      noShows: stats.noShows,
      paidMinor: stats.paidMinor,
      debtMinor: stats.debtMinor,
      firstDate: stats.firstDate,
      lastDate: stats.lastDate,
    },
    createdAt: p.createdAt.toISOString(),
  };
}
