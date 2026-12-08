import { Inject, Injectable } from '@nestjs/common';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { OWNER_TIME, type OwnerTime } from '../../practice/application/owner-time.js';
import { ReconcileService } from '../../practice/application/reconcile.service.js';
import {
  CLIENT_REPOSITORY,
  SCHEDULE_REPOSITORY,
  SESSION_REPOSITORY,
  type ClientRepository,
  type SessionRepository,
  type WorkScheduleRepository,
} from '../../practice/domain/ports.js';
import type { LedgerSession, PracticeLedger } from '../domain/ports.js';

/** Anti-corruption layer: exposes practice sessions to finance as plain ledger facts. */
@Injectable()
export class PracticeLedgerAdapter implements PracticeLedger {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessionRepo: SessionRepository,
    @Inject(CLIENT_REPOSITORY) private readonly clients: ClientRepository,
    @Inject(SCHEDULE_REPOSITORY) private readonly schedules: WorkScheduleRepository,
    @Inject(OWNER_TIME) private readonly time: OwnerTime,
    private readonly reconciler: ReconcileService,
  ) {}

  async today(owner: OwnerId) {
    const now = await this.time.now(owner);
    return { date: now.date, month: now.date.slice(0, 7) };
  }

  async sessions(owner: OwnerId, from: string, to: string): Promise<LedgerSession[]> {
    await this.reconciler.reconcile(owner);
    const [list, schedule, now] = await Promise.all([
      this.sessionRepo.list(owner, { from, to }),
      this.schedules.get(owner),
      this.time.now(owner),
    ]);
    const dur = schedule.defaultDurationMin;
    return list
      .filter((s) => s.status !== 'cancelled')
      .map((s) => {
        const p = s.snapshot();
        return {
          clientId: p.clientId,
          date: p.date,
          minutes: s.duration(dur),
          priceMinor: p.priceMinor,
          paid: p.paid,
          charged: p.packageId !== null,
          status: p.status as 'scheduled' | 'no_show',
          done: s.timing(now.date, now.minutes, dur) === 'done',
          load: p.load,
          techniques: p.techniques,
        };
      });
  }

  async packageSales(owner: OwnerId, from: string, to: string) {
    const clients = await this.clients.list(owner);
    return clients.flatMap((c) =>
      c.packages.filter((p) => p.purchasedOn >= from && p.purchasedOn <= to).map((p) => ({ date: p.purchasedOn, priceMinor: p.priceMinor })),
    );
  }
}
