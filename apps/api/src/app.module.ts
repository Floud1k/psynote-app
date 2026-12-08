import { Module, type DynamicModule, type Type } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CoreModule, type CoreOptions } from './core.module.js';
import { ErrorFilter } from './infrastructure/http/error.filter.js';
import { AuditModule } from './contexts/audit/audit.module.js';
import { BillingModule } from './contexts/billing/billing.module.js';
import { SubscriptionGuard } from './contexts/billing/interface/subscription.guard.js';
import { IdentityModule } from './contexts/identity/identity.module.js';
import { JwtAuthGuard, RolesGuard } from './contexts/identity/interface/guards.js';
import { SystemModule } from './contexts/system/system.module.js';
import { CONTEXT_MODULES } from './contexts/index.js';

@Module({})
export class AppModule {
  static forRoot(opts: CoreOptions): DynamicModule {
    const modules: Type[] = [AuditModule, BillingModule, IdentityModule, SystemModule, ...CONTEXT_MODULES];
    return {
      module: AppModule,
      imports: [
        CoreModule.forRoot(opts),
        ThrottlerModule.forRoot({
          throttlers: [{ name: 'default', ttl: 60_000, limit: 600 }],
          skipIf: () => opts.env.NODE_ENV === 'test',
        }),
        ...modules,
      ],
      providers: [
        { provide: APP_FILTER, useClass: ErrorFilter },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useExisting: JwtAuthGuard },
        { provide: APP_GUARD, useExisting: RolesGuard },
        { provide: APP_GUARD, useExisting: SubscriptionGuard },
      ],
    };
  }
}
