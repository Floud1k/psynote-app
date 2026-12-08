import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { SeedService, CATALOG_SEEDER } from './application/seed.service.js';
import { HealthController } from './interface/health.controller.js';

@Module({
  imports: [BillingModule, IdentityModule],
  controllers: [HealthController],
  providers: [SeedService, { provide: CATALOG_SEEDER, useValue: { seed: async () => undefined } }],
  exports: [SeedService],
})
export class SystemModule {}
