import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AnalyticsRetention } from './application/analytics-retention.js';
import { AnalyticsService } from './application/analytics.service.js';
import { MarketingSpendStore } from './infrastructure/marketing-spend.store.js';
import { ANALYTICS_STORE } from './domain/ports.js';
import { AdminAnalyticsQuery } from './infrastructure/admin-analytics.query.js';
import { DrizzleAnalyticsStore } from './infrastructure/drizzle-analytics.store.js';
import { AdminAnalyticsController } from './interface/admin-analytics.controller.js';
import { AnalyticsController } from './interface/analytics.controller.js';
import { FeatureUsageInterceptor } from './interface/feature-usage.interceptor.js';

/** First-party product, marketing and revenue analytics. */
@Module({
  controllers: [AnalyticsController, AdminAnalyticsController],
  providers: [
    AnalyticsService,
    AnalyticsRetention,
    MarketingSpendStore,
    AdminAnalyticsQuery,
    { provide: ANALYTICS_STORE, useClass: DrizzleAnalyticsStore },
    { provide: APP_INTERCEPTOR, useClass: FeatureUsageInterceptor },
  ],
})
export class AnalyticsModule {}
