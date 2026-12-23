import type { SubscriptionKind } from './subscription.js';

export const PAYMENT_GATEWAY = Symbol('PaymentGateway');
export const BILLING_ACCOUNT_REPOSITORY = Symbol('BillingAccountRepository');
export const PAYMENT_LEDGER = Symbol('PaymentLedger');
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
  /**
   * Cheap first month: its one-time Price is charged at checkout and the plan's price only from
   * `endsAt` (a provider trial until then); null when not offered.
   */
  intro: { priceId: string; endsAt: Date } | null;
  locale: string;
  /** Back to the app after paying; `{CHECKOUT_SESSION_ID}` is filled in by the provider. */
  returnUrl: string;
  /** Leaving the hosted page without paying (hosted mode only). */
  cancelUrl: string;
  /** The app shows the payment form itself (Stripe Elements) instead of the hosted page. */
  embedded: boolean;
}

/** Where the payment happens: the hosted page, or the embedded form with this session secret. */
export interface StartedCheckout {
  url: string | null;
  clientSecret: string | null;
}

export interface CompletedCheckout {
  userId: string | null;
  customerId: string | null;
  subscriptionId: string | null;
}

/** Money received for one invoice (for revenue and LTV reports). */
export interface PaidInvoice {
  invoiceId: string;
  /** Our user id from the subscription metadata, when the provider has it. */
  userId: string | null;
  customerId: string | null;
  planKey: string | null;
  /**
   * 'trial' when only the one-time introductory fee was charged: the cheap first month (before, the
   * paid trial; the stored value stays for old rows); 'subscription' for full-price invoices.
   */
  kind: 'trial' | 'subscription';
  /** Paid amount net of tax, minor units. */
  amountMinor: number;
  taxMinor: number;
  /** Upper-case ISO code. */
  currency: string;
  paidAt: Date;
}

/** A charge was (partly) refunded: the cumulative refunded amount, tax included. */
export interface ChargeRefund {
  paymentRef: string;
  refundedMinor: number;
}

/** A verified provider event reduced to what we react on. */
export interface PaymentEvent {
  type: string;
  subscriptionId: string | null;
  /** Present on invoice.paid. */
  invoice?: PaidInvoice | null;
  /** Present on charge.refunded. */
  refund?: ChargeRefund | null;
}

/** Received payments (one row per invoice; repeated webhooks are idempotent). */
export interface PaymentLedger {
  record(p: PaidInvoice & { userId: string | null }): Promise<void>;
  /** Sets the refunded part (tax included) of the invoice's payment; false when the invoice is unknown. */
  refund(invoiceId: string, refundedMinor: number): Promise<boolean>;
  userByCustomer(customerId: string): Promise<string | null>;
}

export interface PaymentGateway {
  /**
   * Makes sure the plan has one Product and one active Price with its current amount and period
   * (a changed amount gets a new Price; the old one is archived). Idempotent.
   */
  syncPlan(plan: CatalogPlan): Promise<{ productId: string; priceId: string }>;
  /** Same for the one-time fee of the introductory first month. */
  syncIntro(input: { priceMinor: number; currency: string }): Promise<{ priceId: string }>;
  createCheckout(input: CheckoutInput): Promise<StartedCheckout>;
  getCheckout(sessionId: string): Promise<CompletedCheckout>;
  getSubscription(id: string): Promise<ProviderSubscription>;
  setCancelAtPeriodEnd(subscriptionId: string, cancel: boolean): Promise<ProviderSubscription>;
  cancelNow(subscriptionId: string): Promise<void>;
  createPortal(customerId: string, returnUrl: string, locale: string): Promise<{ url: string }>;
  /** Credits the customer's balance (in minor units): it is taken off their next invoices. */
  creditCustomer(customerId: string, amountMinor: number, currency: string, description: string): Promise<void>;
  /** Verifies the signature; throws on a forged or stale payload. */
  parseEvent(rawBody: Buffer, signature: string): PaymentEvent;
  /** Every paid invoice, newest first (one-time backfill of the payments ledger). */
  paidInvoices(): AsyncIterable<PaidInvoice>;
  /** The invoice a payment (PaymentIntent) paid, if any. */
  invoiceOfPayment(paymentRef: string): Promise<string | null>;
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
      // The introductory first month: already paid for (at the cheap price).
      return { kind: 'paid', expiresAt: sub.trialEnd ?? sub.currentPeriodEnd };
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
