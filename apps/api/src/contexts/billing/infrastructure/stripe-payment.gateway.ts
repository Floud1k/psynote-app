import { Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import type {
  CheckoutInput,
  CompletedCheckout,
  PaymentEvent,
  PaymentGateway,
  ProviderStatus,
  ProviderSubscription,
} from '../domain/payments.js';

/** Checkout UI languages we pass to Stripe (it falls back to the browser language otherwise). */
const CHECKOUT_LOCALES = new Set(['ru', 'en', 'pl', 'uk', 'kk']);

const date = (sec: number | null | undefined): Date | null => (sec ? new Date(sec * 1000) : null);
const idOf = (v: string | { id: string } | null | undefined): string | null => (v ? (typeof v === 'string' ? v : v.id) : null);

/** Stripe adapter of the PaymentGateway port: Checkout, subscriptions, billing portal and webhooks. */
export class StripePaymentGateway implements PaymentGateway {
  private readonly stripe: Stripe;
  private readonly logger = new Logger('Stripe');

  constructor(
    secretKey: string,
    private readonly webhookSecret: string,
    private readonly automaticTax: boolean,
  ) {
    this.stripe = new Stripe(secretKey, { maxNetworkRetries: 2, appInfo: { name: 'PsyNote' } });
  }

  async createCheckout(input: CheckoutInput): Promise<{ url: string }> {
    const { plan, trial } = input;
    const currency = plan.currency.toLowerCase();
    const taxBehavior = 'exclusive' as const;
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
      {
        quantity: 1,
        price_data: {
          currency,
          unit_amount: plan.priceMinor,
          tax_behavior: taxBehavior,
          recurring: plan.months % 12 === 0 ? { interval: 'year', interval_count: plan.months / 12 } : { interval: 'month', interval_count: plan.months },
          product_data: { name: `PsyNote — ${plan.title}` },
        },
      },
    ];
    if (trial && trial.priceMinor > 0)
      // One-time price on the first invoice: charged right away, while the subscription is trialing.
      lineItems.push({
        quantity: 1,
        price_data: {
          currency,
          unit_amount: trial.priceMinor,
          tax_behavior: taxBehavior,
          product_data: { name: `PsyNote — trial, ${trial.days} days` },
        },
      });

    const session = await this.call('checkout', () => this.stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: lineItems,
      client_reference_id: input.userId,
      ...(input.customerId
        ? { customer: input.customerId, customer_update: { address: 'auto', name: 'auto' } }
        : { customer_email: input.email }),
      subscription_data: {
        metadata: { userId: input.userId, planKey: plan.key },
        ...(trial ? { trial_period_days: trial.days } : {}),
      },
      metadata: { userId: input.userId, planKey: plan.key },
      automatic_tax: { enabled: this.automaticTax },
      // VAT needs the buyer's country; businesses can enter a VAT id (reverse charge).
      billing_address_collection: this.automaticTax ? 'required' : 'auto',
      tax_id_collection: { enabled: this.automaticTax },
      allow_promotion_codes: true,
      locale: (CHECKOUT_LOCALES.has(input.locale) ? input.locale : 'auto') as Stripe.Checkout.SessionCreateParams.Locale,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
    }));
    if (!session.url) throw new DomainError('PAYMENT_PROVIDER_ERROR', 'Не удалось открыть страницу оплаты');
    return { url: session.url };
  }

  async getCheckout(sessionId: string): Promise<CompletedCheckout> {
    const s = await this.call('checkout.retrieve', () => this.stripe.checkout.sessions.retrieve(sessionId));
    return { userId: s.client_reference_id, customerId: idOf(s.customer), subscriptionId: idOf(s.subscription) };
  }

  async getSubscription(id: string): Promise<ProviderSubscription> {
    return this.map(await this.call('subscription.retrieve', () => this.stripe.subscriptions.retrieve(id)));
  }

  async setCancelAtPeriodEnd(subscriptionId: string, cancel: boolean): Promise<ProviderSubscription> {
    return this.map(
      await this.call('subscription.update', () => this.stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: cancel })),
    );
  }

  async cancelNow(subscriptionId: string): Promise<void> {
    await this.call('subscription.cancel', () => this.stripe.subscriptions.cancel(subscriptionId));
  }

  async createPortal(customerId: string, returnUrl: string, locale: string): Promise<{ url: string }> {
    const s = await this.call('portal', () => this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
      locale: (CHECKOUT_LOCALES.has(locale) ? locale : 'auto') as Stripe.BillingPortal.SessionCreateParams.Locale,
    }));
    return { url: s.url };
  }

  parseEvent(rawBody: Buffer, signature: string): PaymentEvent {
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
    } catch {
      throw new DomainError('VALIDATION_FAILED', 'Неверная подпись вебхука');
    }
    const obj = event.data.object as { object?: string; id?: string; subscription?: unknown; parent?: unknown };
    let subscriptionId: string | null = null;
    if (obj.object === 'subscription') subscriptionId = obj.id ?? null;
    else if (obj.object === 'checkout.session') subscriptionId = idOf(obj.subscription as string | null);
    else if (obj.object === 'invoice') {
      // Newer API versions moved the subscription under parent.subscription_details.
      const parent = obj.parent as { subscription_details?: { subscription?: string | { id: string } } } | null;
      subscriptionId = idOf(parent?.subscription_details?.subscription ?? (obj.subscription as string | null));
    }
    return { type: event.type, subscriptionId };
  }

  /** Provider failures become a 502 for the client; details go to the log only. */
  private async call<T>(what: string, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof DomainError) throw e;
      this.logger.error(`${what}: ${e instanceof Error ? e.message : String(e)}`);
      throw new DomainError('PAYMENT_PROVIDER_ERROR', 'Платёжный сервис временно недоступен, попробуйте позже');
    }
  }

  private map(s: Stripe.Subscription): ProviderSubscription {
    const item = s.items.data[0];
    const legacy = s as unknown as { current_period_start?: number; current_period_end?: number };
    const start = date(item?.current_period_start ?? legacy.current_period_start) ?? new Date(s.start_date * 1000);
    const end = date(item?.current_period_end ?? legacy.current_period_end) ?? start;
    return {
      id: s.id,
      customerId: idOf(s.customer)!,
      userId: s.metadata?.userId ?? null,
      planKey: s.metadata?.planKey ?? null,
      status: s.status as ProviderStatus,
      cancelAtPeriodEnd: s.cancel_at_period_end || !!s.cancel_at,
      currentPeriodStart: start,
      currentPeriodEnd: end,
      trialEnd: date(s.trial_end),
      endedAt: date(s.ended_at),
    };
  }
}
