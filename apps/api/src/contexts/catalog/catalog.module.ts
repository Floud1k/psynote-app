import { Module } from '@nestjs/common';
import { CatalogService } from './application/catalog.service.js';
import { CATALOG_REPOSITORY } from './domain/ports.js';
import { DrizzleCatalogRepository, DrizzleCatalogSeeder } from './infrastructure/drizzle-catalog.repository.js';
import { AdminCatalogController, CatalogController } from './interface/catalog.controllers.js';

@Module({
  controllers: [CatalogController, AdminCatalogController],
  providers: [CatalogService, DrizzleCatalogSeeder, { provide: CATALOG_REPOSITORY, useClass: DrizzleCatalogRepository }],
  exports: [CatalogService, DrizzleCatalogSeeder],
})
export class CatalogModule {}
