import { Injectable } from '@nestjs/common';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { FinanceService } from '../../finance/application/finance.service.js';
import { ClientsService } from '../../practice/application/clients.service.js';
import type { ClientDirectory, ExpenseLedger } from '../domain/ports.js';

@Injectable()
export class PracticeClientDirectory implements ClientDirectory {
  constructor(private readonly clients: ClientsService) {}

  async names(owner: OwnerId): Promise<Map<string, string>> {
    const list = await this.clients.list(owner, { status: 'all', searchNotes: false });
    return new Map(list.map((c) => [c.id, c.name]));
  }
}

@Injectable()
export class FinanceExpenseLedger implements ExpenseLedger {
  constructor(private readonly finance: FinanceService) {}

  async add(owner: OwnerId, period: string, name: string, amountMinor: number): Promise<string> {
    return (await this.finance.addExpense(owner, { period, name, amountMinor })).id;
  }

  async remove(owner: OwnerId, id: string): Promise<void> {
    await this.finance.deleteExpense(owner, id).catch(() => undefined);
  }
}
