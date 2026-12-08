import { z } from 'zod';
import { Id, RequiredText, Text } from './common.js';
import { TechniqueStatus } from './enums.js';

const Slug = z
  .string()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Только латиница, цифры и дефисы');

const Lines = (max = 60) => z.array(z.string().trim().min(1).max(2000)).max(max);

export const TechniqueFields = z.object({
  title: RequiredText(300),
  modality: z.string().max(40).nullable(),
  formats: z.array(z.string().max(40)).max(10),
  durationMin: z.int().min(1).max(600),
  goal: Text(5000).default(''),
  materials: Lines().default([]),
  steps: Lines().default([]),
  reflection: Lines().default([]),
  limits: Lines().default([]),
  keywords: Text(1000).default(''),
});
export type TechniqueFields = z.infer<typeof TechniqueFields>;

export const TechniqueSource = z.enum(['base', 'custom']);
export type TechniqueSource = z.infer<typeof TechniqueSource>;

export const TechniqueView = TechniqueFields.extend({
  slug: z.string(),
  source: TechniqueSource,
  /** A base technique edited by this user. */
  overridden: z.boolean(),
  favorite: z.boolean(),
  tags: z.record(z.string(), z.int()),
});
export type TechniqueView = z.infer<typeof TechniqueView>;

export const TechniqueListItem = z.object({
  slug: z.string(),
  title: z.string(),
  modality: z.string().nullable(),
  formats: z.array(z.string()),
  durationMin: z.int(),
  source: TechniqueSource,
  overridden: z.boolean(),
  favorite: z.boolean(),
  reasons: z.array(z.string()).optional(),
  score: z.number().optional(),
});
export type TechniqueListItem = z.infer<typeof TechniqueListItem>;

export const TechniqueListQuery = z.object({
  q: z.string().max(500).optional(),
  modality: z.string().optional(),
  format: z.string().optional(),
  time: z.string().optional(),
  source: z.enum(['all', 'base', 'mine', 'favorites']).default('all'),
});
export type TechniqueListQuery = z.infer<typeof TechniqueListQuery>;

export const ModalityView = z.object({
  key: z.string(),
  name: z.string(),
  essence: z.string(),
  theses: z.array(z.string()),
  bestFor: z.array(z.string()),
  limits: z.array(z.string()),
  people: z.string(),
  techniqueCount: z.int(),
});
export type ModalityView = z.infer<typeof ModalityView>;

export const CatalogMeta = z.object({
  modalities: z.array(z.object({ key: z.string(), name: z.string(), count: z.int() })),
  formats: z.array(z.object({ key: z.string(), label: z.string() })),
  timeBuckets: z.array(z.object({ id: z.string(), label: z.string() })),
  concepts: z.array(z.object({ id: z.string(), label: z.string() })),
  version: z.int(),
});
export type CatalogMeta = z.infer<typeof CatalogMeta>;

/* ───────────── Library (per user) ───────────── */

export const TechniqueNote = z.object({ id: Id, slug: z.string(), date: z.string(), text: z.string() });
export type TechniqueNote = z.infer<typeof TechniqueNote>;
export const TechniqueNoteRequest = z.object({ text: RequiredText(20_000) });

export const SimilarTechnique = z.object({ slug: z.string(), title: z.string(), score: z.number() });
export type SimilarTechnique = z.infer<typeof SimilarTechnique>;

export const LibraryView = z.object({
  favorites: z.array(z.string()),
  recents: z.array(z.string()),
  customCount: z.int(),
  overrideCount: z.int(),
  noteCount: z.int(),
});
export type LibraryView = z.infer<typeof LibraryView>;

/* ───────────── Admin catalog ───────────── */

export const AdminTechniqueRequest = TechniqueFields.extend({
  slug: Slug,
  status: TechniqueStatus.default('published'),
  tags: z.record(z.string(), z.int().min(1).max(3)).default({}),
});
export type AdminTechniqueRequest = z.infer<typeof AdminTechniqueRequest>;
/** PATCH schema built without defaults (zod's .partial() would keep them and wipe fields). */
export const AdminTechniqueUpdate = z
  .object({
    title: RequiredText(300),
    modality: z.string().max(40).nullable(),
    formats: z.array(z.string().max(40)).max(10),
    durationMin: z.int().min(1).max(600),
    goal: Text(5000),
    materials: Lines(),
    steps: Lines(),
    reflection: Lines(),
    limits: Lines(),
    keywords: Text(1000),
    status: TechniqueStatus,
    tags: z.record(z.string(), z.int().min(1).max(3)),
  })
  .partial();
export type AdminTechniqueUpdate = z.infer<typeof AdminTechniqueUpdate>;

export const AdminTechnique = AdminTechniqueRequest.extend({
  id: Id,
  version: z.int(),
  updatedAt: z.string(),
  usage: z.object({ sessions: z.int(), favorites: z.int() }).optional(),
});
export type AdminTechnique = z.infer<typeof AdminTechnique>;

export const AdminModality = z.object({
  key: Slug,
  name: RequiredText(120),
  essence: Text(5000).default(''),
  theses: Lines().default([]),
  bestFor: Lines().default([]),
  limits: Lines().default([]),
  people: Text(2000).default(''),
  aliases: z.array(z.string().max(80)).max(50).default([]),
  sort: z.int().default(0),
  active: z.boolean().default(true),
});
export type AdminModality = z.infer<typeof AdminModality>;

export const AdminConcept = z.object({
  id: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9_]+$/),
  label: RequiredText(120),
  stems: z.array(z.string().trim().min(1).max(80)).min(1).max(300),
  formatKey: z.string().nullable().default(null),
  aliasOf: z.string().nullable().default(null),
  factor: z.number().min(0).max(5).nullable().default(null),
  strict: z.boolean().default(false),
  sort: z.int().default(0),
});
export type AdminConcept = z.infer<typeof AdminConcept>;

export const AdminFormat = z.object({ key: Slug, label: RequiredText(120), sort: z.int().default(0) });
export type AdminFormat = z.infer<typeof AdminFormat>;

export const SearchLabResponse = z.object({
  parsed: z.object({
    norm: z.string(),
    concepts: z.array(z.string()),
    formats: z.array(z.string()),
    maxMinutes: z.number().nullable(),
    noMaterials: z.boolean(),
    words: z.array(z.string()),
    childAge: z.number().nullable(),
    modalities: z.array(z.string()),
  }),
  hits: z.array(z.object({ slug: z.string(), title: z.string(), score: z.number(), reasons: z.array(z.string()) })),
});
export type SearchLabResponse = z.infer<typeof SearchLabResponse>;
