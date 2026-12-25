import { sql } from 'drizzle-orm';
import {
  bigserial,
  boolean,
  index,
  inet,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { pk, timestamps } from './_types.js';

export const roleEnum = pgEnum('role', ['user', 'admin']);
export const userStatusEnum = pgEnum('user_status', ['active', 'blocked']);
export const themeEnum = pgEnum('theme', ['light', 'dark', 'system', 'graphite']);
export const subscriptionKindEnum = pgEnum('subscription_kind', ['trial', 'paid']);

export const users = pgTable(
  'users',
  {
    id: pk(),
    email: varchar('email', { length: 254 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    role: roleEnum('role').notNull().default('user'),
    status: userStatusEnum('status').notNull().default('active'),
    tokenVersion: integer('token_version').notNull().default(0),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex('users_email_uq').on(sql`lower(${t.email})`)],
);

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: pk(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    replacedBy: uuid('replaced_by'),
    impersonatorId: uuid('impersonator_id'),
    ip: varchar('ip', { length: 64 }),
    userAgent: varchar('user_agent', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('refresh_tokens_hash_uq').on(t.tokenHash),
    index('refresh_tokens_user_idx').on(t.userId),
    index('refresh_tokens_family_idx').on(t.familyId),
  ],
);

export const userSettings = pgTable('user_settings', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  theme: themeEnum('theme').notNull().default('system'),
  /** Interface language (ru | en | pl | uk | kk); null until the first device reports its own. */
  language: varchar('language', { length: 8 }),
  timezone: varchar('timezone', { length: 64 }).notNull().default('Europe/Minsk'),
  currency: varchar('currency', { length: 3 }).notNull().default('BYN'),
  homeMode: boolean('home_mode').notNull().default(false),
  defaultPriceMinor: integer('default_price_minor').notNull().default(8000),
  onboardedAt: timestamp('onboarded_at', { withTimezone: true }),
  /** The psychologist's details for client documentation (name, register number, practice). */
  docProfile: jsonb('doc_profile').$type<{
    fullName: string;
    registerNumber: string;
    practiceName: string;
    practiceAddress: string;
  }>(),
  ...timestamps,
});

export const plans = pgTable('plans', {
  key: varchar('key', { length: 40 }).primaryKey(),
  title: varchar('title', { length: 120 }).notNull(),
  months: integer('months').notNull(),
  priceMinor: integer('price_minor').notNull(),
  currency: varchar('currency', { length: 3 }).notNull().default('EUR'),
  active: boolean('active').notNull().default(true),
  sort: integer('sort').notNull().default(0),
  /** The plan's Product and current Price in Stripe (filled by the catalog sync). */
  stripeProductId: varchar('stripe_product_id', { length: 255 }),
  stripePriceId: varchar('stripe_price_id', { length: 255 }),
});

export const subscriptions = pgTable(
  'subscriptions',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: subscriptionKindEnum('kind').notNull(),
    planKey: varchar('plan_key', { length: 40 }).references(() => plans.key, { onDelete: 'set null' }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    note: text('note').notNull().default(''),
    updatedBy: uuid('updated_by'),
    ...timestamps,
  },
  (t) => [index('subscriptions_expires_idx').on(t.expiresAt)],
);

/** The user's link to the payment provider (Stripe) and the last known state of its subscription. */
export const billingAccounts = pgTable(
  'billing_accounts',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    customerId: varchar('customer_id', { length: 255 }),
    subscriptionId: varchar('subscription_id', { length: 255 }),
    status: varchar('status', { length: 40 }),
    planKey: varchar('plan_key', { length: 40 }),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
    periodEnd: timestamp('period_end', { withTimezone: true }),
    /** A paid subscription was started once: the introductory trial is not offered again. */
    trialUsed: boolean('trial_used').notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex('billing_accounts_customer_uq').on(t.customerId), uniqueIndex('billing_accounts_subscription_uq').on(t.subscriptionId)],
);

export const subscriptionHistory = pgTable(
  'subscription_history',
  {
    id: pk(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: subscriptionKindEnum('kind').notNull(),
    planKey: varchar('plan_key', { length: 40 }),
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    note: text('note').notNull().default(''),
    changedBy: uuid('changed_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('subscription_history_user_idx').on(t.userId, t.createdAt)],
);

export const ownerState = pgTable('owner_state', {
  ownerId: uuid('owner_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  reconciledAt: timestamp('reconciled_at', { withTimezone: true }),
  lastActivityAt: timestamp('last_activity_at', { withTimezone: true }),
});

export const auditLog = pgTable(
  'audit_log',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
    actorId: uuid('actor_id'),
    impersonatorId: uuid('impersonator_id'),
    action: varchar('action', { length: 100 }).notNull(),
    targetType: varchar('target_type', { length: 60 }),
    targetId: varchar('target_id', { length: 120 }),
    ownerId: uuid('owner_id'),
    meta: jsonb('meta').$type<Record<string, unknown>>().notNull().default({}),
    ip: inet('ip'),
    userAgent: varchar('user_agent', { length: 500 }),
  },
  (t) => [
    index('audit_at_idx').on(t.at.desc()),
    index('audit_actor_idx').on(t.actorId, t.at),
    index('audit_target_idx').on(t.targetType, t.targetId),
  ],
);

export const systemMeta = pgTable('system_meta', {
  key: varchar('key', { length: 60 }).primaryKey(),
  value: jsonb('value').notNull(),
});

/** Accounts at Google / Apple a user signs in with: (provider, subject) → user. */
export const userIdentities = pgTable(
  'user_identities',
  {
    id: pk(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: varchar('provider', { length: 16 }).notNull(),
    /** The provider's stable user id (the token's `sub`). */
    subject: varchar('subject', { length: 255 }).notNull(),
    email: varchar('email', { length: 254 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('user_identities_provider_subject_uq').on(t.provider, t.subject), index('user_identities_user_idx').on(t.userId)],
);

export const consents = pgTable(
  'consents',
  {
    id: pk(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** 'legal' = privacy policy + terms of service. */
    document: varchar('document', { length: 40 }).notNull(),
    version: varchar('version', { length: 40 }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }).notNull().defaultNow(),
    ip: varchar('ip', { length: 64 }),
    userAgent: varchar('user_agent', { length: 500 }),
  },
  (t) => [uniqueIndex('consents_user_doc_version_uq').on(t.userId, t.document, t.version)],
);

/** Referral program: each user's invite code (made on first request). */
export const referralCodes = pgTable(
  'referral_codes',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    code: varchar('code', { length: 16 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('referral_codes_code_uq').on(t.code)],
);

/** Who invited whom; `rewardedAt` is set once both got their free month (after the invitee's first payment). */
export const referrals = pgTable(
  'referrals',
  {
    refereeId: uuid('referee_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    referrerId: uuid('referrer_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    rewardedAt: timestamp('rewarded_at', { withTimezone: true }),
  },
  (t) => [index('referrals_referrer_idx').on(t.referrerId)],
);
