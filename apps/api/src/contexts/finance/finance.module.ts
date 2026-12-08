import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { PracticeModule } from '../practice/practice.module.js';
import { FinanceService } from './application/finance.service.js';
import { EXPENSE_REPOSITORY, FINANCE_SETTINGS, HOUSEHOLD_REPOSITORY, PRACTICE_LEDGER, SUPERVISION_SUMMARY } from './domain/ports.js';
import {
  DrizzleExpenseRepository,
  DrizzleFinanceSettingsRepository,
  DrizzleHouseholdRepository,
  SupervisionSummaryQuery,
} from './infrastructure/drizzle-finance.repositories.js';
import { PracticeLedgerAdapter } from './infrastructure/practice-ledger.adapter.js';
import { FinanceController } from './interface/finance.controller.js';

@Module({
  imports: [PracticeModule, IdentityModule],
  controllers: [FinanceController],
  providers: [
    FinanceService,
    { provide: EXPENSE_REPOSITORY, useClass: DrizzleExpenseRepository },
    { provide: FINANCE_SETTINGS, useClass: DrizzleFinanceSettingsRepository },
    { provide: HOUSEHOLD_REPOSITORY, useClass: DrizzleHouseholdRepository },
    { provide: PRACTICE_LEDGER, useClass: PracticeLedgerAdapter },
    { provide: SUPERVISION_SUMMARY, useClass: SupervisionSummaryQuery },
  ],
  exports: [FinanceService, EXPENSE_REPOSITORY, FINANCE_SETTINGS, HOUSEHOLD_REPOSITORY],
})
export class FinanceModule {}
