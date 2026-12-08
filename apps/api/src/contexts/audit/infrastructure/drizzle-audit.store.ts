import { isIP } from 'node:net';
import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, gte, like, lt, type SQL } from 'drizzle-orm';
import type { AuditQuery, Page } from '@psynote/contracts';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { auditLog, users } from '../../../infrastructure/db/schema/index.js';
import { addDays } from '../../../shared-kernel/domain/local-date.js';
import type { AuditRow, AuditStore } from '../application/audit.service.js';

@Injectable()
export class DrizzleAuditStore implements AuditStore {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async append(row: Parameters<AuditStore['append']>[0]): Promise<void> {
    const ip = row.ip?.replace(/^::ffff:/, '') ?? null;
    await this.database.db.insert(auditLog).values({ ...row, ip: ip && isIP(ip) ? ip : null });
  }

  async query(q: AuditQuery): Promise<Page<AuditRow>> {
    const db = this.database.db;
    const where: SQL[] = [];
    if (q.actorId) where.push(eq(auditLog.actorId, q.actorId));
    if (q.action) where.push(like(auditLog.action, `${q.action.replace(/[%_\\]/g, (c) => '\\' + c)}%`));
    if (q.targetType) where.push(eq(auditLog.targetType, q.targetType));
    if (q.targetId) where.push(eq(auditLog.targetId, q.targetId));
    if (q.from) where.push(gte(auditLog.at, new Date(q.from + 'T00:00:00Z')));
    if (q.to) where.push(lt(auditLog.at, new Date(addDays(q.to, 1) + 'T00:00:00Z')));
    const cond = where.length ? and(...where) : undefined;
    const rows = await db
      .select({ a: auditLog, email: users.email })
      .from(auditLog)
      .leftJoin(users, eq(users.id, auditLog.actorId))
      .where(cond)
      .orderBy(desc(auditLog.at), desc(auditLog.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    const [total] = await db.select({ n: count() }).from(auditLog).where(cond);
    return {
      items: rows.map(({ a, email }) => ({
        id: String(a.id),
        at: a.at,
        actorId: a.actorId,
        actorEmail: email,
        impersonatorId: a.impersonatorId,
        action: a.action,
        targetType: a.targetType,
        targetId: a.targetId,
        meta: a.meta,
        ip: a.ip,
      })),
      total: total?.n ?? 0,
      page: q.page,
      pageSize: q.pageSize,
    };
  }
}
