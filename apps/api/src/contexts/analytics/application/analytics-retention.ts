import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { EVENT_RETENTION_DAYS } from '../domain/analytics.js';
import { ANALYTICS_STORE, type AnalyticsStore } from '../domain/ports.js';

const EVERY_MS = 24 * 3600_000;

/** Daily purge of raw product events past the retention period (idempotent across replicas). */
@Injectable()
export class AnalyticsRetention implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('Analytics');
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(ANALYTICS_STORE) private readonly store: AnalyticsStore,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.purge(), EVERY_MS);
    this.timer.unref();
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async purge(): Promise<number> {
    try {
      const before = new Date(this.clock.now().getTime() - EVENT_RETENTION_DAYS * 864e5);
      const n = await this.store.purgeEvents(before);
      if (n) this.logger.log(`purged ${n} events older than ${before.toISOString()}`);
      return n;
    } catch (e) {
      this.logger.warn(`purge failed: ${e instanceof Error ? e.message : String(e)}`);
      return 0;
    }
  }
}
