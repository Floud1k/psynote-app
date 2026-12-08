export const AUDIT = Symbol('AuditPort');

export interface AuditRecord {
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  ownerId?: string | null;
  /** Never put plaintext of sensitive fields here. */
  meta?: Record<string, unknown>;
}

export interface AuditPort {
  record(entry: AuditRecord): Promise<void>;
}
