import { Inject, Injectable, Logger } from '@nestjs/common';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { ownerState } from '../../../infrastructure/db/schema/index.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import type { ActivityTracker } from '../application/activity.js';

const EVERY_MS = 10 * 60 * 1000;

@Injectable()
export class DrizzleActivityTracker implements ActivityTracker {
  private readonly last = new Map<string, number>();
  private readonly logger = new Logger('Activity');

  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  touch(userId: string): void {
    const now = this.clock.now();
    const prev = this.last.get(userId) ?? 0;
    if (now.getTime() - prev < EVERY_MS) return;
    this.last.set(userId, now.getTime());
    // Fire-and-forget on the root pool: never part of a request transaction.
    this.database.root
      .insert(ownerState)
      .values({ ownerId: userId, lastActivityAt: now })
      .onConflictDoUpdate({ target: ownerState.ownerId, set: { lastActivityAt: now } })
      .catch((e: Error) => this.logger.warn(`activity write failed: ${e.message}`));
  }
}
