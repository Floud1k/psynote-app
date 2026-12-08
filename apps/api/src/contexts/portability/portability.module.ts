import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module.js';
import { FinanceModule } from '../finance/finance.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { JournalModule } from '../journal/journal.module.js';
import { LibraryModule } from '../library/library.module.js';
import { PracticeModule } from '../practice/practice.module.js';
import { OWNER_DATA, PortabilityService } from './application/portability.service.js';
import { DrizzleOwnerDataStore } from './infrastructure/owner-data.store.js';
import { PortabilityController } from './interface/portability.controller.js';

/** Integration context: imports legacy backups into, and exports from, every other context. */
@Module({
  imports: [IdentityModule, PracticeModule, FinanceModule, JournalModule, CatalogModule, LibraryModule],
  controllers: [PortabilityController],
  providers: [PortabilityService, { provide: OWNER_DATA, useClass: DrizzleOwnerDataStore }],
})
export class PortabilityModule {}
