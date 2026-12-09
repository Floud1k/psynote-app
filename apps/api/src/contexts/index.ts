import type { Type } from '@nestjs/common';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { LibraryModule } from './library/library.module.js';
import { FinanceModule } from './finance/finance.module.js';
import { JournalModule } from './journal/journal.module.js';
import { PortabilityModule } from './portability/portability.module.js';
import { PracticeModule } from './practice/practice.module.js';

/** Feature contexts registered in the application (identity/billing/audit/system are core). */
export const CONTEXT_MODULES: Type[] = [PracticeModule, FinanceModule, JournalModule, CatalogModule, LibraryModule, PortabilityModule, AnalyticsModule];
