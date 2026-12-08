import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { billingAccounts, users } from '../../../infrastructure/db/schema/index.js';
import type { BillingAccount, BillingAccountRepository, ProviderStatus } from '../domain/payments.js';

@Injectable()
export class DrizzleBillingAccountRepository implements BillingAccountRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async find(userId: string): Promise<BillingAccount | null> {
    const [r] = await this.database.db.select().from(billingAccounts).where(eq(billingAccounts.userId, userId)).limit(1);
    return r
      ? {
          userId: r.userId,
          customerId: r.customerId,
          subscriptionId: r.subscriptionId,
          status: r.status as ProviderStatus | null,
          planKey: r.planKey,
          cancelAtPeriodEnd: r.cancelAtPeriodEnd,
          periodEnd: r.periodEnd,
          trialUsed: r.trialUsed,
        }
      : null;
  }

  async userExists(userId: string): Promise<boolean> {
    const [r] = await this.database.db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    return !!r;
  }

  async save(a: BillingAccount): Promise<void> {
    await this.database.db
      .insert(billingAccounts)
      .values(a)
      .onConflictDoUpdate({ target: billingAccounts.userId, set: { ...a, updatedAt: new Date() } });
  }
}
