import { DomainError, invariant } from '../../../shared-kernel/domain/domain-error.js';

export type TechniqueStatus = 'draft' | 'published' | 'archived';

export interface TechniqueFields {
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

export interface Technique extends TechniqueFields {
  id: string;
  slug: string;
  status: TechniqueStatus;
  tags: Record<string, number>;
  version: number;
  updatedAt: Date;
}

export interface Modality {
  key: string;
  name: string;
  essence: string;
  theses: string[];
  bestFor: string[];
  limits: string[];
  people: string;
  aliases: string[];
  sort: number;
  active: boolean;
}

export interface Concept {
  id: string;
  label: string;
  stems: string[];
  formatKey: string | null;
  aliasOf: string | null;
  factor: number | null;
  strict: boolean;
  sort: number;
}

export interface Format {
  key: string;
  label: string;
  sort: number;
}

export interface Vocabulary {
  modalities: Modality[];
  concepts: Concept[];
  formats: Format[];
}

/** Catalog-wide consistency rules for a technique. */
export function validateTechnique(t: TechniqueFields & { tags?: Record<string, number> }, vocab: Vocabulary): void {
  invariant(t.title.trim().length > 0, 'Укажите название');
  invariant(Number.isInteger(t.durationMin) && t.durationMin > 0, 'Длительность должна быть больше нуля');
  if (t.modality && !vocab.modalities.some((m) => m.key === t.modality)) throw DomainError.rule(`Неизвестное направление: ${t.modality}`);
  for (const f of t.formats)
    if (!vocab.formats.some((x) => x.key === f)) throw DomainError.rule(`Неизвестный формат: ${f}`);
  for (const [k, w] of Object.entries(t.tags ?? {})) {
    if (!vocab.concepts.some((c) => c.id === k)) throw DomainError.rule(`Неизвестный концепт: ${k}`);
    invariant(Number.isInteger(w) && w >= 1 && w <= 3, 'Вес концепта от 1 до 3');
  }
}

export function validateConcept(c: Concept, vocab: Vocabulary): void {
  invariant(c.stems.length > 0, 'Нужна хотя бы одна основа слова');
  if (c.formatKey && !vocab.formats.some((f) => f.key === c.formatKey)) throw DomainError.rule('Неизвестный формат');
  if (c.aliasOf) {
    invariant(c.aliasOf !== c.id, 'Концепт не может ссылаться сам на себя');
    if (!vocab.concepts.some((x) => x.id === c.aliasOf)) throw DomainError.rule('Неизвестный концепт для псевдонима');
  }
}

/** Legacy similarTo: overlap of concept weights, score ≥ 3, top 4. */
export function similarByTags<T extends { slug: string }>(
  target: { slug: string; tags: Record<string, number> },
  others: readonly (T & { tags: Record<string, number> })[],
): { item: T; score: number }[] {
  return others
    .filter((x) => x.slug !== target.slug)
    .map((x) => ({
      item: x,
      score: Object.keys(target.tags).reduce((s, k) => s + Math.min(target.tags[k]!, x.tags[k] ?? 0), 0),
    }))
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}
