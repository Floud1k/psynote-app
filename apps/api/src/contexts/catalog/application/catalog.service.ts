import { Inject, Injectable } from '@nestjs/common';
import {
  createSearchEngine,
  inTimeBucket,
  STOP_WORDS,
  TIME_BUCKETS,
  WHO,
  type IndexEntry,
  type SearchableTechnique,
  type SearchEngine,
} from '@psynote/catalog';
import type {
  AdminConcept,
  AdminFormat,
  AdminModality,
  AdminTechniqueRequest,
  AdminTechniqueUpdate,
  CatalogMeta,
  SearchLabResponse,
} from '@psynote/contracts';
import { AUDIT, type AuditPort } from '../../../shared-kernel/application/audit.js';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { newId } from '../../../shared-kernel/domain/ids.js';
import {
  similarByTags,
  validateConcept,
  validateTechnique,
  type Concept,
  type Modality,
  type Technique,
  type TechniqueFields,
  type Vocabulary,
} from '../domain/catalog.js';
import { CATALOG_REPOSITORY, type CatalogRepository } from '../domain/ports.js';

/** Anything the engine can index, plus the slug used as the public identifier. */
export type CatalogItem = SearchableTechnique & TechniqueFields & { slug: string; tags: Record<string, number> };

interface Snapshot {
  version: number;
  vocab: Vocabulary;
  engine: SearchEngine;
  techniques: Technique[];
  baseIndex: IndexEntry<CatalogItem>[];
}

export function toItem(t: TechniqueFields & { slug: string; tags?: Record<string, number> }, custom = false): CatalogItem {
  return {
    ...t,
    id: t.slug,
    slug: t.slug,
    duration: t.durationMin,
    tags: t.tags ?? {},
    custom,
  };
}

/**
 * Global technique catalog: published reference data, the search engine built from the
 * vocabulary stored in the database, and administration with audit.
 */
@Injectable()
export class CatalogService {
  private cache: Snapshot | null = null;

