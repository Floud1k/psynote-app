import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import type { TaxSettings } from './tax.js';

export const EXPENSE_REPOSITORY = Symbol('ExpenseRepository');
export const FINANCE_SETTINGS = Symbol('FinanceSettingsRepository');
export const HOUSEHOLD_REPOSITORY = Symbol('HouseholdRepository');
export const PRACTICE_LEDGER = Symbol('PracticeLedger');
export const SUPERVISION_SUMMARY = Symbol('SupervisionSummary');

export interface ExpenseData {
  id: string;
  ownerId: OwnerId;
  period: string;
  name: string;
  amountMinor: number;
  sort: number;
}

export interface ExpenseRepository {
  list(owner: OwnerId, period?: string): Promise<ExpenseData[]>;
  periodsWithData(owner: OwnerId): Promise<string[]>;
  find(owner: OwnerId, id: string): Promise<ExpenseData | null>;
  save(e: ExpenseData): Promise<void>;
  delete(owner: OwnerId, id: string): Promise<void>;
  totalsByPeriod(owner: OwnerId, periods: string[]): Promise<Map<string, number>>;
}

export interface FinanceSettingsRepository {
  get(owner: OwnerId): Promise<TaxSettings>;
  save(owner: OwnerId, s: TaxSettings): Promise<void>;
}

export interface HouseholdExpenseData {
  id: string;
  ownerId: OwnerId;
  date: string;
  amountMinor: number;
  category: 'food' | 'cafe' | 'clothes' | 'transport' | 'home' | 'health' | 'fun' | 'beauty' | 'gifts' | 'other';
  note: string;
}

export interface HouseholdRepository {
  list(owner: OwnerId, from?: string, to?: string): Promise<HouseholdExpenseData[]>;
  find(owner: OwnerId, id: string): Promise<HouseholdExpenseData | null>;
  save(e: HouseholdExpenseData): Promise<void>;
  delete(owner: OwnerId, id: string): Promise<void>;
  getBudget(owner: OwnerId): Promise<number | null>;
  setBudget(owner: OwnerId, budgetMinor: number | null): Promise<void>;
}

/** Finished-session facts from the practice context, already classified by local "now". */
export interface LedgerSession {
  clientId: string;
  date: string;
  minutes: number;
  priceMinor: number;
  paid: boolean;
  charged: boolean;
  status: 'scheduled' | 'no_show';
  done: boolean;
  load: number | null;
  techniques: { slug: string; title: string; rating: number | null }[];
}

export interface PracticeLedger {
  today(owner: OwnerId): Promise<{ date: string; month: string }>;
  sessions(owner: OwnerId, from: string, to: string): Promise<LedgerSession[]>;
  packageSales(owner: OwnerId, from: string, to: string): Promise<{ date: string; priceMinor: number }[]>;
}

export interface SupervisionSummary {
  forYear(owner: OwnerId, year: number): Promise<{ hoursByType: Record<string, number>; costMinor: number }>;
}
