import { Inject, Injectable } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import type { MarketingSpend, MarketingSpendInput } from '@psynote/contracts';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { marketingSpend } from '../../../infrastructure/db/schema/index.js';
import { AUDIT, type AuditPort } from '../../../shared-kernel/application/audit.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { newId } from '../../../shared-kernel/domain/ids.js';
import { normalizeUtm } from '../domain/analytics.js';

type Row = typeof marketingSpend.$inferSelect;
const view = (r: Row): MarketingSpend => ({
  id: r.id,
  month: r.month.slice(0, 7),
  source: r.source,
  campaign: r.campaign,
  amountMinor: r.amountMinor,
  currency: r.currency,
  note: r.note,
});

/** Advertising spend entered by hand (the basis of CAC and ROAS). */
@Injectable()
export class MarketingSpendStore {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(AUDIT) private readonly audit: AuditPort,
  ) {}

  async list(): Promise<MarketingSpend[]> {
    const rows = await this.database.db.select().from(marketingSpend).orderBy(desc(marketingSpend.month), marketingSpend.source);
    return rows.map(view);
  }

  async create(input: MarketingSpendInput, actorId: string): Promise<MarketingSpend> {
    const [row] = await this.database.db
      .insert(marketingSpend)
      .values({ id: newId(), ...values(input), createdBy: actorId })
      .returning();
    await this.audit.record({ action: 'admin.spend.create', targetType: 'marketing_spend', targetId: row!.id, meta: { month: input.month, source: row!.source } });
    return view(row!);
  }

  async update(id: string, input: MarketingSpendInput): Promise<MarketingSpend> {
    const [row] = await this.database.db.update(marketingSpend).set(values(input)).where(eq(marketingSpend.id, id)).returning();
    if (!row) throw DomainError.notFound('Расход');
    await this.audit.record({ action: 'admin.spend.update', targetType: 'marketing_spend', targetId: id, meta: { month: input.month, source: row.source } });
    return view(row);
  }

  async remove(id: string): Promise<void> {
    const [row] = await this.database.db.delete(marketingSpend).where(eq(marketingSpend.id, id)).returning();
    if (!row) throw DomainError.notFound('Расход');
    await this.audit.record({ action: 'admin.spend.delete', targetType: 'marketing_spend', targetId: id, meta: { month: row.month.slice(0, 7), source: row.source } });
  }
}

function values(input: MarketingSpendInput) {
  return {
    month: input.month + '-01',
    source: normalizeUtm(input.source) ?? input.source,
    campaign: normalizeUtm(input.campaign),
    amountMinor: input.amountMinor,
    currency: input.currency,
    note: input.note,
  };
}
