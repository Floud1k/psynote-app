import type { SubscriptionKind } from './subscription.js';

export const PAYMENT_GATEWAY = Symbol('PaymentGateway');
export const BILLING_ACCOUNT_REPOSITORY = Symbol('BillingAccountRepository');
/** Optional global provider that replaces the configured gateway (tests). */
export const PAYMENT_GATEWAY_OVERRIDE = Symbol('PaymentGatewayOverride');

export type ProviderStatus =
  | 'incomplete'
  | 'incomplete_expired'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'paused';

/** The provider's subscription as far as access is concerned. */
export interface ProviderSubscription {
  id: string;
  customerId: string;
  /** Our user id, stored in the subscription metadata at checkout. */
  userId: string | null;
  planKey: string | null;
  status: ProviderStatus;
  cancelAtPeriodEnd: boolean;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  trialEnd: Date | null;
  endedAt: Date | null;
}

/** A plan as the provider's catalog needs it. */
export interface CatalogPlan {
  key: string;
  title: string;
  months: number;
  priceMinor: number;
  currency: string;
  active: boolean;
}

export interface CheckoutInput {
  userId: string;
  email: string;
  customerId: string | null;
  /** The plan's synced recurring Price. */
  plan: { key: string; priceId: string };
  /** Paid introductory period: its one-time Price goes on the first invoice; null when not offered. */
  trial: { days: number; priceId: string | null } | null;
  locale: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CompletedCheckout {
  userId: string | null;
  customerId: string | null;
  subscriptionId: string | null;
}

/** A verified provider event reduced to what we react on. */
export interface PaymentEvent {
  type: string;
  subscriptionId: string | null;
}

export interface PaymentGateway {
  /**
   * Makes sure the plan has one Product and one active Price with its current amount and period
   * (a changed amount gets a new Price; the old one is archived). Idempotent.
   */
  syncPlan(plan: CatalogPlan): Promise<{ productId: string; priceId: string }>;
  /** Same for the one-time trial fee. */
  syncTrial(input: { days: number; priceMinor: number; currency: string }): Promise<{ priceId: string }>;
  createCheckout(input: CheckoutInput): Promise<{ url: string }>;
  getCheckout(sessionId: string): Promise<CompletedCheckout>;
  getSubscription(id: string): Promise<ProviderSubscription>;
  setCancelAtPeriodEnd(subscriptionId: string, cancel: boolean): Promise<ProviderSubscription>;
  cancelNow(subscriptionId: string): Promise<void>;
  createPortal(customerId: string, returnUrl: string, locale: string): Promise<{ url: string }>;
  /** Verifies the signature; throws on a forged or stale payload. */
  parseEvent(rawBody: Buffer, signature: string): PaymentEvent;
}

export interface BillingAccount {
  userId: string;
  customerId: string | null;
  subscriptionId: string | null;
  status: ProviderStatus | null;
  planKey: string | null;
  cancelAtPeriodEnd: boolean;
  periodEnd: Date | null;
  trialUsed: boolean;
}

export interface BillingAccountRepository {
  find(userId: string): Promise<BillingAccount | null>;
  save(account: BillingAccount): Promise<void>;
  /** The user still exists (webhooks can arrive after an account was deleted). */
  userExists(userId: string): Promise<boolean>;
}

/** Days of access kept while the provider retries a failed renewal. */
export const PAST_DUE_GRACE_DAYS = 3;
const DAY = 864e5;

/**
 * Access granted by a provider subscription: the kind and the moment it ends. Null means the
 * subscription does not change access (checkout not finished yet).
 */
export function accessFromProvider(sub: ProviderSubscription, now: Date): { kind: SubscriptionKind; expiresAt: Date } | null {
  switch (sub.status) {
    case 'trialing':
      return { kind: 'trial', expiresAt: sub.trialEnd ?? sub.currentPeriodEnd };
    case 'active':
      return { kind: 'paid', expiresAt: sub.currentPeriodEnd };
    case 'past_due':
      // The renewal failed: a few days while the card is retried, then read-only.
      return { kind: 'paid', expiresAt: new Date(sub.currentPeriodStart.getTime() + PAST_DUE_GRACE_DAYS * DAY) };
    case 'canceled':
    case 'unpaid':
    case 'paused':
    case 'incomplete_expired': {
      const end = sub.endedAt ?? now;
      return { kind: 'paid', expiresAt: end < now ? end : now };
    }
    case 'incomplete':
      return null;
  }
}
