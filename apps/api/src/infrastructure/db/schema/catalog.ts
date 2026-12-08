import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { bytea, pk, timestamps } from './_types.js';
import { users } from './identity.js';

export const techniqueStatusEnum = pgEnum('technique_status', ['draft', 'published', 'archived']);

const owner = () =>
  uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

/* ───────────── Global catalog (admin-managed) ───────────── */

export const formats = pgTable('formats', {
  key: varchar('key', { length: 40 }).primaryKey(),
  label: varchar('label', { length: 120 }).notNull(),
  sort: integer('sort').notNull().default(0),
});

export const modalities = pgTable('modalities', {
  key: varchar('key', { length: 40 }).primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  essence: text('essence').notNull().default(''),
  theses: jsonb('theses').$type<string[]>().notNull().default([]),
  bestFor: jsonb('best_for').$type<string[]>().notNull().default([]),
  limits: jsonb('limits').$type<string[]>().notNull().default([]),
  people: text('people').notNull().default(''),
  aliases: text('aliases').array().notNull().default(sql`'{}'`),
  sort: integer('sort').notNull().default(0),
  active: boolean('active').notNull().default(true),
  ...timestamps,
});

export const concepts = pgTable('concepts', {
  id: varchar('id', { length: 60 }).primaryKey(),
  label: varchar('label', { length: 120 }).notNull(),
  stems: text('stems').array().notNull(),
  formatKey: varchar('format_key', { length: 40 }).references(() => formats.key, { onDelete: 'set null' }),
  aliasOf: varchar('alias_of', { length: 60 }),
  factor: numeric('factor', { precision: 4, scale: 2, mode: 'number' }),
  strict: boolean('strict').notNull().default(false),
  sort: integer('sort').notNull().default(0),
  ...timestamps,
});

export const techniques = pgTable(
  'techniques',
  {
    id: pk(),
    slug: varchar('slug', { length: 120 }).notNull(),
    title: varchar('title', { length: 300 }).notNull(),
    modalityKey: varchar('modality_key', { length: 40 }).references(() => modalities.key, {
      onDelete: 'set null',
    }),
    formats: text('formats').array().notNull().default(sql`'{}'`),
    durationMin: integer('duration_min').notNull(),
    goal: text('goal').notNull().default(''),
    materials: jsonb('materials').$type<string[]>().notNull().default([]),
    steps: jsonb('steps').$type<string[]>().notNull().default([]),
    reflection: jsonb('reflection').$type<string[]>().notNull().default([]),
    limits: jsonb('limits').$type<string[]>().notNull().default([]),
    keywords: text('keywords').notNull().default(''),
    status: techniqueStatusEnum('status').notNull().default('published'),
    version: integer('version').notNull().default(1),
    updatedBy: uuid('updated_by'),
    ...timestamps,
  },
  (t) => [uniqueIndex('techniques_slug_uq').on(t.slug), index('techniques_modality_idx').on(t.modalityKey)],
);

export const techniqueTags = pgTable(
  'technique_tags',
  {
    techniqueId: uuid('technique_id')
      .notNull()
      .references(() => techniques.id, { onDelete: 'cascade' }),
    conceptId: varchar('concept_id', { length: 60 })
      .notNull()
      .references(() => concepts.id, { onDelete: 'cascade' }),
    weight: smallint('weight').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.techniqueId, t.conceptId] }),
    check('technique_tags_weight_ck', sql`${t.weight} between 1 and 3`),
  ],
);

/* ───────────── Per-user library ───────────── */

export const libraryFavorites = pgTable(
  'library_favorites',
  {
    ownerId: owner(),
    techniqueSlug: varchar('technique_slug', { length: 120 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.techniqueSlug] })],
);

export const libraryRecents = pgTable(
  'library_recents',
  {
    ownerId: owner(),
    techniqueSlug: varchar('technique_slug', { length: 120 }).notNull(),
    viewedAt: timestamp('viewed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.techniqueSlug] })],
);

export const techniqueNotes = pgTable(
  'technique_notes',
  {
    id: pk(),
    ownerId: owner(),
    techniqueSlug: varchar('technique_slug', { length: 120 }).notNull(),
    textEnc: bytea('text_enc').notNull(),
    legacyRef: varchar('legacy_ref', { length: 120 }),
    ...timestamps,
  },
  (t) => [index('technique_notes_owner_idx').on(t.ownerId, t.techniqueSlug)],
);

export interface TechniqueFieldsJson {
  title: string;
  modality: string | null;
  formats: string[];
  durationMin: number;
  goal: string;
  materials: string[];
  steps: string[];
  reflection: string[];
  limits: string[];
  keywords: string;
}

export const customTechniques = pgTable(
  'custom_techniques',
  {
    id: pk(),
    ownerId: owner(),
    slug: varchar('slug', { length: 120 }).notNull(),
    fields: jsonb('fields').$type<TechniqueFieldsJson>().notNull(),
    legacyRef: varchar('legacy_ref', { length: 120 }),
    ...timestamps,
  },
  (t) => [uniqueIndex('custom_techniques_owner_slug_uq').on(t.ownerId, t.slug)],
);

export const techniqueOverrides = pgTable(
  'technique_overrides',
  {
    ownerId: owner(),
    techniqueSlug: varchar('technique_slug', { length: 120 }).notNull(),
    fields: jsonb('fields').$type<TechniqueFieldsJson>().notNull(),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.techniqueSlug] })],
);
