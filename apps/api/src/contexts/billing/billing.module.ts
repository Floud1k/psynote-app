import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { BILLING_CONFIG, BillingService, type BillingConfig } from './application/billing.service.js';
import { PaymentsService } from './application/payments.service.js';
import { ReferralsService } from './application/referrals.service.js';
import { REFERRAL_REPOSITORY } from './domain/referrals.js';
import { DrizzleReferralRepository } from './infrastructure/drizzle-referral.repository.js';
import { BILLING_ACCOUNT_REPOSITORY, PAYMENT_GATEWAY, PAYMENT_LEDGER, PAYMENT_GATEWAY_OVERRIDE, type PaymentGateway } from './domain/payments.js';
import { PLAN_REPOSITORY, SUBSCRIPTION_REPOSITORY } from './domain/ports.js';
import { DrizzleBillingAccountRepository } from './infrastructure/drizzle-billing-account.repository.js';
import { DrizzlePaymentLedger } from './infrastructure/drizzle-payment.ledger.js';
import { DrizzlePlanRepository, DrizzleSubscriptionRepository } from './infrastructure/drizzle-billing.repositories.js';
import { StripePaymentGateway } from './infrastructure/stripe-payment.gateway.js';
import { AdminBillingController } from './interface/admin-billing.controller.js';
import { BillingController, StripeWebhookController } from './interface/billing.controller.js';
import { SubscriptionGuard } from './interface/subscription.guard.js';

/** Stripe when a key is configured, otherwise no online payments (admins extend subscriptions). */
function paymentGateway(env: Env, override: PaymentGateway | undefined): PaymentGateway | null {
  if (override) return override;
  if (!env.STRIPE_SECRET_KEY) return null;
  return new StripePaymentGateway(env.STRIPE_SECRET_KEY, env.STRIPE_WEBHOOK_SECRET ?? '', env.STRIPE_AUTOMATIC_TAX);
}

@Module({
  controllers: [AdminBillingController, BillingController, StripeWebhookController],
  providers: [
    BillingService,
    PaymentsService,
    ReferralsService,
    SubscriptionGuard,
    { provide: REFERRAL_REPOSITORY, useClass: DrizzleReferralRepository },
    { provide: SUBSCRIPTION_REPOSITORY, useClass: DrizzleSubscriptionRepository },
    { provide: PLAN_REPOSITORY, useClass: DrizzlePlanRepository },
    { provide: BILLING_ACCOUNT_REPOSITORY, useClass: DrizzleBillingAccountRepository },
    { provide: PAYMENT_LEDGER, useClass: DrizzlePaymentLedger },
    {
      provide: PAYMENT_GATEWAY,
      inject: [ENV, { token: PAYMENT_GATEWAY_OVERRIDE, optional: true }],
      useFactory: paymentGateway,
    },
    {
      provide: BILLING_CONFIG,
      inject: [ENV, PAYMENT_GATEWAY],
      useFactory: (env: Env, gateway: PaymentGateway | null): BillingConfig => ({
        trialDays: env.TRIAL_DAYS,
        trialPriceMinor: env.TRIAL_PRICE_MINOR,
        paymentsEnabled: gateway !== null,
        appOrigin: env.APP_ORIGIN.replace(/\/+$/, ''),
        publishableKey: gateway && env.STRIPE_PUBLISHABLE_KEY ? env.STRIPE_PUBLISHABLE_KEY : null,
      }),
    },
  ],
  exports: [BillingService, PaymentsService, SubscriptionGuard],
})
export class BillingModule {}
