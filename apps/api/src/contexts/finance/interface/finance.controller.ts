import { Controller, Delete, Get, Patch, Post, Put, Res } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import {
  CopyExpensesRequest,
  ExpenseRequest,
  HouseholdBudget,
  HouseholdExpenseRequest,
  MonthKey,
  ReportPeriod,
  TaxSettings,
  UpdateExpenseRequest,
} from '@psynote/contracts';
import { Owner } from '../../../infrastructure/http/decorators.js';
import { IdParam, ZBody, ZQuery } from '../../../infrastructure/http/zod.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { FinanceService } from '../application/finance.service.js';
import { SettingsService } from '../../identity/application/settings.service.js';

const strip = <T extends { ownerId: unknown }>({ ownerId: _o, ...rest }: T) => rest;
const OptionalMonth = z.object({ month: MonthKey.optional() });
const RequiredMonth = z.object({ month: MonthKey });
const ReportQuery = z.object({ period: ReportPeriod.default('q0'), format: z.enum(['json', 'csv']).default('json') });

@Controller()
export class FinanceController {
  constructor(
    private readonly finance: FinanceService,
    private readonly settings: SettingsService,
  ) {}

  @Get('finance/overview')
  overview(@Owner() owner: OwnerId, @ZQuery(OptionalMonth) q: z.infer<typeof OptionalMonth>) {
    return this.finance.overview(owner, q.month);
  }

  @Get('finance/expenses')
  async expenses(@Owner() owner: OwnerId, @ZQuery(RequiredMonth) q: z.infer<typeof RequiredMonth>) {
    return (await this.finance.listExpenses(owner, q.month)).map(strip);
  }

  @Post('finance/expenses')
  async addExpense(@Owner() owner: OwnerId, @ZBody(ExpenseRequest) body: ExpenseRequest) {
    return strip(await this.finance.addExpense(owner, body));
  }

  @Patch('finance/expenses/:id')
  async updateExpense(
    @Owner() owner: OwnerId,
    @IdParam() id: string,
    @ZBody(UpdateExpenseRequest) body: z.infer<typeof UpdateExpenseRequest>,
  ) {
    return strip(await this.finance.updateExpense(owner, id, body));
  }

  @Delete('finance/expenses/:id')
  async deleteExpense(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.finance.deleteExpense(owner, id);
    return { ok: true };
  }

  @Post('finance/expenses/copy')
  async copy(@Owner() owner: OwnerId, @ZBody(CopyExpensesRequest) body: z.infer<typeof CopyExpensesRequest>) {
    return (await this.finance.copyExpenses(owner, body.from, body.to)).map(strip);
  }

  @Get('finance/tax-settings')
  tax(@Owner() owner: OwnerId) {
    return this.finance.getTax(owner);
  }

  @Put('finance/tax-settings')
  setTax(@Owner() owner: OwnerId, @ZBody(TaxSettings) body: TaxSettings) {
    return this.finance.setTax(owner, body);
  }

  @Get('finance/tax-report')
  async report(
    @Owner() owner: OwnerId,
    @ZQuery(ReportQuery) q: z.infer<typeof ReportQuery>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const r = await this.finance.taxReport(owner, q.period);
    if (q.format === 'json') return r;
    const names = { q0: 'kvartal', q1: 'pr-kvartal', y0: 'god', y1: 'pr-god' } as const;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="psynote-otchet-${names[q.period]}.csv"`);
    return this.finance.taxReportCsv(r, (await this.settings.get(owner)).currency);
  }

  @Get('insights/time')
  time(@Owner() owner: OwnerId) {
    return this.finance.timeStats(owner);
  }

  @Get('insights/techniques')
  techniques(@Owner() owner: OwnerId) {
    return this.finance.techniqueEffectiveness(owner);
  }

  @Get('household/expenses')
  async household(@Owner() owner: OwnerId, @ZQuery(RequiredMonth) q: z.infer<typeof RequiredMonth>) {
    return (await this.finance.listHousehold(owner, q.month)).map(strip);
  }

  @Post('household/expenses')
  async addHousehold(@Owner() owner: OwnerId, @ZBody(HouseholdExpenseRequest) body: HouseholdExpenseRequest) {
    return strip(await this.finance.addHousehold(owner, body));
  }

  @Patch('household/expenses/:id')
  async updateHousehold(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(HouseholdExpenseRequest) body: HouseholdExpenseRequest) {
    return strip(await this.finance.updateHousehold(owner, id, body));
  }

  @Delete('household/expenses/:id')
  async deleteHousehold(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.finance.deleteHousehold(owner, id);
    return { ok: true };
  }

  @Get('household/budget')
  async budget(@Owner() owner: OwnerId) {
    return { monthlyBudgetMinor: await this.finance.getBudget(owner) };
  }

  @Put('household/budget')
  async setBudget(@Owner() owner: OwnerId, @ZBody(HouseholdBudget) body: z.infer<typeof HouseholdBudget>) {
    await this.finance.setBudget(owner, body.monthlyBudgetMinor);
    return body;
  }

  @Get('household/stats')
  stats(@Owner() owner: OwnerId, @ZQuery(OptionalMonth) q: z.infer<typeof OptionalMonth>) {
    return this.finance.householdStats(owner, q.month);
  }
}

