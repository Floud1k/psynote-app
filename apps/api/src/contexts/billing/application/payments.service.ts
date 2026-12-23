import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnModuleInit } from '@nestjs/common';
import type { BillingView, CheckoutReturn, PricingView } from '@psynote/contracts';
import { AUDIT, type AuditPort } from '../../../shared-kernel/application/audit.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { EVENT_BUS, type EventBus } from '../../../shared-kernel/application/event-bus.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import {
  accessFromProvider,
  BILLING_ACCOUNT_REPOSITORY,
  PAYMENT_GATEWAY,
  PAYMENT_LEDGER,
  type BillingAccount,
  type BillingAccountRepository,
  type PaidInvoice,
  type PaymentGateway,
  type PaymentLedger,
  type StartedCheckout,
  type ProviderStatus,
  type ProviderSubscription,
} from '../domain/payments.js';
import { PLAN_REPOSITORY, SUBSCRIPTION_REPOSITORY, type PlanRepository, type SubscriptionRepository } from '../domain/ports.js';
import { addMonths, Subscription, type PlanProps } from '../domain/subscription.js';
import { BILLING_CONFIG, type BillingConfig } from './billing.service.js';
import { ReferralsService } from './referrals.service.js';

/** Statuses of a subscription that is still running (a new checkout would create a second one). */
const LIVE: ReadonlySet<ProviderStatus> = new Set(['trialing', 'active', 'past_due', 'incomplete']);
/** Length of the introductory period at the cheap price. */
const INTRO_MONTHS = 1;
const TERMINAL: ReadonlySet<ProviderStatus> = new Set(['canceled', 'incomplete_expired', 'unpaid']);

/** Provider events that can change a subscription; everything else is acknowledged and ignored. */
const HANDLED_EVENTS = new Set([
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
  'invoice.paid',
  'invoice.payment_failed',
]);
// charge.refunded is handled too, but only for the payments ledger.

interface UserDeletingEvent {
  type: 'identity.user_deleting';
  userId: string;
  occurredAt: Date;
}

/**
 * Online payments: plans are bought through the provider's hosted checkout; the provider's
 * subscription is the source of truth and is mirrored into our Subscription (access) on every
 * webhook, after checkout and after the user cancels or resumes.
 */
@Injectable()
export class PaymentsService implements OnModuleInit, OnApplicationBootstrap {
  private readonly logger = new Logger('Payments');
  /** One-time Price of the introductory first month, resolved by the catalog sync. */
  private introPriceId: string | null = null;

  constructor(
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway | null,
    @Inject(BILLING_ACCOUNT_REPOSITORY) private readonly accounts: BillingAccountRepository,
    @Inject(PAYMENT_LEDGER) private readonly ledger: PaymentLedger,
    @Inject(SUBSCRIPTION_REPOSITORY) private readonly subs: SubscriptionRepository,
    @Inject(PLAN_REPOSITORY) private readonly plans: PlanRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    @Inject(AUDIT) private readonly audit: AuditPort,
    @Inject(BILLING_CONFIG) private readonly config: BillingConfig,
    private readonly referrals: ReferralsService,
  ) {}

  onModuleInit(): void {
    // A deleted account must not keep being charged.
    this.events.subscribe<UserDeletingEvent>('identity.user_deleting', (e) => this.cancelForDeletedUser(e.userId));
  }

