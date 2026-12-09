import { Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  CheckoutRequest,
  ConfirmCheckoutRequest,
  PortalRequest,
  type BillingView,
  type CheckoutResponse,
  type PricingView,
  type RedirectResponse,
} from '@psynote/contracts';
import { AllowExpired, CurrentUser, Public, type AuthUser } from '../../../infrastructure/http/decorators.js';
import { ZBody } from '../../../infrastructure/http/zod.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { PaymentsService } from '../application/payments.service.js';

/** Viewing an account as an admin must not buy or cancel anything on the user's behalf. */
function assertOwnSession(user: AuthUser): void {
  if (user.impersonatorId) throw new DomainError('FORBIDDEN', 'Недоступно в режиме просмотра');
}

@Controller('billing')
export class BillingController {
  constructor(private readonly payments: PaymentsService) {}

  /** Public prices for the pricing page. */
  @Public()
  @Get('pricing')
  pricing(): Promise<PricingView> {
    return this.payments.pricing();
  }

  @Get('me')
  view(@CurrentUser() user: AuthUser): Promise<BillingView> {
    return this.payments.view(user.id);
  }

  // Buying and cancelling work with an expired subscription too: that is how access comes back.
  @AllowExpired()
  @HttpCode(200)
  @Post('checkout')
  checkout(@CurrentUser() user: AuthUser, @ZBody(CheckoutRequest) body: CheckoutRequest): Promise<CheckoutResponse> {
    assertOwnSession(user);
    return this.payments.checkout(user, body.planKey, body.locale, body.returnTo, body.embedded);
  }

  @AllowExpired()
  @HttpCode(200)
  @Post('checkout/confirm')
  confirm(@CurrentUser() user: AuthUser, @ZBody(ConfirmCheckoutRequest) body: ConfirmCheckoutRequest): Promise<BillingView> {
    return this.payments.confirmCheckout(user.id, body.sessionId);
  }

  @AllowExpired()
  @HttpCode(200)
  @Post('cancel')
  cancel(@CurrentUser() user: AuthUser): Promise<BillingView> {
    assertOwnSession(user);
    return this.payments.setCancelled(user.id, true);
  }

  @AllowExpired()
  @HttpCode(200)
  @Post('resume')
  resume(@CurrentUser() user: AuthUser): Promise<BillingView> {
    assertOwnSession(user);
    return this.payments.setCancelled(user.id, false);
  }

  @AllowExpired()
  @HttpCode(200)
  @Post('portal')
  portal(@CurrentUser() user: AuthUser, @ZBody(PortalRequest) body: PortalRequest): Promise<RedirectResponse> {
    assertOwnSession(user);
    return this.payments.portal(user.id, body.locale);
  }
}

/** Stripe → us. Authenticated by the signature over the raw body (see bootstrap). */
@Controller('billing/stripe')
export class StripeWebhookController {
  constructor(private readonly payments: PaymentsService) {}

  @Public()
  @SkipThrottle()
  @HttpCode(200)
  @Post('webhook')
  async webhook(@Req() req: Request): Promise<{ received: true }> {
    const signature = req.headers['stripe-signature'];
    if (typeof signature !== 'string' || !Buffer.isBuffer(req.body))
      throw new DomainError('VALIDATION_FAILED', 'Неверный запрос вебхука');
    await this.payments.handleWebhook(req.body, signature);
    return { received: true };
  }
}
