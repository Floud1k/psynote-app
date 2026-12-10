import { Inject, Injectable } from '@nestjs/common';
import {
  HOUSEHOLD_CATEGORIES,
  minorToCsv,
  monthName,
  type ExpenseRequest,
  type HouseholdExpenseRequest,
  type HouseholdStats,
  type MonthOverview,
  type TaxReport,
  type TechniqueEffectiveness,
  type TimeStats,
} from '@psynote/contracts';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { addDays, daysInMonth, monthEnd, monthStart, shiftMonth } from '../../../shared-kernel/domain/local-date.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import {
  EXPENSE_REPOSITORY,
  FINANCE_SETTINGS,
  HOUSEHOLD_REPOSITORY,
  PRACTICE_LEDGER,
  SUPERVISION_SUMMARY,
  type ExpenseData,
  type ExpenseRepository,
  type FinanceSettingsRepository,
  type HouseholdExpenseData,
  type HouseholdRepository,
  type LedgerSession,
  type PracticeLedger,
  type SupervisionSummary,
} from '../domain/ports.js';
import { computeTaxMinor, reportMonths, validateTax, type ReportPeriod, type TaxSettings } from '../domain/tax.js';

interface MonthStats {
  sessions: number;
  minutes: number;
  incomeMinor: number;
  waitingMinor: number;
}

const monthIdx = (k: string) => +k.slice(0, 4) * 12 + +k.slice(5, 7);

@Injectable()
export class FinanceService {
  constructor(
    @Inject(EXPENSE_REPOSITORY) private readonly expenses: ExpenseRepository,
    @Inject(FINANCE_SETTINGS) private readonly settings: FinanceSettingsRepository,
    @Inject(HOUSEHOLD_REPOSITORY) private readonly household: HouseholdRepository,
    @Inject(PRACTICE_LEDGER) private readonly ledger: PracticeLedger,
    @Inject(SUPERVISION_SUMMARY) private readonly supervision: SupervisionSummary,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
  ) {}

  /* ───── expenses ───── */

  async listExpenses(owner: OwnerId, period: string): Promise<ExpenseData[]> {
    return (await this.expenses.list(owner, period)).sort((a, b) => a.sort - b.sort);
  }

  async addExpense(owner: OwnerId, req: ExpenseRequest): Promise<ExpenseData> {
    const existing = await this.expenses.list(owner, req.period);
    const e = { id: newId(), ownerId: owner, ...req, sort: existing.length };
    await this.expenses.save(e);
    return e;
  }

  async updateExpense(owner: OwnerId, id: string, patch: { name?: string; amountMinor?: number }): Promise<ExpenseData> {
    const e = await this.expenses.find(owner, id);
    if (!e) throw DomainError.notFound('Запись о расходе');
    const next = { ...e, ...patch };
    await this.expenses.save(next);
    return next;
  }

  async deleteExpense(owner: OwnerId, id: string): Promise<void> {
    if (!(await this.expenses.find(owner, id))) throw DomainError.notFound('Запись о расходе');
    await this.expenses.delete(owner, id);
  }

  /** Copies a month's list of expenses into another month (legacy "copy from"). */
  async copyExpenses(owner: OwnerId, from: string, to: string): Promise<ExpenseData[]> {
    if (from === to) throw DomainError.rule('Выберите другой месяц');
    return this.tx.run(async () => {
      const src = await this.expenses.list(owner, from);
      const base = (await this.expenses.list(owner, to)).length;
      const created = src.map((e, i) => ({ ...e, id: newId(), period: to, sort: base + i }));
      for (const e of created) await this.expenses.save(e);
      return this.listExpenses(owner, to);
    });
  }

  getTax(owner: OwnerId): Promise<TaxSettings> {
    return this.settings.get(owner);
  }

  async setTax(owner: OwnerId, s: TaxSettings): Promise<TaxSettings> {
    const v = validateTax(s);
    await this.settings.save(owner, v);
    return v;
  }

  /* ───── reports ───── */

  private stats(sessions: LedgerSession[], sales: { date: string; priceMinor: number }[], month: string): MonthStats {
    const done = sessions.filter((s) => s.done && s.status === 'scheduled' && s.date.startsWith(month));
    return {
      sessions: done.length,
      minutes: done.reduce((a, s) => a + s.minutes, 0),
      incomeMinor:
        done.filter((s) => s.paid && !s.charged).reduce((a, s) => a + s.priceMinor, 0) +
        sales.filter((p) => p.date.startsWith(month)).reduce((a, p) => a + p.priceMinor, 0),
      waitingMinor: done.filter((s) => !s.paid).reduce((a, s) => a + s.priceMinor, 0),
    };
  }

