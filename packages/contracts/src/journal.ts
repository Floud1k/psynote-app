import { z } from 'zod';
import { Id, LocalDate, MoneyMinor, RequiredText, Text } from './common.js';
import { DiaryTag, SupervisionType } from './enums.js';

export const DiaryEntry = z.object({
  id: Id,
  date: LocalDate,
  writtenAt: z.string(),
  text: z.string(),
  tag: DiaryTag.nullable(),
  mood: z.int().min(0).max(5).nullable(),
});
export type DiaryEntry = z.infer<typeof DiaryEntry>;
export const DiaryEntryRequest = z.object({
  date: LocalDate,
  text: RequiredText(50_000),
  tag: DiaryTag.nullable().default(null),
  mood: z.int().min(0).max(5).nullable().default(null),
});
export type DiaryEntryRequest = z.infer<typeof DiaryEntryRequest>;

export const DayNote = z.object({ id: Id, date: LocalDate, text: z.string() });
export type DayNote = z.infer<typeof DayNote>;
export const DayNoteRequest = z.object({ date: LocalDate, text: RequiredText(5000) });
export type DayNoteRequest = z.infer<typeof DayNoteRequest>;

export const SupervisionRecord = z.object({
  id: Id,
  type: SupervisionType,
  date: LocalDate,
  hours: z.number(),
  costMinor: MoneyMinor,
  text: z.string(),
});
export type SupervisionRecord = z.infer<typeof SupervisionRecord>;
export const SupervisionRecordRequest = z.object({
  type: SupervisionType,
  date: LocalDate,
  hours: z.number().min(0).max(100),
  costMinor: MoneyMinor.default(0),
  text: Text(20_000).default(''),
  /** Also add the cost to business expenses of that month. */
  addExpense: z.boolean().default(false),
});
export type SupervisionRecordRequest = z.infer<typeof SupervisionRecordRequest>;

export const SupervisionTopic = z.object({
  id: Id,
  clientId: Id.nullable(),
  clientName: z.string().nullable(),
  date: LocalDate,
  text: z.string(),
  resolved: z.boolean(),
});
export type SupervisionTopic = z.infer<typeof SupervisionTopic>;
export const SupervisionTopicRequest = z.object({
  clientId: Id.nullable().default(null),
  date: LocalDate,
  text: RequiredText(5000),
});
export type SupervisionTopicRequest = z.infer<typeof SupervisionTopicRequest>;

export const CrisisPlan = z.object({ text: Text(20_000) });
export type CrisisPlan = z.infer<typeof CrisisPlan>;

/** PATCH schema without defaults (zod's .partial() would keep them and overwrite fields). */
export const SupervisionTopicPatch = z
  .object({ clientId: Id.nullable(), date: LocalDate, text: RequiredText(5000), resolved: z.boolean() })
  .partial();
export type SupervisionTopicPatch = z.infer<typeof SupervisionTopicPatch>;
