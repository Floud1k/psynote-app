import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import type { BillingView, PricingView } from '@psynote/contracts';
import { AUDIT, type AuditPort } from '../../../shared-kernel/application/audit.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { EVENT_BUS, type EventBus } from '../../../shared-kernel/application/event-bus.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import {
  accessFromProvider,
  BILLING_ACCOUNT_REPOSITORY,
  PAYMENT_GATEWAY,
  type BillingAccount,
  type BillingAccountRepository,
  type PaymentGateway,
  type ProviderStatus,
  type ProviderSubscription,
} from '../domain/payments.js';
import { PLAN_REPOSITORY, SUBSCRIPTION_REPOSITORY, type PlanRepository, type SubscriptionRepository } from '../domain/ports.js';
import { Subscription } from '../domain/subscription.js';
import { BILLING_CONFIG, type BillingConfig } from './billing.service.js';

/** Statuses of a subscription that is still running (a new checkout would create a second one). */
const LIVE: ReadonlySet<ProviderStatus> = new Set(['trialing', 'active', 'past_due', 'incomplete']);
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
export class PaymentsService implements OnModuleInit {
  private readonly logger = new Logger('Payments');

  constructor(
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway | null,
    @Inject(BILLING_ACCOUNT_REPOSITORY) private readonly accounts: BillingAccountRepository,
    @Inject(SUBSCRIPTION_REPOSITORY) private readonly subs: SubscriptionRepository,
    @Inject(PLAN_REPOSITORY) private readonly plans: PlanRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    @Inject(AUDIT) private readonly audit: AuditPort,
    @Inject(BILLING_CONFIG) private readonly config: BillingConfig,
  ) {}

  onModuleInit(): void {
    // A deleted account must not keep being charged.
    this.events.subscribe<UserDeletingEvent>('identity.user_deleting', (e) => this.cancelForDeletedUser(e.userId));
  }

  get enabled(): boolean {
    return this.gateway !== null;
  }

  async pricing(): Promise<PricingView> {
    const plans = await this.plans.list(false);
    const { trialDays, trialPriceMinor } = this.config;
    return {
      paymentsEnabled: this.enabled,
      trial: trialDays > 0 && plans[0] ? { days: trialDays, priceMinor: trialPriceMinor, currency: plans[0].currency } : null,
      plans: plans.map(({ key, title, months, priceMinor, currency }) => ({ key, title, months, priceMinor, currency })),
      taxExclusive: true,
    };
  }

  async view(userId: string): Promise<BillingView> {
    const [pricing, account] = await Promise.all([this.pricing(), this.accounts.find(userId)]);
    return {
      ...pricing,
      trialEligible: !!pricing.trial && !account?.trialUsed,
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

  async checkout(user: { id: string; email: string }, planKey: string, locale = 'auto'): Promise<{ url: string }> {
    const gateway = this.requireGateway();
    const plan = await this.plans.find(planKey);
    if (!plan || !plan.active) throw DomainError.notFound('Тариф');
    const account = await this.accounts.find(user.id);
    if (account?.subscriptionId && account.status && LIVE.has(account.status))
      throw DomainError.conflict('Подписка уже оформлена');
    const offerTrial = this.config.trialDays > 0 && !account?.trialUsed;
    const back = `${this.config.appOrigin}/settings/subscription`;
    const res = await gateway.createCheckout({
      userId: user.id,
      email: user.email,
      customerId: account?.customerId ?? null,
      plan,
      trial: offerTrial ? { days: this.config.trialDays, priceMinor: this.config.trialPriceMinor } : null,
      locale,
      successUrl: `${back}?checkout={CHECKOUT_SESSION_ID}`,
      cancelUrl: back,
    });
    await this.audit.record({ action: 'billing.checkout.start', targetType: 'user', targetId: user.id, ownerId: user.id, meta: { planKey, trial: offerTrial } });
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
    if (!HANDLED_EVENTS.has(event.type) || !event.subscriptionId) return;
    // Always read the current state: webhooks arrive out of order and may repeat.
    await this.syncProvider(await gateway.getSubscription(event.subscriptionId));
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
