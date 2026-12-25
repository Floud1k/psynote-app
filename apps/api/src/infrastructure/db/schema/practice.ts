import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  time,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { bytea, pk, timestamps } from './_types.js';
import { users } from './identity.js';

export const sessionModeEnum = pgEnum('session_mode', ['online', 'offline']);
export const paymentMethodEnum = pgEnum('payment_method', ['cash', 'card']);
export const sessionStatusEnum = pgEnum('session_status', ['scheduled', 'cancelled', 'no_show']);
export const archiveReasonEnum = pgEnum('archive_reason', [
  'goal_reached',
  'client_decided',
  'lost_contact',
  'referred',
  'other',
]);
export const scaleTypeEnum = pgEnum('scale_type', ['wb', 'gad7', 'phq9']);

const owner = () =>
  uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });
const legacyRef = () => varchar('legacy_ref', { length: 120 });

export interface PriorHistoryJson {
  count: number;
  receivedMinor: number;
  debtMinor: number;
  last: string[];
}

export const clients = pgTable(
  'clients',
  {
    id: pk(),
    ownerId: owner(),
    nameEnc: bytea('name_enc').notNull(),
    contactEnc: bytea('contact_enc'),
    mode: sessionModeEnum('mode').notNull().default('online'),
    /** Client's IANA time zone when it differs from the psychologist's (null = same). */
    timezone: varchar('timezone', { length: 64 }),
    requestEnc: bytea('request_enc'),
    priorHistory: jsonb('prior_history').$type<PriorHistoryJson>(),
    /** Encrypted JSON: identity data for the records Polish law requires (see ClientIdentity). */
    identityEnc: bytea('identity_enc'),
    archivedOn: date('archived_on'),
    archiveReason: archiveReasonEnum('archive_reason'),
    archiveSummaryEnc: bytea('archive_summary_enc'),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [
    index('clients_owner_idx').on(t.ownerId, t.archivedOn),
    uniqueIndex('clients_legacy_uq').on(t.ownerId, t.legacyRef),
  ],
);

export const clientGoals = pgTable(
  'client_goals',
  {
    id: pk(),
    ownerId: owner(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    textEnc: bytea('text_enc').notNull(),
    sort: integer('sort').notNull().default(0),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [index('client_goals_client_idx').on(t.clientId)],
);

export const clientPackages = pgTable(
  'client_packages',
  {
    id: pk(),
    ownerId: owner(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    sessionsCount: integer('sessions_count').notNull(),
    priceMinor: integer('price_minor').notNull(),
    purchasedOn: date('purchased_on').notNull(),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [
    index('client_packages_client_idx').on(t.clientId, t.purchasedOn),
    index('client_packages_owner_idx').on(t.ownerId, t.purchasedOn),
    check('client_packages_count_ck', sql`${t.sessionsCount} > 0`),
  ],
);

export const clientNotes = pgTable(
  'client_notes',
  {
    id: pk(),
    ownerId: owner(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    date: date('date').notNull(),
    textEnc: bytea('text_enc').notNull(),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [index('client_notes_client_idx').on(t.clientId, t.date)],
);

export const scaleResults = pgTable(
  'scale_results',
  {
    id: pk(),
    ownerId: owner(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    type: scaleTypeEnum('type').notNull(),
    date: date('date').notNull(),
    /** Encrypted JSON {score, item9, answers}. */
    payloadEnc: bytea('payload_enc').notNull(),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [index('scale_results_client_idx').on(t.clientId, t.type, t.date)],
);

export const services = pgTable(
  'services',
  {
    id: pk(),
    ownerId: owner(),
    name: varchar('name', { length: 120 }).notNull(),
    priceMinor: integer('price_minor'),
    archived: boolean('archived').notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex('services_owner_name_uq').on(t.ownerId, sql`lower(${t.name})`)],
);

export const recurringSeries = pgTable(
  'recurring_series',
  {
    id: pk(),
    ownerId: owner(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    anchorDate: date('anchor_date').notNull(),
    startTime: time('start_time', { precision: 0 }).notNull(),
    durationMin: integer('duration_min'),
    priceMinor: integer('price_minor').notNull(),
    paymentMethod: paymentMethodEnum('payment_method').notNull().default('cash'),
    serviceId: uuid('service_id').references(() => services.id, { onDelete: 'set null' }),
    serviceName: varchar('service_name', { length: 120 }),
    mode: sessionModeEnum('mode'),
    materializedUntil: date('materialized_until').notNull(),
    active: boolean('active').notNull().default(true),
    endedOn: date('ended_on'),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [index('recurring_series_owner_idx').on(t.ownerId, t.active)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: pk(),
    ownerId: owner(),
    clientId: uuid('client_id')
      .notNull()
      .references(() => clients.id, { onDelete: 'cascade' }),
    seriesId: uuid('series_id').references(() => recurringSeries.id, { onDelete: 'set null' }),
    originalDate: date('original_date').notNull(),
    date: date('date').notNull(),
    startTime: time('start_time', { precision: 0 }).notNull(),
    /** Null = the owner's default duration. */
    durationMin: integer('duration_min'),
    priceMinor: integer('price_minor').notNull(),
    paymentMethod: paymentMethodEnum('payment_method').notNull().default('cash'),
    paid: boolean('paid').notNull().default(false),
    serviceId: uuid('service_id').references(() => services.id, { onDelete: 'set null' }),
    serviceName: varchar('service_name', { length: 120 }),
    mode: sessionModeEnum('mode'),
    status: sessionStatusEnum('status').notNull().default('scheduled'),
    packageId: uuid('package_id').references(() => clientPackages.id, { onDelete: 'set null' }),
    noPackage: boolean('no_package').notNull().default(false),
    noteEnc: bytea('note_enc'),
    load: smallint('load'),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [
    index('sessions_owner_date_idx').on(t.ownerId, t.date, t.startTime),
    index('sessions_client_date_idx').on(t.clientId, t.date),
    uniqueIndex('sessions_series_date_uq')
      .on(t.seriesId, t.originalDate)
      .where(sql`${t.seriesId} is not null`),
    index('sessions_unpaid_idx')
      .on(t.ownerId, t.clientId)
      .where(sql`${t.paid} = false and ${t.packageId} is null and ${t.status} = 'scheduled'`),
    uniqueIndex('sessions_legacy_uq').on(t.ownerId, t.legacyRef),
    check('sessions_load_ck', sql`${t.load} is null or (${t.load} between 1 and 5)`),
  ],
);

export const sessionTechniques = pgTable(
  'session_techniques',
  {
    id: pk(),
    ownerId: owner(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    techniqueSlug: varchar('technique_slug', { length: 120 }).notNull(),
    titleSnapshot: varchar('title_snapshot', { length: 300 }).notNull(),
    rating: smallint('rating'),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [
    index('session_techniques_session_idx').on(t.sessionId),
    index('session_techniques_owner_slug_idx').on(t.ownerId, t.techniqueSlug),
    check('session_techniques_rating_ck', sql`${t.rating} is null or (${t.rating} between 0 and 2)`),
  ],
);

export const sessionGoalMarks = pgTable(
  'session_goal_marks',
  {
    sessionId: uuid('session_id')
      .notNull()
      .references(() => sessions.id, { onDelete: 'cascade' }),
    goalId: uuid('goal_id')
      .notNull()
      .references(() => clientGoals.id, { onDelete: 'cascade' }),
    ownerId: owner(),
    mark: smallint('mark').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.sessionId, t.goalId] }),
    check('session_goal_marks_ck', sql`${t.mark} between -1 and 1`),
  ],
);

export const workSettings = pgTable('work_settings', {
  ownerId: uuid('owner_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  workDays: smallint('work_days').array().notNull().default(sql`'{0,1,2,3,4,5,6}'`),
  defaultDurationMin: integer('default_duration_min').notNull().default(50),
  slots: text('slots').array().notNull().default(sql`'{10:00,11:30,14:00,15:30,17:00,18:30}'`),
  ...timestamps,
});

export const vacations = pgTable(
  'vacations',
  {
    id: pk(),
    ownerId: owner(),
    fromDate: date('from_date').notNull(),
    toDate: date('to_date').notNull(),
    legacyRef: legacyRef(),
    ...timestamps,
  },
  (t) => [
    index('vacations_owner_idx').on(t.ownerId, t.fromDate),
    check('vacations_range_ck', sql`${t.fromDate} <= ${t.toDate}`),
  ],
);
