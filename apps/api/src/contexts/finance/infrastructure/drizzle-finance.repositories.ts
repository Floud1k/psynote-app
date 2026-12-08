import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, gte, inArray, lte, sql, type SQL } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import {
  expenses,
  financeSettings,
  householdExpenses,
  householdSettings,
  supervisionRecords,
} from '../../../infrastructure/db/schema/index.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import type {
  ExpenseData,
  ExpenseRepository,
  FinanceSettingsRepository,
  HouseholdExpenseData,
  HouseholdRepository,
  SupervisionSummary,
} from '../domain/ports.js';
import { DEFAULT_TAX, type TaxSettings } from '../domain/tax.js';

@Injectable()
export class DrizzleExpenseRepository implements ExpenseRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}
  private get db() {
    return this.database.db;
  }

  async list(owner: OwnerId, period?: string): Promise<ExpenseData[]> {
    const where: SQL[] = [eq(expenses.ownerId, owner)];
    if (period) where.push(eq(expenses.period, period));
    const rows = await this.db.select().from(expenses).where(and(...where)).orderBy(asc(expenses.sort));
    return rows.map((r) => ({ id: r.id, ownerId: r.ownerId as OwnerId, period: r.period, name: r.name, amountMinor: r.amountMinor, sort: r.sort }));
  }

  async periodsWithData(owner: OwnerId): Promise<string[]> {
    const rows = await this.db.selectDistinct({ p: expenses.period }).from(expenses).where(eq(expenses.ownerId, owner));
    return rows.map((r) => r.p);
  }

  async find(owner: OwnerId, id: string): Promise<ExpenseData | null> {
    return (await this.list(owner)).find((e) => e.id === id) ?? null;
  }

  async save(e: ExpenseData): Promise<void> {
    await this.db
      .insert(expenses)
      .values(e)
      .onConflictDoUpdate({ target: expenses.id, set: { name: e.name, amountMinor: e.amountMinor, sort: e.sort, updatedAt: new Date() } });
  }

  async delete(owner: OwnerId, id: string): Promise<void> {
    await this.db.delete(expenses).where(and(eq(expenses.ownerId, owner), eq(expenses.id, id)));
  }

  async totalsByPeriod(owner: OwnerId, periods: string[]): Promise<Map<string, number>> {
    if (!periods.length) return new Map();
    const rows = await this.db
      .select({ p: expenses.period, total: sql<number>`coalesce(sum(${expenses.amountMinor}), 0)`.mapWith(Number) })
      .from(expenses)
      .where(and(eq(expenses.ownerId, owner), inArray(expenses.period, periods)))
      .groupBy(expenses.period);
    return new Map(rows.map((r) => [r.p, r.total]));
  }
}

@Injectable()
export class DrizzleFinanceSettingsRepository implements FinanceSettingsRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async get(owner: OwnerId): Promise<TaxSettings> {
    const [r] = await this.database.db.select().from(financeSettings).where(eq(financeSettings.ownerId, owner)).limit(1);
    return r ? { rate: r.taxRate, base: r.taxBase } : { ...DEFAULT_TAX };
  }

  async save(owner: OwnerId, s: TaxSettings): Promise<void> {
    await this.database.db
      .insert(financeSettings)
      .values({ ownerId: owner, taxRate: s.rate, taxBase: s.base })
      .onConflictDoUpdate({ target: financeSettings.ownerId, set: { taxRate: s.rate, taxBase: s.base, updatedAt: new Date() } });
  }
}

@Injectable()
export class DrizzleHouseholdRepository implements HouseholdRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}
  private get db() {
    return this.database.db;
  }

  async list(owner: OwnerId, from?: string, to?: string): Promise<HouseholdExpenseData[]> {
    const where: SQL[] = [eq(householdExpenses.ownerId, owner)];
    if (from) where.push(gte(householdExpenses.date, from));
    if (to) where.push(lte(householdExpenses.date, to));
    const rows = await this.db.select().from(householdExpenses).where(and(...where));
    return rows.map((r) => ({ id: r.id, ownerId: r.ownerId as OwnerId, date: r.date, amountMinor: r.amountMinor, category: r.category, note: r.note }));
  }

  async find(owner: OwnerId, id: string): Promise<HouseholdExpenseData | null> {
    const [r] = await this.db
      .select()
      .from(householdExpenses)
      .where(and(eq(householdExpenses.ownerId, owner), eq(householdExpenses.id, id)))
      .limit(1);
    return r ? { id: r.id, ownerId: r.ownerId as OwnerId, date: r.date, amountMinor: r.amountMinor, category: r.category, note: r.note } : null;
  }

  async save(e: HouseholdExpenseData): Promise<void> {
    await this.db
      .insert(householdExpenses)
      .values(e)
      .onConflictDoUpdate({
        target: householdExpenses.id,
        set: { date: e.date, amountMinor: e.amountMinor, category: e.category, note: e.note, updatedAt: new Date() },
      });
  }

  async delete(owner: OwnerId, id: string): Promise<void> {
    await this.db.delete(householdExpenses).where(and(eq(householdExpenses.ownerId, owner), eq(householdExpenses.id, id)));
  }

  async getBudget(owner: OwnerId): Promise<number | null> {
    const [r] = await this.db.select().from(householdSettings).where(eq(householdSettings.ownerId, owner)).limit(1);
    return r?.monthlyBudgetMinor ?? null;
  }

  async setBudget(owner: OwnerId, budgetMinor: number | null): Promise<void> {
    await this.db
      .insert(householdSettings)
      .values({ ownerId: owner, monthlyBudgetMinor: budgetMinor })
      .onConflictDoUpdate({ target: householdSettings.ownerId, set: { monthlyBudgetMinor: budgetMinor, updatedAt: new Date() } });
  }
}

/** Read-side summary over supervision records (unencrypted columns only). */
@Injectable()
export class SupervisionSummaryQuery implements SupervisionSummary {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async forYear(owner: OwnerId, year: number) {
    const rows = await this.database.db
      .select({
        type: supervisionRecords.type,
        hours: sql<number>`coalesce(sum(${supervisionRecords.hours}), 0)`.mapWith(Number),
        cost: sql<number>`coalesce(sum(${supervisionRecords.costMinor}), 0)`.mapWith(Number),
      })
      .from(supervisionRecords)
      .where(
        and(
          eq(supervisionRecords.ownerId, owner),
          gte(supervisionRecords.date, `${year}-01-01`),
          lte(supervisionRecords.date, `${year}-12-31`),
        ),
      )
      .groupBy(supervisionRecords.type);
    return {
      hoursByType: Object.fromEntries(rows.map((r) => [r.type, Math.round(r.hours * 100) / 100])),
      costMinor: rows.reduce((a, r) => a + r.cost, 0),
    };
  }
}
