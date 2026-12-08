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

@Controller('admin')
@Roles('admin')
export class AdminBillingController {
  constructor(private readonly billing: BillingService) {}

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
  createPlan(@ZBody(Plan) body: Plan) {
    return this.billing.savePlan(body, true);
  }

  @Patch('plans/:key')
  updatePlan(@Param('key') key: string, @ZBody(Plan) body: Plan) {
    return this.billing.savePlan({ ...body, key }, false);
  }
}
