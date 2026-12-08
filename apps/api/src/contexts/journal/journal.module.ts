import { Module } from '@nestjs/common';
import { FieldCodec } from '../../infrastructure/crypto/field-codec.js';
import { FinanceModule } from '../finance/finance.module.js';
import { PracticeModule } from '../practice/practice.module.js';
import { JournalService } from './application/journal.service.js';
import { CLIENT_DIRECTORY, EXPENSE_LEDGER, JOURNAL_REPOSITORY } from './domain/ports.js';
import { DrizzleJournalRepository } from './infrastructure/drizzle-journal.repository.js';
import { FinanceExpenseLedger, PracticeClientDirectory } from './infrastructure/facades.js';
import { JournalController } from './interface/journal.controller.js';

@Module({
  imports: [PracticeModule, FinanceModule],
  controllers: [JournalController],
  providers: [
    FieldCodec,
    JournalService,
    { provide: JOURNAL_REPOSITORY, useClass: DrizzleJournalRepository },
    { provide: CLIENT_DIRECTORY, useClass: PracticeClientDirectory },
    { provide: EXPENSE_LEDGER, useClass: FinanceExpenseLedger },
  ],
  exports: [JournalService, JOURNAL_REPOSITORY],
})
export class JournalModule {}