  /** Plans and the first-month fee go to the provider's catalog once at start; later on change. */
  async onApplicationBootstrap(): Promise<void> {
    if (!this.gateway) return;
    try {
      await this.syncCatalog();
    } catch (e) {
      // The app still starts; checkout syncs a plan on demand.
      this.logger.error(`catalog sync failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** Creates or updates the Stripe Product/Price of every plan and of the first-month fee. */
  async syncCatalog(): Promise<PlanProps[]> {
    const gateway = this.requireGateway();
    for (const plan of await this.plans.list(true)) {
      const ids = await gateway.syncPlan(plan);
      await this.plans.setStripeIds(plan.key, ids.productId, ids.priceId);
    }
    await this.syncIntro();
    return this.plans.list(true);
  }

  /** After an admin edit: sync that plan; on failure leave it unsynced so checkout retries. */
  async syncPlan(key: string): Promise<void> {
    if (!this.gateway) return;
    const plan = await this.plans.find(key);
    if (!plan) return;
    await this.plans.setStripeIds(key, null, null);
    try {
      const ids = await this.gateway.syncPlan(plan);
      await this.plans.setStripeIds(key, ids.productId, ids.priceId);
    } catch (e) {
      this.logger.error(`plan ${key} sync failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  private async syncIntro(): Promise<string | null> {
    const { introPriceMinor } = this.config;
    const currency = (await this.plans.list(false))[0]?.currency;
    if (!this.gateway || introPriceMinor <= 0 || !currency) return (this.introPriceId = null);
    const { priceId } = await this.gateway.syncIntro({ priceMinor: introPriceMinor, currency });
    return (this.introPriceId = priceId);
  }

  get enabled(): boolean {
    return this.gateway !== null;
  }

  async pricing(): Promise<PricingView> {
    const plans = await this.plans.list(false);
    const { trialDays, introPriceMinor } = this.config;
    return {
      paymentsEnabled: this.enabled,
      trialDays,
      intro:
        this.enabled && introPriceMinor > 0 && plans[0]
          ? { months: INTRO_MONTHS, priceMinor: introPriceMinor, currency: plans[0].currency }
          : null,
      plans: plans.map(({ key, title, months, priceMinor, currency }) => ({ key, title, months, priceMinor, currency })),
      taxExclusive: true,
      publishableKey: this.config.publishableKey,
    };
  }

  async view(userId: string): Promise<BillingView> {
    const [pricing, account] = await Promise.all([this.pricing(), this.accounts.find(userId)]);
    return {
      ...pricing,
      introEligible: !!pricing.intro && !account?.trialUsed,
      hasCustomer: !!account?.customerId,
      subscription:
        account?.subscriptionId && account.status
          ? {
              status: account.status,
              planKey: account.planKey,
              cancelAtPeriodEnd: account.cancelAtPeriodEnd,
              periodEnd: account.periodEnd?.toISOString() ?? null,
            }
          : null,
    };
  }

  async checkout(
    user: { id: string; email: string },
    planKey: string,
    locale = 'auto',
    returnTo: CheckoutReturn = 'settings',
    embedded = false,
  ): Promise<StartedCheckout> {
    const gateway = this.requireGateway();
    const plan = await this.plans.find(planKey);
    if (!plan || !plan.active) throw DomainError.notFound('Тариф');
    const account = await this.accounts.find(user.id);
    if (account?.subscriptionId && account.status && LIVE.has(account.status))
      throw DomainError.conflict('Подписка уже оформлена');
    // The first subscription of an account starts with the cheap first month.
    const offerIntro = this.config.introPriceMinor > 0 && !account?.trialUsed;
    // The stored Price; a plan that is not synced yet (sync failed earlier) is synced now.
    let priceId = plan.stripePriceId ?? null;
    if (!priceId) {
      const ids = await gateway.syncPlan(plan);
      await this.plans.setStripeIds(plan.key, ids.productId, ids.priceId);
      priceId = ids.priceId;
    }
    const introPriceId = offerIntro ? (this.introPriceId ?? (await this.syncIntro())) : null;
    // The first month counts from the end of the free trial, so buying early loses no free days.
    const now = this.clock.now();
    const current = await this.subs.find(user.id);
    const introFrom = current && current.expiresAt > now ? current.expiresAt : now;
    const back = `${this.config.appOrigin}${returnTo === 'welcome' ? '/welcome' : '/settings/subscription'}`;
    const res = await gateway.createCheckout({
      userId: user.id,
      email: user.email,
      customerId: account?.customerId ?? null,
      plan: { key: plan.key, priceId },
      intro: introPriceId ? { priceId: introPriceId, endsAt: addMonths(introFrom, INTRO_MONTHS) } : null,
      locale,
      returnUrl: `${back}?checkout={CHECKOUT_SESSION_ID}`,
      cancelUrl: back,
      // Old clients (a cached PWA) still expect a page to go to.
      embedded: embedded && !!this.config.publishableKey,
    });
    await this.audit.record({
      action: 'billing.checkout.start',
      targetType: 'user',
      targetId: user.id,
      ownerId: user.id,
      meta: { planKey, intro: !!introPriceId, embedded: !!res.clientSecret },
    });
    return res;
  }

  /** Back from the checkout page: apply the result now instead of waiting for the webhook. */
  async confirmCheckout(userId: string, sessionId: string): Promise<BillingView> {
    const gateway = this.requireGateway();
    const done = await gateway.getCheckout(sessionId);
    if (done.userId !== userId) throw DomainError.notFound('Оплата');
    if (done.subscriptionId) await this.syncProvider(await gateway.getSubscription(done.subscriptionId));
    return this.view(userId);
  }

  async setCancelled(userId: string, cancel: boolean): Promise<BillingView> {
    const gateway = this.requireGateway();
    const account = await this.accounts.find(userId);
    if (!account?.subscriptionId || !account.status || !LIVE.has(account.status)) throw DomainError.notFound('Подписка');
    await this.syncProvider(await gateway.setCancelAtPeriodEnd(account.subscriptionId, cancel));
    await this.audit.record({
      action: cancel ? 'billing.subscription.cancel' : 'billing.subscription.resume',
      targetType: 'user',
      targetId: userId,
      ownerId: userId,
    });
    return this.view(userId);
  }

  async portal(userId: string, locale = 'auto'): Promise<{ url: string }> {
    const gateway = this.requireGateway();
    const account = await this.accounts.find(userId);
    if (!account?.customerId) throw DomainError.notFound('Платёжный профиль');
    return gateway.createPortal(account.customerId, `${this.config.appOrigin}/settings/subscription`, locale);
  }

  async handleWebhook(rawBody: Buffer, signature: string): Promise<void> {
    const gateway = this.requireGateway();
    const event = gateway.parseEvent(rawBody, signature);
    if (event.invoice) await this.recordPayment(event.invoice);
    if (event.refund) {
      const invoiceId = await gateway.invoiceOfPayment(event.refund.paymentRef);
      if (!invoiceId || !(await this.ledger.refund(invoiceId, event.refund.refundedMinor)))
        this.logger.warn(`refund of ${event.refund.paymentRef}: no recorded invoice, ignored`);
    }
    if (!HANDLED_EVENTS.has(event.type) || !event.subscriptionId) return;
    // Always read the current state: webhooks arrive out of order and may repeat.
    await this.syncProvider(await gateway.getSubscription(event.subscriptionId));
  }

  /** Stores the money an invoice brought (idempotent: one row per invoice). */
  async recordPayment(invoice: PaidInvoice): Promise<void> {
    const userId = invoice.userId ?? (invoice.customerId ? await this.ledger.userByCustomer(invoice.customerId) : null);
    await this.ledger.record({ ...invoice, userId });
  }

  /** Loads every paid invoice from the provider into the ledger (safe to repeat). */
  async backfillPayments(): Promise<{ invoices: number }> {
    const gateway = this.requireGateway();
    let invoices = 0;
    for await (const invoice of gateway.paidInvoices()) {
      await this.recordPayment(invoice);
      invoices++;
    }
    await this.audit.record({ action: 'billing.payments.backfill', meta: { invoices } });
    return { invoices };
  }

  /** Mirrors the provider's subscription into the billing account and the access subscription. */
  async syncProvider(sub: ProviderSubscription): Promise<void> {
    const userId = sub.userId;
    if (!userId || !(await this.accounts.userExists(userId))) {
      this.logger.warn(`subscription ${sub.id}: no matching user, ignored`);
      return;
    }
    await this.tx.run(async () => {
      const now = this.clock.now();
      const prev = await this.accounts.find(userId);
      // An old, finished subscription must not override a newer one.
      if (prev?.subscriptionId && prev.subscriptionId !== sub.id && TERMINAL.has(sub.status)) return;
      const plan = sub.planKey ? await this.plans.find(sub.planKey) : null;
      const account: BillingAccount = {
        userId,
        customerId: sub.customerId,
        subscriptionId: sub.id,
        status: sub.status,
        planKey: plan?.key ?? null,
        cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
        periodEnd: sub.status === 'trialing' ? (sub.trialEnd ?? sub.currentPeriodEnd) : sub.currentPeriodEnd,
        // Any started subscription uses up the introductory first month.
        trialUsed: (prev?.trialUsed ?? false) || sub.status !== 'incomplete',
      };
      await this.accounts.save(account);

      const access = accessFromProvider(sub, now);
      if (!access) return;
      const current = (await this.subs.find(userId)) ?? Subscription.startTrial(userId, 0, now);
      if (current.syncFromProvider({ kind: access.kind, planKey: account.planKey, expiresAt: access.expiresAt, now })) {
        await this.subs.save(current, null);
        await this.audit.record({
          action: 'billing.subscription.sync',
          targetType: 'user',
          targetId: userId,
          ownerId: userId,
          meta: { status: sub.status, kind: access.kind, expiresAt: access.expiresAt.toISOString() },
        });
      }
    });
    // Referral program: the invitee's first full payment (not the cheap first month) gives both a free month.
    // After the commit, so money moves only for a state that is saved; paid once per invitee.
    if (sub.status === 'active') await this.referrals.rewardIfDue(userId);
  }

  private async cancelForDeletedUser(userId: string): Promise<void> {
    if (!this.gateway) return;
    const account = await this.accounts.find(userId);
    if (!account?.subscriptionId || !account.status || !LIVE.has(account.status)) return;
    try {
      await this.gateway.cancelNow(account.subscriptionId);
    } catch (e) {
      // Deletion goes on; the subscription is then cancelled by hand in the Stripe dashboard.
      this.logger.error(`could not cancel ${account.subscriptionId} of deleted user ${userId}: ${String(e)}`);
    }
  }

  private requireGateway(): PaymentGateway {
    if (!this.gateway) throw DomainError.rule('Онлайн-оплата не подключена');
    return this.gateway;
  }
}
