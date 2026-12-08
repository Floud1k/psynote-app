import { z } from 'zod';
import { Id, LocalDate, MonthKey, MoneyMinor, RequiredText, Text } from './common.js';
import { HouseholdCategory, TaxBase } from './enums.js';

export const Expense = z.object({ id: Id, period: MonthKey, name: z.string(), amountMinor: MoneyMinor });
export type Expense = z.infer<typeof Expense>;
export const ExpenseRequest = z.object({ period: MonthKey, name: RequiredText(200), amountMinor: MoneyMinor });
export type ExpenseRequest = z.infer<typeof ExpenseRequest>;
export const UpdateExpenseRequest = ExpenseRequest.omit({ period: true }).partial();
export const CopyExpensesRequest = z.object({ from: MonthKey, to: MonthKey });

export const TaxSettings = z.object({
  /** Percent, e.g. 5 or 5.5. */
  rate: z.number().min(0).max(100),
  base: TaxBase,
});
export type TaxSettings = z.infer<typeof TaxSettings>;

export const MonthOverview = z.object({
  month: MonthKey,
  sessions: z.int(),
  minutes: z.int(),
  incomeMinor: z.int(),
  waitingMinor: z.int(),
  expensesMinor: z.int(),
  taxMinor: z.int(),
  netMinor: z.int(),
  hours: z.number(),
  perHourMinor: z.int(),
  previous: z.object({ incomeMinor: z.int(), sessions: z.int() }),
  expenses: z.array(Expense),
  copyFrom: z.array(MonthKey),
});
export type MonthOverview = z.infer<typeof MonthOverview>;

export const ReportPeriod = z.enum(['q0', 'q1', 'y0', 'y1']);
export type ReportPeriod = z.infer<typeof ReportPeriod>;

export const TaxReport = z.object({
  period: ReportPeriod,
  name: z.string(),
  rate: z.number(),
  base: TaxBase,
  rows: z.array(
    z.object({
      month: MonthKey,
      name: z.string(),
      sessions: z.int(),
      incomeMinor: z.int(),
      expensesMinor: z.int(),
      taxMinor: z.int(),
    }),
  ),
  total: z.object({ sessions: z.int(), incomeMinor: z.int(), expensesMinor: z.int(), taxMinor: z.int() }),
});
export type TaxReport = z.infer<typeof TaxReport>;

export const TimeStats = z.object({
  week: z.array(z.object({ date: LocalDate, sessions: z.int(), minutes: z.int() })),
  month: z.array(z.object({ label: z.string(), sessions: z.int(), minutes: z.int() })),
  totals: z.object({
    weekSessions: z.int(),
    weekMinutes: z.int(),
    monthSessions: z.int(),
    monthMinutes: z.int(),
    avgLoad: z.number().nullable(),
    noShowRate: z.number(),
  }),
  supervision: z.object({ year: z.int(), hoursByType: z.record(z.string(), z.number()), costMinor: z.int() }),
});
export type TimeStats = z.infer<typeof TimeStats>;

export const TechniqueEffectiveness = z.array(
  z.object({
    slug: z.string(),
    title: z.string(),
    used: z.int(),
    rated: z.int(),
    worked: z.int(),
    partly: z.int(),
    failed: z.int(),
    clients: z.int(),
  }),
);
export type TechniqueEffectiveness = z.infer<typeof TechniqueEffectiveness>;

export const HouseholdExpense = z.object({
  id: Id,
  date: LocalDate,
  amountMinor: MoneyMinor,
  category: HouseholdCategory,
  note: z.string(),
});
export type HouseholdExpense = z.infer<typeof HouseholdExpense>;
export const HouseholdExpenseRequest = z.object({
  date: LocalDate,
  amountMinor: MoneyMinor.min(1),
  category: HouseholdCategory,
  note: Text(500).default(''),
});
export type HouseholdExpenseRequest = z.infer<typeof HouseholdExpenseRequest>;
export const HouseholdBudget = z.object({ monthlyBudgetMinor: MoneyMinor.nullable() });
export const HouseholdStats = z.object({
  month: MonthKey,
  totalMinor: z.int(),
  budgetMinor: z.int().nullable(),
  byCategory: z.array(z.object({ category: HouseholdCategory, amountMinor: z.int() })),
  byDay: z.array(z.object({ date: LocalDate, amountMinor: z.int() })),
  months: z.array(z.object({ month: MonthKey, amountMinor: z.int() })),
});
export type HouseholdStats = z.infer<typeof HouseholdStats>;
