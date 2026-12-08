import { Inject, Injectable } from '@nestjs/common';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { addDays } from '../../../shared-kernel/domain/local-date.js';
import {
  CLIENT_REPOSITORY,
  SCHEDULE_REPOSITORY,
  SERIES_REPOSITORY,
  SESSION_REPOSITORY,
  type ClientRepository,
  type SeriesRepository,
  type SessionRepository,
  type WorkScheduleRepository,
} from '../domain/ports.js';
import { HORIZON_DAYS } from '../domain/series.js';
import { allocatePackages } from '../domain/services/package-allocator.js';
import { materializeSeries } from '../domain/services/series-materializer.js';
import { OWNER_TIME, type OwnerTime } from './owner-time.js';

/**
 * Keeps derived state current, replacing the legacy render-time side effects:
 *  1. charges finished unpaid sessions to prepaid packages;
 *  2. extends weekly series to the horizon.
 * Idempotent and cheap; runs after mutations and before schedule reads.
 */
@Injectable()
export class ReconcileService {
  constructor(
    @Inject(CLIENT_REPOSITORY) private readonly clients: ClientRepository,
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
    @Inject(SERIES_REPOSITORY) private readonly series: SeriesRepository,
    @Inject(SCHEDULE_REPOSITORY) private readonly schedules: WorkScheduleRepository,
    @Inject(OWNER_TIME) private readonly time: OwnerTime,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
  ) {}

  async reconcile(owner: OwnerId): Promise<void> {
    await this.tx.run(async () => {
      const now = await this.time.now(owner);
      const schedule = await this.schedules.get(owner);
      const clients = await this.clients.list(owner);

      // 1. Package allocation.
      const withPackages = clients.filter((c) => c.packages.length > 0);
      if (withPackages.length) {
        const used = await this.clients.packageUsage(owner);
        const candidates = await this.sessions.allocationCandidates(
          owner,
          withPackages.map((c) => c.id),
          now.date,
        );
        const byClient = new Map<string, typeof candidates>();
        for (const s of candidates) {
          if (s.timing(now.date, now.minutes, schedule.defaultDurationMin) !== 'done') continue;
          byClient.set(s.clientId, [...(byClient.get(s.clientId) ?? []), s]);
        }
        const changed = [];
        for (const c of withPackages) {
          const list = byClient.get(c.id);
          if (!list?.length) continue;
          const assign = allocatePackages(c.packages, used, list);
          for (const s of list) {
            const pkg = assign.get(s.id);
            if (!pkg) continue;
            s.chargeToPackage(pkg);
            used.set(pkg, (used.get(pkg) ?? 0) + 1);
            changed.push(s);
          }
        }
        if (changed.length) await this.sessions.saveMany(changed);
      }

      // 2. Series extension (archived clients' series are stopped on archive).
      const until = addDays(now.date, HORIZON_DAYS);
      const archived = new Set(clients.filter((c) => c.archived).map((c) => c.id));
      for (const s of await this.series.listActive(owner)) {
        if (archived.has(s.clientId) || s.materializedUntil >= until) continue;
        const created = materializeSeries(s, schedule, until, owner);
        await this.sessions.insertOccurrences(created);
        await this.series.save(s);
      }
    });
  }
}
