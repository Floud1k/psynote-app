import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, gt, ilike, lte, or, sql, type SQL } from 'drizzle-orm';
import type { AdminUserListQuery, Page } from '@psynote/contracts';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import {
  clients,
  customTechniques,
  diaryEntries,
  expenses,
  ownerState,
  sessions,
  subscriptions,
  users,
} from '../../../infrastructure/db/schema/index.js';
import type { UserListRow, UserQueries, UserStatsRow } from '../application/queries.js';

const EXPIRING_MS = 7 * 864e5;

@Injectable()
export class DrizzleUserQueries implements UserQueries {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async list(q: AdminUserListQuery, now: Date): Promise<Page<UserListRow>> {
    const db = this.database.db;
    const where: SQL[] = [];
    if (q.q) {
      const like = `%${q.q.replace(/[%_\\]/g, (c) => '\\' + c)}%`;
      where.push(or(ilike(users.email, like), ilike(users.name, like))!);
    }
    if (q.role) where.push(eq(users.role, q.role));
    if (q.status) where.push(eq(users.status, q.status));
    const soon = new Date(now.getTime() + EXPIRING_MS);
    switch (q.subscription) {
      case 'expired':
        where.push(or(sql`${subscriptions.userId} is null`, lte(subscriptions.expiresAt, now))!);
        break;
      case 'trial':
        where.push(and(eq(subscriptions.kind, 'trial'), gt(subscriptions.expiresAt, now))!);
        break;
      case 'expiring':
        where.push(and(eq(subscriptions.kind, 'paid'), gt(subscriptions.expiresAt, now), lte(subscriptions.expiresAt, soon))!);
        break;
      case 'active':
        where.push(and(eq(subscriptions.kind, 'paid'), gt(subscriptions.expiresAt, soon))!);
        break;
    }
    const cond = where.length ? and(...where) : undefined;
    const sortCol = { createdAt: users.createdAt, email: users.email, lastLoginAt: users.lastLoginAt }[
      q.sort.replace('-', '') as 'createdAt' | 'email' | 'lastLoginAt'
    ];
    const order = q.sort.startsWith('-') ? sql`${desc(sortCol)} nulls last` : asc(sortCol);

    const rows = await db
      .select({ u: users, s: subscriptions })
      .from(users)
      .leftJoin(subscriptions, eq(subscriptions.userId, users.id))
      .where(cond)
      .orderBy(order, asc(users.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    const [total] = await db
      .select({ n: count() })
      .from(users)
      .leftJoin(subscriptions, eq(subscriptions.userId, users.id))
      .where(cond);

    return {
      items: rows.map(({ u, s }) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        status: u.status,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
        subscription: s ? { kind: s.kind, planKey: s.planKey, startsAt: s.startsAt, expiresAt: s.expiresAt } : null,
      })),
      total: total?.n ?? 0,
      page: q.page,
      pageSize: q.pageSize,
    };
  }

  async stats(userId: string, now: Date): Promise<UserStatsRow> {
    const db = this.database.db;
    const since = new Date(now.getTime() - 30 * 864e5).toISOString().slice(0, 10);
    const [c] = await db
      .select({
        total: count(),
        archived: sql<number>`count(*) filter (where ${clients.archivedOn} is not null)`.mapWith(Number),
      })
      .from(clients)
      .where(eq(clients.ownerId, userId));
    const [s] = await db
      .select({
        total: count(),
        recent: sql<number>`count(*) filter (where ${sessions.date} >= ${since})`.mapWith(Number),
      })
      .from(sessions)
      .where(eq(sessions.ownerId, userId));
    const [d] = await db.select({ n: count() }).from(diaryEntries).where(eq(diaryEntries.ownerId, userId));
    const [t] = await db.select({ n: count() }).from(customTechniques).where(eq(customTechniques.ownerId, userId));
    const [e] = await db.select({ n: count() }).from(expenses).where(eq(expenses.ownerId, userId));
    const [o] = await db.select().from(ownerState).where(eq(ownerState.ownerId, userId)).limit(1);
    return {
      clients: c?.total ?? 0,
      archivedClients: c?.archived ?? 0,
      sessions: s?.total ?? 0,
      sessionsLast30: s?.recent ?? 0,
      diaryEntries: d?.n ?? 0,
      customTechniques: t?.n ?? 0,
      expenses: e?.n ?? 0,
      lastActivityAt: o?.lastActivityAt ?? null,
    };
  }
}
