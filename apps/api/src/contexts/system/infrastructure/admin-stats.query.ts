import { Inject, Injectable } from '@nestjs/common';
import { count, eq, gte, sql } from 'drizzle-orm';
import type { AdminOverview } from '@psynote/contracts';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { clients, customTechniques, sessions, subscriptions, techniques, users } from '../../../infrastructure/db/schema/index.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { addDays } from '../../../shared-kernel/domain/local-date.js';

/** Platform-wide counters for the admin dashboard (no user content is read). */
@Injectable()
export class AdminStatsQuery {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async overview(): Promise<AdminOverview> {
    const db = this.database.db;
    const now = this.clock.now();
    const today = now.toISOString().slice(0, 10);
    const since = new Date(now.getTime() - 30 * 864e5);
    const soon = new Date(now.getTime() + 7 * 864e5);
    const n = (expr: ReturnType<typeof sql>) => sql<number>`count(*) filter (where ${expr})`.mapWith(Number);

    const [u] = await db
      .select({
        total: count(),
        active: n(sql`${users.status} = 'active'`),
        blocked: n(sql`${users.status} = 'blocked'`),
        admins: n(sql`${users.role} = 'admin'`),
        newLast30: n(sql`${users.createdAt} >= ${since}`),
      })
      .from(users);
    const [s] = await db
      .select({
        trial: n(sql`${subscriptions.kind} = 'trial' and ${subscriptions.expiresAt} > ${now}`),
        active: n(sql`${subscriptions.kind} = 'paid' and ${subscriptions.expiresAt} > ${soon}`),
        expiring: n(sql`${subscriptions.kind} = 'paid' and ${subscriptions.expiresAt} > ${now} and ${subscriptions.expiresAt} <= ${soon}`),
        expired: n(sql`${subscriptions.expiresAt} <= ${now}`),
      })
      .from(subscriptions)
      .innerJoin(users, eq(users.id, subscriptions.userId))
      .where(eq(users.role, 'user'));
    const [c] = await db.select({ n: count() }).from(clients);
    const [se] = await db.select({ n: count() }).from(sessions);
    const [te] = await db.select({ n: count() }).from(techniques).where(eq(techniques.status, 'published'));
    const [ct] = await db.select({ n: count() }).from(customTechniques);
    const regs = await db
      .select({ date: sql<string>`to_char(${users.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`, count: count() })
      .from(users)
      .where(gte(users.createdAt, since))
      .groupBy(sql`1`);
    const byDate = new Map(regs.map((r) => [r.date, r.count]));
    return {
      users: { total: u?.total ?? 0, active: u?.active ?? 0, blocked: u?.blocked ?? 0, admins: u?.admins ?? 0, newLast30: u?.newLast30 ?? 0 },
      subscriptions: { trial: s?.trial ?? 0, active: s?.active ?? 0, expiring: s?.expiring ?? 0, expired: s?.expired ?? 0 },
      data: { clients: c?.n ?? 0, sessions: se?.n ?? 0, techniques: te?.n ?? 0, customTechniques: ct?.n ?? 0 },
      registrations: Array.from({ length: 30 }, (_, i) => {
        const date = addDays(today, i - 29);
        return { date, count: byDate.get(date) ?? 0 };
      }),
    };
  }
}
