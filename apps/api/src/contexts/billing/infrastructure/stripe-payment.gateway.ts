import { Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import type {
  CatalogPlan,
  CheckoutInput,
  CompletedCheckout,
  PaidInvoice,
  PaymentEvent,
  PaymentGateway,
  ProviderStatus,
  StartedCheckout,
  ProviderSubscription,
} from '../domain/payments.js';

/** Checkout UI languages we pass to Stripe (it falls back to the browser language otherwise). */
const CHECKOUT_LOCALES = new Set(['ru', 'en', 'pl', 'uk', 'kk']);

const date = (sec: number | null | undefined): Date | null => (sec ? new Date(sec * 1000) : null);
const idOf = (v: string | { id: string } | null | undefined): string | null => (v ? (typeof v === 'string' ? v : v.id) : null);

/**
 * The money an invoice brought, net of tax. An invoice whose only charged lines are one-time items
 * (the first-month fee added at checkout, while the subscription is trialing) is kind 'trial'; any charged subscription line makes it a
 * subscription payment. Free invoices are skipped.
 */
export function paidInvoice(inv: Stripe.Invoice): PaidInvoice | null {
  if (!inv.id || inv.amount_paid <= 0) return null;
  const tax = (inv.total_taxes ?? []).reduce((sum, t) => sum + t.amount, 0);
  const lines = inv.lines?.data ?? [];
  const subscriptionCharged = lines.some((l) => l.amount > 0 && l.parent?.type === 'subscription_item_details');
  const meta = inv.parent?.subscription_details?.metadata ?? {};
  return {
    invoiceId: inv.id,
    userId: meta.userId ?? null,
    customerId: idOf(inv.customer as string | { id: string } | null),
    planKey: meta.planKey ?? null,
    kind: subscriptionCharged || lines.length === 0 ? 'subscription' : 'trial',
    amountMinor: Math.max(0, inv.amount_paid - tax),
    taxMinor: tax,
    currency: inv.currency.toUpperCase(),
    paidAt: date(inv.status_transitions?.paid_at) ?? new Date(inv.created * 1000),
  };
}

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

  async syncPlan(plan: CatalogPlan): Promise<{ productId: string; priceId: string }> {
    const productId = `psynote_plan_${plan.key}`;
    await this.ensureProduct(productId, `PsyNote — ${plan.title}`, plan.active, { planKey: plan.key });
    const recurring: Stripe.PriceCreateParams.Recurring =
      plan.months % 12 === 0
        ? { interval: 'year', interval_count: plan.months / 12 }
        : { interval: 'month', interval_count: plan.months };
    const priceId = await this.ensurePrice(productId, productId, {
      unit_amount: plan.priceMinor,
      currency: plan.currency.toLowerCase(),
      recurring,
    });
    return { productId, priceId };
  }

  async syncIntro(input: { priceMinor: number; currency: string }): Promise<{ priceId: string }> {
    // The id of the former paid trial: a price change replaces its Price under the same lookup key.
    const productId = 'psynote_trial';
    await this.ensureProduct(productId, 'PsyNote — first month', true, { kind: 'intro' });
    const priceId = await this.ensurePrice(productId, productId, {
      unit_amount: input.priceMinor,
      currency: input.currency.toLowerCase(),
    });
    return { priceId };
  }

  /** Product with a fixed id: found again after a database reset, never duplicated. */
  private async ensureProduct(id: string, name: string, active: boolean, metadata: Record<string, string>): Promise<void> {
    await this.call('product.sync', async () => {
      let product: Stripe.Product | null = null;
      try {
        product = await this.stripe.products.retrieve(id);
      } catch (e) {
        if (!(e instanceof Stripe.errors.StripeError) || e.statusCode !== 404) throw e;
      }
      if (!product) await this.stripe.products.create({ id, name, active, metadata });
      else if (product.name !== name || product.active !== active)
        await this.stripe.products.update(id, { name, active });
    });
  }

  /**
   * The active Price under a stable lookup key. Prices are immutable: when the amount or period
   * changed, a new Price takes over the key and the old one is archived (existing subscribers stay
   * on it until moved).
   */
  private async ensurePrice(
    productId: string,
    lookupKey: string,
    want: { unit_amount: number; currency: string; recurring?: Stripe.PriceCreateParams.Recurring },
  ): Promise<string> {
    return this.call('price.sync', async () => {
      const { data } = await this.stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
      const current = data[0];
      const same =
        current &&
        current.product === productId &&
        current.unit_amount === want.unit_amount &&
        current.currency === want.currency &&
        current.tax_behavior === 'exclusive' &&
        (current.recurring?.interval ?? null) === (want.recurring?.interval ?? null) &&
        (current.recurring?.interval_count ?? null) === (want.recurring?.interval_count ?? null);
      if (current && same) return current.id;
      const created = await this.stripe.prices.create({
        product: productId,
        unit_amount: want.unit_amount,
        currency: want.currency,
        tax_behavior: 'exclusive',
        lookup_key: lookupKey,
        transfer_lookup_key: true,
        ...(want.recurring ? { recurring: want.recurring } : {}),
      });
      await this.stripe.products.update(productId, { default_price: created.id });
      if (current) await this.stripe.prices.update(current.id, { active: false });
      return created.id;
    });
  }

  async createCheckout(input: CheckoutInput): Promise<StartedCheckout> {
    const { plan, intro } = input;
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [{ price: plan.priceId, quantity: 1 }];
    // The first month: its one-time price is charged right away, the plan only when the trial ends.
    if (intro) lineItems.push({ price: intro.priceId, quantity: 1 });

    const session = await this.call('checkout', () =>
      this.stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: lineItems,
        client_reference_id: input.userId,
        ...(input.customerId
          ? { customer: input.customerId, customer_update: { address: 'auto', name: 'auto' } }
          : { customer_email: input.email }),
        subscription_data: {
          metadata: { userId: input.userId, planKey: plan.key },
          ...(intro ? { trial_end: Math.floor(intro.endsAt.getTime() / 1000) } : {}),
        },
        metadata: { userId: input.userId, planKey: plan.key },
        automatic_tax: { enabled: this.automaticTax },
        // Businesses can enter a VAT id (reverse charge).
        tax_id_collection: { enabled: this.automaticTax },
        allow_promotion_codes: true,
        ...(input.embedded
          ? {
              // Stripe Elements in the app: the Payment Element asks for the country/postcode VAT needs;
              // the language comes from Stripe.js on the page.
              ui_mode: 'elements' as const,
              billing_address_collection: 'auto' as const,
              return_url: input.returnUrl,
            }
          : {
              // VAT needs the buyer's country.
              billing_address_collection: this.automaticTax ? ('required' as const) : ('auto' as const),
              locale: (CHECKOUT_LOCALES.has(input.locale) ? input.locale : 'auto') as Stripe.Checkout.SessionCreateParams.Locale,
              success_url: input.returnUrl,
              cancel_url: input.cancelUrl,
            }),
      }),
    );
    if (input.embedded) {
      if (!session.client_secret) throw new DomainError('PAYMENT_PROVIDER_ERROR', 'Не удалось открыть оплату');
      return { url: null, clientSecret: session.client_secret };
    }
    if (!session.url) throw new DomainError('PAYMENT_PROVIDER_ERROR', 'Не удалось открыть страницу оплаты');
    return { url: session.url, clientSecret: null };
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

  async creditCustomer(customerId: string, amountMinor: number, currency: string, description: string): Promise<void> {
    // A negative balance transaction is a credit: Stripe applies it to the customer's next invoices.
    await this.call('customer.credit', () =>
      this.stripe.customers.createBalanceTransaction(customerId, {
        amount: -Math.abs(amountMinor),
        currency: currency.toLowerCase(),
        description,
      }),
    );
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
    const result: PaymentEvent = { type: event.type, subscriptionId };
    if (obj.object === 'subscription') subscriptionId = obj.id ?? null;
    else if (obj.object === 'checkout.session') subscriptionId = idOf(obj.subscription as string | null);
    else if (obj.object === 'invoice') {
      // Newer API versions moved the subscription under parent.subscription_details.
      const parent = obj.parent as { subscription_details?: { subscription?: string | { id: string } } } | null;
      subscriptionId = idOf(parent?.subscription_details?.subscription ?? (obj.subscription as string | null));
      if (event.type === 'invoice.paid') result.invoice = paidInvoice(event.data.object as Stripe.Invoice);
    } else if (obj.object === 'charge' && event.type === 'charge.refunded') {
      const charge = event.data.object as Stripe.Charge;
      const paymentRef = idOf(charge.payment_intent);
      if (paymentRef) result.refund = { paymentRef, refundedMinor: charge.amount_refunded };
    }
    return { ...result, subscriptionId };
  }

  async *paidInvoices(): AsyncIterable<PaidInvoice> {
    for await (const inv of this.stripe.invoices.list({ status: 'paid', limit: 100 })) {
      const p = paidInvoice(inv);
      if (p) yield p;
    }
  }

  async invoiceOfPayment(paymentRef: string): Promise<string | null> {
    const list = await this.call('invoice payments', () =>
      this.stripe.invoicePayments.list({ payment: { type: 'payment_intent', payment_intent: paymentRef }, limit: 1 }),
    );
    return idOf(list.data[0]?.invoice as string | { id: string } | undefined);
  }

  /** Provider failures become a 502 for the client; details go to the log only. */
  private async call<T>(what: string, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof DomainError) throw e;
      if (e instanceof Stripe.errors.StripeError)
        this.logger.error(
          `${what}: ${e.message} [type=${e.type} code=${e.code ?? '-'} param=${e.param ?? '-'} status=${e.statusCode ?? '-'} request=${e.requestId ?? '-'}]`,
        );
      else this.logger.error(`${what}: ${e instanceof Error ? e.message : String(e)}`);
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
