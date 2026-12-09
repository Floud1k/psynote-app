import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { analyticsEvents, analyticsSessions, userAcquisition, users } from '../../../infrastructure/db/schema/index.js';
import type { Acquisition, AnalyticsStore, VisitBatch } from '../domain/ports.js';

@Injectable()
export class DrizzleAnalyticsStore implements AnalyticsStore {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async append(b: VisitBatch): Promise<void> {
    const screens = b.events.filter((e) => e.name === 'screen.view' && e.screen);
    const first = b.events[0]?.at ?? b.seenAt;
    const last = b.events.at(-1)?.at ?? b.seenAt;
    const seen = last > b.seenAt ? last : b.seenAt;
    await this.database.run(async () => {
      const db = this.database.db;
      if (b.events.length)
        await db.insert(analyticsEvents).values(
          b.events.map((e) => ({ at: e.at, userId: b.userId, anonId: b.anonId, sessionId: b.sessionId, name: e.name, screen: e.screen, props: e.props })),
        );
      await db
        .insert(analyticsSessions)
        .values({
          id: b.sessionId,
          userId: b.userId,
          anonId: b.anonId,
          startedAt: first,
          lastSeenAt: seen,
          activeMs: b.activeMs,
          events: b.events.length,
          entryScreen: screens[0]?.screen ?? null,
          exitScreen: screens.at(-1)?.screen ?? null,
          device: b.device,
          displayMode: b.displayMode,
          lang: b.lang,
          appVersion: b.appVersion,
        })
        .onConflictDoUpdate({
          target: analyticsSessions.id,
          set: {
            // Signing in during a visit attaches it to the account; it is never moved to another one.
            userId: sql`coalesce(${analyticsSessions.userId}, excluded.user_id)`,
            startedAt: sql`least(${analyticsSessions.startedAt}, excluded.started_at)`,
            lastSeenAt: sql`greatest(${analyticsSessions.lastSeenAt}, excluded.last_seen_at)`,
            activeMs: sql`least(${analyticsSessions.activeMs} + excluded.active_ms, 86400000)`,
            events: sql`${analyticsSessions.events} + excluded.events`,
            entryScreen: sql`coalesce(${analyticsSessions.entryScreen}, excluded.entry_screen)`,
            exitScreen: sql`coalesce(excluded.exit_screen, ${analyticsSessions.exitScreen})`,
            displayMode: sql`excluded.display_mode`,
          },
          // Ignore batches that claim a visit of another account.
          setWhere: sql`${analyticsSessions.userId} is null or excluded.user_id is null or ${analyticsSessions.userId} = excluded.user_id`,
        });
    });
  }

  async saveAcquisition(a: Acquisition): Promise<boolean> {
    const rows = await this.database.db.insert(userAcquisition).values(a).onConflictDoNothing().returning({ id: userAcquisition.userId });
    return rows.length > 0;
  }

  async linkDevice(anonId: string, userId: string, since: Date): Promise<void> {
    await this.database.run(async () => {
      const db = this.database.db;
      await db
        .update(analyticsEvents)
        .set({ userId })
        .where(and(eq(analyticsEvents.anonId, anonId), isNull(analyticsEvents.userId), gte(analyticsEvents.at, since)));
      await db
        .update(analyticsSessions)
        .set({ userId })
        .where(and(eq(analyticsSessions.anonId, anonId), isNull(analyticsSessions.userId), gte(analyticsSessions.startedAt, since)));
    });
  }

  async recordFeature(f: { userId: string; anonId: string; sessionId: string; screen: string; feature: string; at: Date }): Promise<void> {
    // Outside the request transaction: usage is recorded only for changes that were committed.
    await this.database.root.insert(analyticsEvents).values({
      at: f.at,
      userId: f.userId,
      anonId: f.anonId,
      sessionId: f.sessionId,
      name: 'feature.used',
      screen: f.screen,
      props: { feature: f.feature, via: 'api' },
    });
  }

  async accountCreatedAt(userId: string): Promise<Date | null> {
    const [r] = await this.database.db.select({ at: users.createdAt }).from(users).where(eq(users.id, userId)).limit(1);
    return r?.at ?? null;
  }

  async purgeEvents(before: Date): Promise<number> {
    const r = await this.database.db.delete(analyticsEvents).where(lt(analyticsEvents.at, before));
    return r.rowCount ?? 0;
  }
}
