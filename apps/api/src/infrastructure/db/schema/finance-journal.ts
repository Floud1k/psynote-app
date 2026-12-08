import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  char,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { bytea, pk, timestamps } from './_types.js';
import { users } from './identity.js';
import { clients } from './practice.js';

const owner = () =>
  uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });
const legacyRef = () => varchar('legacy_ref', { length: 120 });

export const taxBaseEnum = pgEnum('tax_base', ['income', 'profit']);
export const householdCategoryEnum = pgEnum('household_category', [
  'food',
  'cafe',
  'clothes',
  'transport',
  'home',
  'health',
  'fun',
  'beauty',
  'gifts',
  'other',
]);
export const diaryTagEnum = pgEnum('diary_tag', [
  'after_session',
  'reflection',
  'feelings',
  'idea',
  'for_supervision',
  'learning',
]);
export const supervisionTypeEnum = pgEnum('supervision_type', ['sup', 'ther', 'int', 'edu']);

/* ───────────── Finance ───────────── */

export const expenses = pgTable(
  'expenses',
  {
    id: pk(),
    ownerId: owner(),
    period: char('period', { length: 7 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    amountMinor: integer('amount_minor').notNull(),
    sort: integer('sort').notNull().default(0),
    ...timestamps,
  },
  (t) => [
    index('expenses_owner_period_idx').on(t.ownerId, t.period),
    check('expenses_period_ck', sql`${t.period} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
  ],
);

export const financeSettings = pgTable('finance_settings', {
  ownerId: uuid('owner_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  taxRate: numeric('tax_rate', { precision: 5, scale: 2, mode: 'number' }).notNull().default(5),
  taxBase: taxBaseEnum('tax_base').notNull().default('income'),
  ...timestamps,
});

export const householdExpenses = pgTable(
  'household_expenses',
  {
    id: pk(),
    ownerId: owner(),
    date: date('date').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    category: householdCategoryEnum('category').notNull(),
    note: varchar('note', { length: 500 }).notNull().default(''),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [index('household_expenses_owner_idx').on(t.ownerId, t.date)],
);

export const householdSettings = pgTable('household_settings', {
  ownerId: uuid('owner_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  monthlyBudgetMinor: integer('monthly_budget_minor'),
  ...timestamps,
});

/* ───────────── Journal ───────────── */

export const diaryEntries = pgTable(
  'diary_entries',
  {
    id: pk(),
    ownerId: owner(),
    date: date('date').notNull(),
    writtenAt: timestamp('written_at', { withTimezone: true }).notNull().defaultNow(),
    textEnc: bytea('text_enc').notNull(),
    tag: diaryTagEnum('tag'),
    mood: smallint('mood'),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [
    index('diary_owner_date_idx').on(t.ownerId, t.date),
    check('diary_mood_ck', sql`${t.mood} is null or (${t.mood} between 0 and 5)`),
  ],
);

export const dayNotes = pgTable(
  'day_notes',
  {
    id: pk(),
    ownerId: owner(),
    date: date('date').notNull(),
    textEnc: bytea('text_enc').notNull(),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [index('day_notes_owner_date_idx').on(t.ownerId, t.date)],
);

export const supervisionRecords = pgTable(
  'supervision_records',
  {
    id: pk(),
    ownerId: owner(),
    type: supervisionTypeEnum('type').notNull(),
    date: date('date').notNull(),
    hours: numeric('hours', { precision: 5, scale: 2, mode: 'number' }).notNull().default(0),
    costMinor: integer('cost_minor').notNull().default(0),
    textEnc: bytea('text_enc'),
    expenseId: uuid('expense_id'),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [index('supervision_owner_date_idx').on(t.ownerId, t.date)],
);

export const supervisionTopics = pgTable(
  'supervision_topics',
  {
    id: pk(),
    ownerId: owner(),
    clientId: uuid('client_id').references(() => clients.id, { onDelete: 'set null' }),
    date: date('date').notNull(),
    textEnc: bytea('text_enc').notNull(),
    resolved: boolean('resolved').notNull().default(false),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [index('supervision_topics_owner_idx').on(t.ownerId, t.resolved)],
);

export const crisisPlans = pgTable('crisis_plans', {
  ownerId: uuid('owner_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  textEnc: bytea('text_enc').notNull(),
  ...timestamps,
});
