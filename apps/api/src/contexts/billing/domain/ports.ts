import type { PlanProps, Subscription } from './subscription.js';

export const SUBSCRIPTION_REPOSITORY = Symbol('SubscriptionRepository');
export const PLAN_REPOSITORY = Symbol('PlanRepository');

export interface SubscriptionHistoryRow {
  id: string;
  kind: 'trial' | 'paid';
  planKey: string | null;
  startsAt: Date;
  expiresAt: Date;
  note: string;
  changedBy: string | null;
  changedByEmail: string | null;
  createdAt: Date;
}

export interface SubscriptionRepository {
  find(userId: string): Promise<Subscription | null>;
  /** Saves the subscription and appends a history row. */
  save(sub: Subscription, changedBy: string | null): Promise<void>;
  history(userId: string): Promise<SubscriptionHistoryRow[]>;
}

export interface PlanRepository {
  list(includeInactive: boolean): Promise<PlanProps[]>;
  find(key: string): Promise<PlanProps | null>;
  save(plan: PlanProps): Promise<void>;
  /** Null ids mark the plan as not synced (checkout syncs it on demand). */
  setStripeIds(key: string, productId: string | null, priceId: string | null): Promise<void>;
}
