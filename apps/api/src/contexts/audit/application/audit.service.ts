import { Inject, Injectable, Logger } from '@nestjs/common';
import type { AuditQuery, Page } from '@psynote/contracts';
import type { AuditPort, AuditRecord } from '../../../shared-kernel/application/audit.js';
import { currentContext } from '../../../shared-kernel/application/request-context.js';

export const AUDIT_STORE = Symbol('AuditStore');

export interface AuditRow {
  id: string;
  at: Date;
  actorId: string | null;
  actorEmail: string | null;
  impersonatorId: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  meta: Record<string, unknown>;
  ip: string | null;
}

export interface AuditStore {
  append(row: Omit<AuditRow, 'id' | 'at' | 'actorEmail'> & { ownerId: string | null; userAgent: string | null }): Promise<void>;
  query(q: AuditQuery): Promise<Page<AuditRow>>;
}

const SECRET_KEY = /pass|token|secret/i;
const TEXT_KEYS = new Set(['text', 'note', 'contact', 'request', 'summary', 'answers']);

/** Drops secrets and masks free-text fields: audit metadata must never hold sensitive plaintext. */
export function sanitizeMeta(meta: Record<string, unknown> = {}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (SECRET_KEY.test(k)) continue;
    out[k] = TEXT_KEYS.has(k) ? '[redacted]' : v;
  }
  return out;
}

@Injectable()
export class AuditService implements AuditPort {
  private readonly logger = new Logger('Audit');

  constructor(@Inject(AUDIT_STORE) private readonly store: AuditStore) {}

  async record(entry: AuditRecord): Promise<void> {
    const ctx = currentContext();
    try {
      await this.store.append({
        actorId: ctx.impersonatorId ?? ctx.userId,
        impersonatorId: ctx.impersonatorId,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        ownerId: entry.ownerId ?? null,
        meta: sanitizeMeta(entry.meta),
        ip: ctx.ip,
        userAgent: ctx.userAgent,
      });
    } catch (e) {
      // Auditing must never break the business operation's error reporting.
      this.logger.error(`audit write failed for ${entry.action}: ${(e as Error).message}`);
      throw e;
    }
  }

  query(q: AuditQuery) {
    return this.store.query(q);
  }
}
