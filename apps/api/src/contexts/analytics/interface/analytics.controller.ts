import { Controller, HttpCode, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AcquisitionRequest, TrackBatch } from '@psynote/contracts';
import { AllowExpired, CurrentUser, Public, type AuthedRequest, type AuthUser } from '../../../infrastructure/http/decorators.js';
import { ZBody } from '../../../infrastructure/http/zod.js';
import { AnalyticsService } from '../application/analytics.service.js';

/** Product analytics from the browser (signed in or not). */
@Controller('analytics')
@AllowExpired()
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Public()
  @HttpCode(204)
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @Post('events')
  async track(@Req() req: AuthedRequest, @ZBody(TrackBatch) body: TrackBatch): Promise<void> {
    await this.analytics.track(body, req.user);
  }

  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('acquisition')
  async acquisition(@CurrentUser() user: AuthUser, @ZBody(AcquisitionRequest) body: AcquisitionRequest): Promise<void> {
    await this.analytics.acquisition(user, body);
  }
}
