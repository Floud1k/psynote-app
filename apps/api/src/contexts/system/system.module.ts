import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { DrizzleCatalogSeeder } from '../catalog/infrastructure/drizzle-catalog.repository.js';
import { IdentityModule } from '../identity/identity.module.js';
import { SeedService, CATALOG_SEEDER } from './application/seed.service.js';
import { HealthController } from './interface/health.controller.js';

@Module({
  imports: [BillingModule, IdentityModule, CatalogModule],
  controllers: [HealthController],
  providers: [SeedService, { provide: CATALOG_SEEDER, useExisting: DrizzleCatalogSeeder }],
  exports: [SeedService],
})
export class SystemModule {}
