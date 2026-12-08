import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { ALLOW_EXPIRED, IS_PUBLIC, ROLES, type AuthedRequest } from '../../../infrastructure/http/decorators.js';
import { BillingService } from '../application/billing.service.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/** An expired subscription makes the app read-only (402 on writes). */
@Injectable()
export class SubscriptionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly billing: BillingService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    if (this.reflector.getAllAndOverride<boolean>(ALLOW_EXPIRED, targets)) return true;
    if (this.reflector.getAllAndOverride<string[]>(ROLES, targets)?.length) return true;
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    if (SAFE.has(req.method) || !req.user || req.user.role === 'admin') return true;
    if (await this.billing.isActive(req.user.id)) return true;
    throw new DomainError('SUBSCRIPTION_EXPIRED', 'Подписка закончилась: данные доступны только для чтения');
  }
}
