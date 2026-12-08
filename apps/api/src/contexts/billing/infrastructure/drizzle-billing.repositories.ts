import { Inject, Injectable } from '@nestjs/common';
import { asc, desc, eq } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { plans, subscriptionHistory, subscriptions, users } from '../../../infrastructure/db/schema/index.js';
import { newId } from '../../../shared-kernel/domain/ids.js';
import type { PlanRepository, SubscriptionHistoryRow, SubscriptionRepository } from '../domain/ports.js';
import { Subscription, type PlanProps } from '../domain/subscription.js';

@Injectable()
export class DrizzleSubscriptionRepository implements SubscriptionRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async find(userId: string): Promise<Subscription | null> {
    const [r] = await this.database.db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
    return r
      ? Subscription.restore({
          userId: r.userId,
          kind: r.kind,
          planKey: r.planKey,
          startsAt: r.startsAt,
          expiresAt: r.expiresAt,
          note: r.note,
          updatedBy: r.updatedBy,
        })
      : null;
  }

  async save(sub: Subscription, changedBy: string | null): Promise<void> {
    const s = sub.snapshot();
    const db = this.database.db;
    await db
      .insert(subscriptions)
      .values(s)
      .onConflictDoUpdate({ target: subscriptions.userId, set: { ...s, updatedAt: new Date() } });
    await db.insert(subscriptionHistory).values({
      id: newId(),
      userId: s.userId,
      kind: s.kind,
      planKey: s.planKey,
      startsAt: s.startsAt,
      expiresAt: s.expiresAt,
      note: s.note,
      changedBy,
    });
  }

  async history(userId: string): Promise<SubscriptionHistoryRow[]> {
    const rows = await this.database.db
      .select({ h: subscriptionHistory, email: users.email })
      .from(subscriptionHistory)
      .leftJoin(users, eq(users.id, subscriptionHistory.changedBy))
      .where(eq(subscriptionHistory.userId, userId))
      .orderBy(desc(subscriptionHistory.createdAt), desc(subscriptionHistory.id));
    return rows.map(({ h, email }) => ({ ...h, changedByEmail: email }));
  }
}

@Injectable()
export class DrizzlePlanRepository implements PlanRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async list(includeInactive: boolean): Promise<PlanProps[]> {
    const rows = await this.database.db.select().from(plans).orderBy(asc(plans.sort), asc(plans.key));
    return includeInactive ? rows : rows.filter((p) => p.active);
  }

  async find(key: string): Promise<PlanProps | null> {
    const [r] = await this.database.db.select().from(plans).where(eq(plans.key, key)).limit(1);
    return r ?? null;
  }

  async save(plan: PlanProps): Promise<void> {
    // The Stripe ids belong to the catalog sync: an admin edit never overwrites them.
    const { stripeProductId: _p, stripePriceId: _q, ...fields } = plan;
    await this.database.db.insert(plans).values(fields).onConflictDoUpdate({ target: plans.key, set: fields });
  }

  async setStripeIds(key: string, productId: string | null, priceId: string | null): Promise<void> {
    await this.database.db.update(plans).set({ stripeProductId: productId, stripePriceId: priceId }).where(eq(plans.key, key));
  }
}
