import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { DrizzleCatalogSeeder } from '../catalog/infrastructure/drizzle-catalog.repository.js';
import { IdentityModule } from '../identity/identity.module.js';
import { SeedService, CATALOG_SEEDER } from './application/seed.service.js';
import { AdminStatsController } from './interface/admin-stats.controller.js';
import { HealthController } from './interface/health.controller.js';
import { AdminStatsQuery } from './infrastructure/admin-stats.query.js';

@Module({
  imports: [BillingModule, IdentityModule, CatalogModule],
  controllers: [HealthController, AdminStatsController],
  providers: [SeedService, AdminStatsQuery, { provide: CATALOG_SEEDER, useExisting: DrizzleCatalogSeeder }],
  exports: [SeedService],
})
export class SystemModule {}
