import {
  bigserial,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { pk, timestamps } from './_types.js';
import { users } from './identity.js';

/**
 * First-party product analytics: what people do in the UI. Only event keys, route patterns and
 * error codes are stored — never visible text, field values or ids from URLs.
 */
export const analyticsEvents = pgTable(
  'analytics_events',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    at: timestamp('at', { withTimezone: true }).notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    /** Device id (localStorage): links anonymous visits to the account created later. */
    anonId: uuid('anon_id').notNull(),
    sessionId: uuid('session_id').notNull(),
    name: varchar('name', { length: 64 }).notNull(),
    screen: varchar('screen', { length: 96 }).notNull().default(''),
    props: jsonb('props').$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [
    index('analytics_events_at_idx').on(t.at),
    index('analytics_events_user_idx').on(t.userId, t.at),
    index('analytics_events_name_idx').on(t.name, t.at),
    index('analytics_events_anon_idx').on(t.anonId),
  ],
);

/** One visit: from the first event to 30 minutes without any. */
export const analyticsSessions = pgTable(
  'analytics_sessions',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    anonId: uuid('anon_id').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull(),
    /** Time the tab was visible and the person interacted with it. */
    activeMs: integer('active_ms').notNull().default(0),
    events: integer('events').notNull().default(0),
    entryScreen: varchar('entry_screen', { length: 96 }),
    exitScreen: varchar('exit_screen', { length: 96 }),
    device: varchar('device', { length: 16 }).notNull(),
    displayMode: varchar('display_mode', { length: 16 }).notNull(),
    lang: varchar('lang', { length: 8 }).notNull().default(''),
    appVersion: varchar('app_version', { length: 32 }).notNull().default(''),
  },
  (t) => [
    index('analytics_sessions_started_idx').on(t.startedAt),
    index('analytics_sessions_user_idx').on(t.userId, t.startedAt),
    index('analytics_sessions_anon_idx').on(t.anonId),
  ],
);

/** Where the account came from (first touch, recorded right after registration). */
export const userAcquisition = pgTable(
  'user_acquisition',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    anonId: uuid('anon_id'),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }),
    source: varchar('utm_source', { length: 100 }),
    medium: varchar('utm_medium', { length: 100 }),
    campaign: varchar('utm_campaign', { length: 100 }),
    content: varchar('utm_content', { length: 100 }),
    term: varchar('utm_term', { length: 100 }),
    referrerHost: varchar('referrer_host', { length: 255 }),
    landingPath: varchar('landing_path', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('user_acquisition_source_idx').on(t.source, t.campaign)],
);

/** Money actually received from the payment provider (one row per paid invoice). */
export const payments = pgTable(
  'payments',
  {
    id: pk(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    providerInvoiceId: varchar('provider_invoice_id', { length: 255 }).notNull(),
    kind: varchar('kind', { length: 16 }).notNull(),
    planKey: varchar('plan_key', { length: 40 }),
    /** Net of tax, in minor units of `currency`. */
    amountMinor: integer('amount_minor').notNull(),
    taxMinor: integer('tax_minor').notNull().default(0),
    refundedMinor: integer('refunded_minor').notNull().default(0),
    currency: varchar('currency', { length: 3 }).notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('payments_invoice_uq').on(t.providerInvoiceId),
    index('payments_user_idx').on(t.userId, t.paidAt),
    index('payments_paid_idx').on(t.paidAt),
  ],
);

/** Advertising spend entered by hand, per month and channel (for CAC / ROAS). */
export const marketingSpend = pgTable(
  'marketing_spend',
  {
    id: pk(),
    month: date('month').notNull(),
    source: varchar('source', { length: 100 }).notNull(),
    campaign: varchar('campaign', { length: 100 }),
    amountMinor: integer('amount_minor').notNull(),
    currency: varchar('currency', { length: 3 }).notNull(),
    note: text('note').notNull().default(''),
    createdBy: uuid('created_by'),
    ...timestamps,
  },
  (t) => [index('marketing_spend_month_idx').on(t.month)],
);
