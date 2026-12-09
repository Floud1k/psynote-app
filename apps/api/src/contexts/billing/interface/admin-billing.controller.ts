import { Controller, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  ExtendSubscriptionRequest,
  Plan,
  SetSubscriptionRequest,
  type SubscriptionHistoryItem,
} from '@psynote/contracts';
import { CurrentUser, Roles, type AuthUser } from '../../../infrastructure/http/decorators.js';
import { IdParam, ZBody } from '../../../infrastructure/http/zod.js';
import { BillingService } from '../application/billing.service.js';
import { PaymentsService } from '../application/payments.service.js';

@Controller('admin')
@Roles('admin')
export class AdminBillingController {
  constructor(
    private readonly billing: BillingService,
    private readonly payments: PaymentsService,
  ) {}

  /** One-time import of every paid invoice from the provider (revenue / LTV reports). */
  @HttpCode(200)
  @Post('payments/backfill')
  backfillPayments() {
    return this.payments.backfillPayments();
  }

  @Get('users/:id/subscription')
  get(@IdParam() id: string) {
    return this.billing.view(id);
  }

  @Put('users/:id/subscription')
  set(@CurrentUser() actor: AuthUser, @IdParam() id: string, @ZBody(SetSubscriptionRequest) body: SetSubscriptionRequest) {
    return this.billing.set(id, body, actor.id);
  }

  @HttpCode(200)
  @Post('users/:id/subscription/extend')
  extend(
    @CurrentUser() actor: AuthUser,
    @IdParam() id: string,
    @ZBody(ExtendSubscriptionRequest) body: ExtendSubscriptionRequest,
  ) {
    return this.billing.extend(id, body.planKey, body.note, actor.id);
  }

  @Get('users/:id/subscription/history')
  async history(@IdParam() id: string): Promise<SubscriptionHistoryItem[]> {
    const rows = await this.billing.history(id);
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      planKey: r.planKey,
      startsAt: r.startsAt.toISOString(),
      expiresAt: r.expiresAt.toISOString(),
      note: r.note,
      changedBy: r.changedByEmail,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  @Get('plans')
  plans() {
    return this.billing.listPlans(true);
  }

  @Post('plans')
  async createPlan(@ZBody(Plan) body: Plan) {
    const plan = await this.billing.savePlan(body, true);
    await this.payments.syncPlan(plan.key);
    return plan;
  }

  @Patch('plans/:key')
  async updatePlan(@Param('key') key: string, @ZBody(Plan) body: Plan) {
    const plan = await this.billing.savePlan({ ...body, key }, false);
    await this.payments.syncPlan(key);
    return plan;
  }

  /** Re-sync every plan and the trial fee with Stripe (e.g. after changing the Stripe account). */
  @HttpCode(200)
  @Post('plans/stripe-sync')
  syncStripe() {
    return this.payments.syncCatalog();
  }
}
