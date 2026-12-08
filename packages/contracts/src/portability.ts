import { z } from 'zod';

/** Decrypted legacy backup payload ({ data: psy-data, ter: podrukoy.v1 string, theme, savedAt }). */
export const LegacyImportRequest = z.object({
  data: z.record(z.string(), z.unknown()),
  ter: z.union([z.string(), z.record(z.string(), z.unknown())]).nullable().optional(),
  theme: z.string().nullable().optional(),
  savedAt: z.string().nullable().optional(),
});
export type LegacyImportRequest = z.infer<typeof LegacyImportRequest>;

export const ImportCounts = z.object({
  clients: z.int(),
  sessions: z.int(),
  series: z.int(),
  services: z.int(),
  notes: z.int(),
  goals: z.int(),
  scales: z.int(),
  packages: z.int(),
  expenses: z.int(),
  supervision: z.int(),
  supervisionTopics: z.int(),
  diary: z.int(),
  dayNotes: z.int(),
  householdExpenses: z.int(),
  vacations: z.int(),
  favorites: z.int(),
  techniqueNotes: z.int(),
  customTechniques: z.int(),
  overrides: z.int(),
});
export type ImportCounts = z.infer<typeof ImportCounts>;

export const ImportPreview = z.object({
  counts: ImportCounts,
  warnings: z.array(z.string()),
  existing: z.object({ clients: z.int(), sessions: z.int() }),
});
export type ImportPreview = z.infer<typeof ImportPreview>;

export const ImportResult = z.object({ counts: ImportCounts, warnings: z.array(z.string()) });
export type ImportResult = z.infer<typeof ImportResult>;

export const EXPORT_FORMAT = 'psynote-export' as const;
export const EXPORT_VERSION = 2 as const;