  async overview(owner: OwnerId, month?: string): Promise<MonthOverview> {
    const today = await this.ledger.today(owner);
    const m = month && month <= today.month ? month : today.month;
    const prev = shiftMonth(m, -1);
    const from = monthStart(prev);
    const to = monthEnd(m);
    const [sessions, sales, list, tax, periods] = await Promise.all([
      this.ledger.sessions(owner, from, to),
      this.ledger.packageSales(owner, from, to),
      this.listExpenses(owner, m),
      this.settings.get(owner),
      this.expenses.periodsWithData(owner),
    ]);
    const cur = this.stats(sessions, sales, m);
    const before = this.stats(sessions, sales, prev);
    const expensesMinor = list.reduce((a, e) => a + e.amountMinor, 0);
    const taxMinor = computeTaxMinor(cur.incomeMinor, expensesMinor, tax);
    const netMinor = cur.incomeMinor - expensesMinor - taxMinor;
    const hours = Math.round((cur.minutes / 60) * 10) / 10;
    return {
      month: m,
      ...cur,
      expensesMinor,
      taxMinor,
      netMinor,
      hours,
      perHourMinor: hours ? Math.round(netMinor / hours) : 0,
      previous: { incomeMinor: before.incomeMinor, sessions: before.sessions },
      expenses: list.map(({ ownerId: _o, sort: _s, ...e }) => e),
      copyFrom: periods
        .filter((k) => k !== m)
        .sort((a, b) => Math.abs(monthIdx(a) - monthIdx(m)) - Math.abs(monthIdx(b) - monthIdx(m)) || (a < b ? 1 : -1))
        .slice(0, 4),
    };
  }

  async taxReport(owner: OwnerId, period: ReportPeriod): Promise<TaxReport> {
    const today = await this.ledger.today(owner);
    const { name, months } = reportMonths(period, today.month);
    const shown = months.filter((k) => k <= today.month);
    const tax = await this.settings.get(owner);
    const from = monthStart(months[0]!);
    const to = monthEnd(months[months.length - 1]!);
    const [sessions, sales, totals] = await Promise.all([
      this.ledger.sessions(owner, from, to),
      this.ledger.packageSales(owner, from, to),
      this.expenses.totalsByPeriod(owner, shown),
    ]);
    const rows = shown.map((k) => {
      const ms = this.stats(sessions, sales, k);
      const ex = totals.get(k) ?? 0;
      return {
        month: k,
        name: `${monthName(k, true)} ${k.slice(0, 4)}`,
        sessions: ms.sessions,
        incomeMinor: ms.incomeMinor,
        expensesMinor: ex,
        taxMinor: computeTaxMinor(ms.incomeMinor, ex, tax),
      };
    });
    const total = rows.reduce(
      (a, r) => ({
        sessions: a.sessions + r.sessions,
        incomeMinor: a.incomeMinor + r.incomeMinor,
        expensesMinor: a.expensesMinor + r.expensesMinor,
        taxMinor: a.taxMinor + r.taxMinor,
      }),
      { sessions: 0, incomeMinor: 0, expensesMinor: 0, taxMinor: 0 },
    );
    return { period, name, rate: tax.rate, base: tax.base, rows, total };
  }

  /** CSV in the legacy layout: BOM, header lines, semicolons, decimal comma. */
  taxReportCsv(r: TaxReport, currency = 'BYN'): string {
    const head =
      `PsyNote — отчёт о доходах: ${r.name}\n` +
      `Ставка налога: ${String(r.rate).replace('.', ',')}%, база: ${r.base === 'income' ? 'доход' : 'доход минус расходы'}\n\n`;
    const lines = [`Месяц;Сессий;Доход, ${currency};Расходы, ${currency};Налог, ${currency}`];
    for (const row of r.rows)
      lines.push([row.name, row.sessions, minorToCsv(row.incomeMinor), minorToCsv(row.expensesMinor), minorToCsv(row.taxMinor)].join(';'));
    lines.push(['Итого', r.total.sessions, minorToCsv(r.total.incomeMinor), minorToCsv(r.total.expensesMinor), minorToCsv(r.total.taxMinor)].join(';'));
    return '﻿' + head + lines.join('\n') + '\n';
  }

