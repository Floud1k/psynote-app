import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { BILLING_CONFIG, BillingService } from './application/billing.service.js';
import { PLAN_REPOSITORY, SUBSCRIPTION_REPOSITORY } from './domain/ports.js';
import { DrizzlePlanRepository, DrizzleSubscriptionRepository } from './infrastructure/drizzle-billing.repositories.js';
import { AdminBillingController } from './interface/admin-billing.controller.js';
import { SubscriptionGuard } from './interface/subscription.guard.js';

@Module({
  controllers: [AdminBillingController],
  providers: [
    BillingService,
    SubscriptionGuard,
    { provide: SUBSCRIPTION_REPOSITORY, useClass: DrizzleSubscriptionRepository },
    { provide: PLAN_REPOSITORY, useClass: DrizzlePlanRepository },
    { provide: BILLING_CONFIG, inject: [ENV], useFactory: (env: Env) => ({ trialDays: env.TRIAL_DAYS }) },
  ],
  exports: [BillingService, SubscriptionGuard],
})
export class BillingModule {}
