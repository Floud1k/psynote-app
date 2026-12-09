import { Inject, Injectable, Logger, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { tap, type Observable } from 'rxjs';
import type { AuthedRequest } from '../../../infrastructure/http/decorators.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { featureKey } from '../domain/analytics.js';
import { ANALYTICS_STORE, type AnalyticsStore } from '../domain/ports.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SCREEN = /^[\w\-/:.*?=&]{0,96}$/;

/**
 * Every successful change a user makes is a use of some feature: it is recorded as
 * `feature.used` with the route pattern (`post /clients/:id/notes`) — never ids or content.
 * The browser adds its device, visit and screen in headers so the use joins the visit.
 */
@Injectable()
export class FeatureUsageInterceptor implements NestInterceptor {
  private readonly logger = new Logger('Analytics');

  constructor(
    @Inject(ANALYTICS_STORE) private readonly store: AnalyticsStore,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    return next.handle().pipe(
      tap(() => {
        const user = req.user;
        if (!user || user.role !== 'user' || user.impersonatorId) return;
        const route = (req.route as { path?: string } | undefined)?.path;
        const feature = route ? featureKey(req.method, route) : null;
        if (!feature) return;
        const anon = req.header('x-analytics-anon');
        const session = req.header('x-analytics-session');
        const screen = req.header('x-analytics-screen') ?? '';
        this.store
          .recordFeature({
            userId: user.id,
            anonId: anon && UUID.test(anon) ? anon : user.id,
            sessionId: session && UUID.test(session) ? session : user.id,
            screen: SCREEN.test(screen) ? screen : '',
            feature,
            at: this.clock.now(),
          })
          .catch((e: Error) => this.logger.warn(`feature usage not recorded: ${e.message}`));
      }),
    );
  }
}
