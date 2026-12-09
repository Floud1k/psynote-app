import { Controller, Delete, Get, HttpCode, Post, Put } from '@nestjs/common';
import {
  AnalyticsRangeQuery,
  ChannelsQuery,
  MarketingSpendInput,
  type AnalyticsChannels,
  type AnalyticsFeatures,
  type AnalyticsFriction,
  type AnalyticsFunnel,
  type AnalyticsOverview,
  type AnalyticsRevenue,
  type MarketingSpend,
  type UserAnalytics,
} from '@psynote/contracts';
import { CurrentUser, Roles, type AuthUser } from '../../../infrastructure/http/decorators.js';
import { IdParam, ZBody, ZQuery } from '../../../infrastructure/http/zod.js';
import { MarketingSpendStore } from '../infrastructure/marketing-spend.store.js';
import { AdminAnalyticsQuery } from '../infrastructure/admin-analytics.query.js';

@Controller('admin/analytics')
@Roles('admin')
export class AdminAnalyticsController {
  constructor(
    private readonly query: AdminAnalyticsQuery,
    private readonly spend: MarketingSpendStore,
  ) {}

  @Get('overview')
  overview(@ZQuery(AnalyticsRangeQuery) q: AnalyticsRangeQuery): Promise<AnalyticsOverview> {
    return this.query.overview(q);
  }

  @Get('features')
  features(@ZQuery(AnalyticsRangeQuery) q: AnalyticsRangeQuery): Promise<AnalyticsFeatures> {
    return this.query.features(q);
  }

  @Get('friction')
  friction(@ZQuery(AnalyticsRangeQuery) q: AnalyticsRangeQuery): Promise<AnalyticsFriction> {
    return this.query.frictionReport(q);
  }

  @Get('funnel')
  funnel(@ZQuery(AnalyticsRangeQuery) q: AnalyticsRangeQuery): Promise<AnalyticsFunnel> {
    return this.query.funnel(q);
  }

  @Get('revenue')
  revenue(): Promise<AnalyticsRevenue> {
    return this.query.revenue();
  }

  @Get('channels')
  channels(@ZQuery(ChannelsQuery) q: ChannelsQuery): Promise<AnalyticsChannels> {
    return this.query.channels(q);
  }

  @Get('users/:id')
  user(@IdParam() id: string): Promise<UserAnalytics> {
    return this.query.user(id);
  }

  @Get('spend')
  listSpend(): Promise<MarketingSpend[]> {
    return this.spend.list();
  }

  @Post('spend')
  createSpend(@CurrentUser() actor: AuthUser, @ZBody(MarketingSpendInput) body: MarketingSpendInput): Promise<MarketingSpend> {
    return this.spend.create(body, actor.id);
  }

  @Put('spend/:id')
  updateSpend(@IdParam() id: string, @ZBody(MarketingSpendInput) body: MarketingSpendInput): Promise<MarketingSpend> {
    return this.spend.update(id, body);
  }

  @HttpCode(204)
  @Delete('spend/:id')
  async removeSpend(@IdParam() id: string): Promise<void> {
    await this.spend.remove(id);
  }
}