  async timeStats(owner: OwnerId): Promise<TimeStats> {
    const today = await this.ledger.today(owner);
    const m = today.month;
    const weekEnd = addDays(today.date, 6);
    const from = monthStart(m) < today.date ? monthStart(m) : today.date;
    const to = monthEnd(m) > weekEnd ? monthEnd(m) : weekEnd;
    const sessions = (await this.ledger.sessions(owner, addDays(from, -90), to)).filter((s) => s.status === 'scheduled' || s.done);
    const active = sessions.filter((s) => s.status === 'scheduled');
    const week = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today.date, i);
      const day = active.filter((s) => s.date === date);
      return { date, sessions: day.length, minutes: day.reduce((a, s) => a + s.minutes, 0) };
    });
    const dim = daysInMonth(m);
    const ranges: [number, number][] = [
      [1, 7],
      [8, 14],
      [15, 21],
      [22, 28],
    ];
    if (dim > 28) ranges.push([29, dim]);
    const month = ranges.map(([a, b]) => {
      const list = active.filter((s) => s.date.startsWith(m) && +s.date.slice(8, 10) >= a && +s.date.slice(8, 10) <= b);
      return { label: a === b ? `${a}` : `${a}–${b}`, sessions: list.length, minutes: list.reduce((x, s) => x + s.minutes, 0) };
    });
    const finished = sessions.filter((s) => s.done && s.date >= addDays(today.date, -90));
    const loads = finished.map((s) => s.load).filter((l): l is number => l !== null);
    const sup = await this.supervision.forYear(owner, +today.date.slice(0, 4));
    return {
      week,
      month,
      totals: {
        weekSessions: week.reduce((a, d) => a + d.sessions, 0),
        weekMinutes: week.reduce((a, d) => a + d.minutes, 0),
        monthSessions: month.reduce((a, d) => a + d.sessions, 0),
        monthMinutes: month.reduce((a, d) => a + d.minutes, 0),
        avgLoad: loads.length ? Math.round((loads.reduce((a, l) => a + l, 0) / loads.length) * 10) / 10 : null,
        noShowRate: finished.length ? Math.round((finished.filter((s) => s.status === 'no_show').length / finished.length) * 1000) / 10 : 0,
      },
      supervision: { year: +today.date.slice(0, 4), ...sup },
    };
  }

  async techniqueEffectiveness(owner: OwnerId): Promise<TechniqueEffectiveness> {
    const today = await this.ledger.today(owner);
    const sessions = await this.ledger.sessions(owner, '1970-01-01', today.date);
    const map = new Map<string, TechniqueEffectiveness[number] & { clientSet: Set<string> }>();
    for (const s of sessions)
      for (const t of s.techniques) {
        const cur = map.get(t.slug) ?? {
          slug: t.slug,
          title: t.title,
          used: 0,
          rated: 0,
          worked: 0,
          partly: 0,
          failed: 0,
          clients: 0,
          clientSet: new Set<string>(),
        };
        cur.used += 1;
        if (t.rating !== null) cur.rated += 1;
        if (t.rating === 2) cur.worked += 1;
        if (t.rating === 1) cur.partly += 1;
        if (t.rating === 0) cur.failed += 1;
        cur.clientSet.add(s.clientId);
        map.set(t.slug, cur);
      }
    return [...map.values()]
      .map(({ clientSet, ...r }) => ({ ...r, clients: clientSet.size }))
      .sort((a, b) => b.used - a.used || a.title.localeCompare(b.title, 'ru'));
  }

  /* ───── household (home mode) ───── */

  async listHousehold(owner: OwnerId, month: string): Promise<HouseholdExpenseData[]> {
    return (await this.household.list(owner, monthStart(month), monthEnd(month))).sort((a, b) => (a.date < b.date ? 1 : -1));
  }

  async addHousehold(owner: OwnerId, req: HouseholdExpenseRequest): Promise<HouseholdExpenseData> {
    const e = { id: newId(), ownerId: owner, ...req };
    await this.household.save(e);
    return e;
  }

  async updateHousehold(owner: OwnerId, id: string, req: HouseholdExpenseRequest): Promise<HouseholdExpenseData> {
    const e = await this.household.find(owner, id);
    if (!e) throw DomainError.notFound('Запись о расходе');
    const next = { ...e, ...req };
    await this.household.save(next);
    return next;
  }

  async deleteHousehold(owner: OwnerId, id: string): Promise<void> {
    if (!(await this.household.find(owner, id))) throw DomainError.notFound('Запись о расходе');
    await this.household.delete(owner, id);
  }

  getBudget(owner: OwnerId) {
    return this.household.getBudget(owner);
  }

  setBudget(owner: OwnerId, minor: number | null) {
    return this.household.setBudget(owner, minor);
  }

  async householdStats(owner: OwnerId, month?: string): Promise<HouseholdStats> {
    const today = await this.ledger.today(owner);
    const m = month ?? today.month;
    const firstMonth = shiftMonth(m, -5);
    const list = await this.household.list(owner, monthStart(firstMonth), monthEnd(m));
    const cur = list.filter((e) => e.date.startsWith(m));
    return {
      month: m,
      totalMinor: cur.reduce((a, e) => a + e.amountMinor, 0),
      budgetMinor: await this.household.getBudget(owner),
      byCategory: HOUSEHOLD_CATEGORIES.map((c) => ({
        category: c.key,
        amountMinor: cur.filter((e) => e.category === c.key).reduce((a, e) => a + e.amountMinor, 0),
      })).filter((c) => c.amountMinor > 0),
      byDay: Array.from({ length: daysInMonth(m) }, (_, i) => {
        const date = addDays(monthStart(m), i);
        return { date, amountMinor: cur.filter((e) => e.date === date).reduce((a, e) => a + e.amountMinor, 0) };
      }),
      months: Array.from({ length: 6 }, (_, i) => {
        const k = shiftMonth(firstMonth, i);
        return { month: k, amountMinor: list.filter((e) => e.date.startsWith(k)).reduce((a, e) => a + e.amountMinor, 0) };
      }),
    };
  }
}
