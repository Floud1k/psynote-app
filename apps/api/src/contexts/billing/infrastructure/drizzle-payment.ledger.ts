import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { billingAccounts, payments, users } from '../../../infrastructure/db/schema/index.js';
import { newId } from '../../../shared-kernel/domain/ids.js';
import type { PaidInvoice, PaymentLedger } from '../domain/payments.js';

@Injectable()
export class DrizzlePaymentLedger implements PaymentLedger {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async record(p: PaidInvoice): Promise<void> {
    const db = this.database.db;
    // A user deleted before the webhook arrived: keep the revenue, without the link.
    const userId = p.userId && (await db.select({ id: users.id }).from(users).where(eq(users.id, p.userId)).limit(1)).length ? p.userId : null;
    const row = {
      userId,
      kind: p.kind,
      planKey: p.planKey,
      amountMinor: p.amountMinor,
      taxMinor: p.taxMinor,
      currency: p.currency,
      paidAt: p.paidAt,
    };
    await db
      .insert(payments)
      .values({ id: newId(), providerInvoiceId: p.invoiceId, ...row })
      .onConflictDoUpdate({ target: payments.providerInvoiceId, set: row });
  }

  async refund(invoiceId: string, refundedMinor: number): Promise<boolean> {
    const db = this.database.db;
    const [p] = await db.select().from(payments).where(eq(payments.providerInvoiceId, invoiceId)).limit(1);
    if (!p) return false;
    // The provider reports the refund with tax; keep only the net share.
    const gross = p.amountMinor + p.taxMinor;
    const net = gross > 0 ? Math.round((refundedMinor * p.amountMinor) / gross) : 0;
    await db.update(payments).set({ refundedMinor: Math.min(net, p.amountMinor) }).where(eq(payments.id, p.id));
    return true;
  }

  async userByCustomer(customerId: string): Promise<string | null> {
    const [r] = await this.database.db
      .select({ userId: billingAccounts.userId })
      .from(billingAccounts)
      .where(eq(billingAccounts.customerId, customerId))
      .limit(1);
    return r?.userId ?? null;
  }
}