  constructor(
    @Inject(CATALOG_REPOSITORY) private readonly repo: CatalogRepository,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    @Inject(AUDIT) private readonly audit: AuditPort,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Cached catalog snapshot, rebuilt when the stored catalog version changes. */
  async snapshot(): Promise<Snapshot> {
    const version = await this.repo.version();
    if (this.cache && this.cache.version === version) return this.cache;
    const [modalities, concepts, formats, techniques] = await Promise.all([
      this.repo.listModalities(),
      this.repo.listConcepts(),
      this.repo.listFormats(),
      this.repo.listTechniques({ includeUnpublished: false }),
    ]);
    const engine = createSearchEngine({
      concepts: concepts.map((c) => ({
        id: c.id,
        label: c.label,
        w: c.stems,
        ...(c.formatKey ? { format: c.formatKey } : {}),
        ...(c.aliasOf ? { alias: c.aliasOf } : {}),
        ...(c.factor !== null ? { factor: c.factor } : {}),
        ...(c.strict ? { strict: true } : {}),
      })),
      modalityAliases: Object.fromEntries(modalities.filter((m) => m.active).map((m) => [m.key, m.aliases])),
      stopWords: STOP_WORDS,
      who: WHO,
    });
    const published = techniques.filter((t) => t.status === 'published');
    this.cache = {
      version,
      vocab: { modalities, concepts, formats },
      engine,
      techniques: published,
      baseIndex: engine.buildIndex(published.map((t) => toItem(t))),
    };
    return this.cache;
  }

  async meta(): Promise<CatalogMeta> {
    const s = await this.snapshot();
    const count = (key: string) => s.techniques.filter((t) => t.modality === key).length;
    return {
      modalities: s.vocab.modalities.filter((m) => m.active).map((m) => ({ key: m.key, name: m.name, count: count(m.key) })),
      formats: s.vocab.formats.map((f) => ({ key: f.key, label: f.label })),
      timeBuckets: TIME_BUCKETS.map((b) => ({ id: b.id, label: b.label })),
      concepts: s.vocab.concepts.filter((c) => !c.aliasOf).map((c) => ({ id: c.id, label: c.label })),
      version: s.version,
    };
  }

  async publishedTechniques(): Promise<Technique[]> {
    return (await this.snapshot()).techniques;
  }

  async modality(key: string) {
    const s = await this.snapshot();
    const m = s.vocab.modalities.find((x) => x.key === key && x.active);
    if (!m) throw DomainError.notFound('Направление');
    return { ...m, techniqueCount: s.techniques.filter((t) => t.modality === key).length };
  }

  async modalities() {
    const s = await this.snapshot();
    return s.vocab.modalities
      .filter((m) => m.active)
      .map((m) => ({ ...m, techniqueCount: s.techniques.filter((t) => t.modality === m.key).length }));
  }

  /**
   * Searches base techniques plus a per-owner delta (overrides/custom). The base index is
   * cached; only the delta is indexed per request.
   */
  async search(query: string, delta: { items: CatalogItem[]; replaced: Set<string> }) {
    const s = await this.snapshot();
    const base = s.baseIndex.filter((e) => !delta.replaced.has(e.t.slug));
    const index = [...base, ...s.engine.buildIndex(delta.items)];
    return s.engine.search(index, query);
  }

  /** Base tags + auto-detected concepts (what the engine sees) for similarity. */
  async indexTags(items: CatalogItem[]) {
    const s = await this.snapshot();
    return s.engine.buildIndex(items).map((e) => ({ ...e.t, tags: e.tags }));
  }

  similar<T extends { slug: string; tags: Record<string, number> }>(target: T, all: T[]) {
    return similarByTags(target, all);
  }

  conceptLabel(id: string, s: Snapshot): string {
    return s.engine.conceptLabel(id);
  }

  inTimeBucket = inTimeBucket;

  /* ───────────── administration ───────────── */

  async adminTechniques(): Promise<Technique[]> {
    return (await this.repo.listTechniques({ includeUnpublished: true })).sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  }

  async adminTechnique(id: string) {
    const t = await this.repo.findTechniqueById(id);
    if (!t) throw DomainError.notFound('Техника');
    return { ...t, usage: await this.repo.usage(t.slug) };
  }

  async createTechnique(req: AdminTechniqueRequest, actorId: string): Promise<Technique> {
    return this.tx.run(async () => {
      if (req.slug.startsWith('my-')) throw DomainError.rule('Префикс «my-» зарезервирован для авторских техник');
      if (await this.repo.findTechnique(req.slug)) throw DomainError.conflict('Техника с таким идентификатором уже есть');
      const vocab = (await this.snapshot()).vocab;
      validateTechnique(req, vocab);
      const t: Technique = { ...req, id: newId(), version: 1, updatedAt: this.clock.now() };
      await this.repo.saveTechnique(t, actorId);
      await this.changed('admin.catalog.technique.create', 'technique', t.slug);
      return t;
    });
  }

  async updateTechnique(id: string, patch: AdminTechniqueUpdate, actorId: string): Promise<Technique> {
    return this.tx.run(async () => {
      const t = await this.repo.findTechniqueById(id);
      if (!t) throw DomainError.notFound('Техника');
      const next: Technique = { ...t, ...patch, version: t.version + 1, updatedAt: this.clock.now() };
      validateTechnique(next, (await this.snapshot()).vocab);
      await this.repo.saveTechnique(next, actorId);
      await this.changed('admin.catalog.technique.update', 'technique', t.slug, { fields: Object.keys(patch) });
      return next;
    });
  }

  /** Techniques are archived rather than deleted: sessions keep referencing their slugs. */
  async archiveTechnique(id: string, actorId: string): Promise<Technique> {
    return this.updateTechnique(id, { status: 'archived' }, actorId);
  }

  async adminVocabulary(): Promise<Vocabulary> {
    const [modalities, concepts, formats] = await Promise.all([
      this.repo.listModalities(),
      this.repo.listConcepts(),
      this.repo.listFormats(),
    ]);
    return { modalities, concepts, formats };
  }

  async saveModality(m: AdminModality, isNew: boolean): Promise<Modality> {
    const exists = (await this.repo.listModalities()).some((x) => x.key === m.key);
    if (isNew && exists) throw DomainError.conflict('Направление с таким ключом уже есть');
    if (!isNew && !exists) throw DomainError.notFound('Направление');
    await this.repo.saveModality(m);
    await this.changed(isNew ? 'admin.catalog.modality.create' : 'admin.catalog.modality.update', 'modality', m.key);
    return m;
  }

  async deleteModality(key: string): Promise<void> {
    const used = (await this.repo.listTechniques({ includeUnpublished: true })).some((t) => t.modality === key);
    if (used) throw DomainError.rule('Направление используется в техниках — отключите его вместо удаления');
    await this.repo.deleteModality(key);
    await this.changed('admin.catalog.modality.delete', 'modality', key);
  }

  async saveConcept(c: AdminConcept, isNew: boolean): Promise<Concept> {
    const vocab = await this.adminVocabulary();
    const exists = vocab.concepts.some((x) => x.id === c.id);
    if (isNew && exists) throw DomainError.conflict('Концепт с таким идентификатором уже есть');
    if (!isNew && !exists) throw DomainError.notFound('Концепт');
    validateConcept(c, vocab);
    await this.repo.saveConcept(c);
    await this.changed(isNew ? 'admin.catalog.concept.create' : 'admin.catalog.concept.update', 'concept', c.id);
    return c;
  }

  async deleteConcept(id: string): Promise<void> {
    const vocab = await this.adminVocabulary();
    if (vocab.concepts.some((c) => c.aliasOf === id)) throw DomainError.rule('На концепт ссылаются другие концепты');
    await this.repo.deleteConcept(id);
    await this.changed('admin.catalog.concept.delete', 'concept', id);
  }

  async saveFormat(f: AdminFormat, isNew: boolean) {
    const exists = (await this.repo.listFormats()).some((x) => x.key === f.key);
    if (isNew && exists) throw DomainError.conflict('Формат с таким ключом уже есть');
    if (!isNew && !exists) throw DomainError.notFound('Формат');
    await this.repo.saveFormat(f);
    await this.changed(isNew ? 'admin.catalog.format.create' : 'admin.catalog.format.update', 'format', f.key);
    return f;
  }

  async deleteFormat(key: string) {
    const used = (await this.repo.listTechniques({ includeUnpublished: true })).some((t) => t.formats.includes(key));
    if (used) throw DomainError.rule('Формат используется в техниках');
    await this.repo.deleteFormat(key);
    await this.changed('admin.catalog.format.delete', 'format', key);
  }

  async searchLab(q: string): Promise<SearchLabResponse> {
    const s = await this.snapshot();
    const hits = s.engine.search(s.baseIndex, q).slice(0, 30);
    return {
      parsed: s.engine.parseQuery(q),
      hits: hits.map((h) => ({ slug: h.t.slug, title: h.t.title, score: Math.round(h.score * 100) / 100, reasons: h.reasons })),
    };
  }

  private async changed(action: string, targetType: string, targetId: string, meta?: Record<string, unknown>) {
    await this.repo.bumpVersion();
    this.cache = null;
    await this.audit.record({ action, targetType, targetId, ...(meta ? { meta } : {}) });
  }
}
