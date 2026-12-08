import { Inject, Injectable } from '@nestjs/common';
import type {
  LibraryView,
  SimilarTechnique,
  TechniqueFields as TechniqueFieldsDto,
  TechniqueListItem,
  TechniqueListQuery,
  TechniqueNote as TechniqueNoteView,
  TechniqueView,
} from '@psynote/contracts';
import { CLOCK, type Clock } from '../../../shared-kernel/application/clock.js';
import { TRANSACTION, type TransactionRunner } from '../../../shared-kernel/application/transaction.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';
import { CatalogService, toItem, type CatalogItem } from '../../catalog/application/catalog.service.js';
import {
  isCustomSlug,
  newCustomSlug,
  RECENTS_LIMIT,
  validateFields,
  type TechniqueFields,
} from '../domain/library.js';
import { LIBRARY_REPOSITORY, type LibraryRepository } from '../domain/ports.js';

interface Effective {
  items: CatalogItem[];
  bySlug: Map<string, CatalogItem & { source: 'base' | 'custom'; overridden: boolean }>;
  delta: { items: CatalogItem[]; replaced: Set<string> };
  favorites: Set<string>;
}

const listItem = (
  t: CatalogItem & { source: 'base' | 'custom'; overridden: boolean },
  favorites: Set<string>,
  extra: { reasons?: string[]; score?: number } = {},
): TechniqueListItem => ({
  slug: t.slug,
  title: t.title,
  modality: t.modality,
  formats: [...t.formats],
  durationMin: t.durationMin,
  source: t.source,
  overridden: t.overridden,
  favorite: favorites.has(t.slug),
  ...extra,
});

/** The owner's view of the catalog: base techniques, their own edits and own techniques. */
@Injectable()
export class LibraryService {
  constructor(
    @Inject(LIBRARY_REPOSITORY) private readonly repo: LibraryRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(TRANSACTION) private readonly tx: TransactionRunner,
    private readonly catalog: CatalogService,
  ) {}

  private async effective(owner: OwnerId): Promise<Effective> {
    const [base, overrides, customs, favorites] = await Promise.all([
      this.catalog.publishedTechniques(),
      this.repo.overrides(owner),
      this.repo.customs(owner),
      this.repo.favorites(owner),
    ]);
    const bySlug: Effective['bySlug'] = new Map();
    const deltaItems: CatalogItem[] = [];
    const replaced = new Set<string>();
    for (const t of base) {
      const o = overrides.get(t.slug);
      // An edited base technique keeps its curated tags (legacy behaviour).
      const item = o ? toItem({ ...o, slug: t.slug, tags: t.tags }) : toItem(t);
      bySlug.set(t.slug, { ...item, source: 'base', overridden: !!o });
      if (o) {
        replaced.add(t.slug);
        deltaItems.push(item);
      }
    }
    for (const c of customs) {
      const item = toItem({ ...c.fields, slug: c.slug }, true);
      bySlug.set(c.slug, { ...item, source: 'custom', overridden: false });
      deltaItems.push(item);
    }
    return { items: [...bySlug.values()], bySlug, delta: { items: deltaItems, replaced }, favorites: new Set(favorites) };
  }

  async list(owner: OwnerId, q: TechniqueListQuery): Promise<TechniqueListItem[]> {
    const eff = await this.effective(owner);
    const pass = (t: { slug: string; modality: string | null; formats: readonly string[]; durationMin: number }) => {
      const e = eff.bySlug.get(t.slug)!;
      if (q.source === 'base' && e.source !== 'base') return false;
      if (q.source === 'mine' && !(e.source === 'custom' || e.overridden)) return false;
      if (q.source === 'favorites' && !eff.favorites.has(t.slug)) return false;
      if (q.modality && t.modality !== q.modality) return false;
      if (q.format && !t.formats.includes(q.format)) return false;
      if (q.time && !this.catalog.inTimeBucket(q.time, t.durationMin)) return false;
      return true;
    };
    if (q.q?.trim()) {
      const hits = await this.catalog.search(q.q, eff.delta);
      return hits
        .filter((h) => eff.bySlug.has(h.t.slug) && pass(h.t))
        .map((h) => listItem(eff.bySlug.get(h.t.slug)!, eff.favorites, { reasons: h.reasons, score: Math.round(h.score * 100) / 100 }));
    }
    return eff.items
      .filter(pass)
      .sort((a, b) => a.title.localeCompare(b.title, 'ru'))
      .map((t) => listItem(eff.bySlug.get(t.slug)!, eff.favorites));
  }

  async get(owner: OwnerId, slug: string): Promise<TechniqueView> {
    const eff = await this.effective(owner);
    const t = eff.bySlug.get(slug);
    if (!t) throw DomainError.notFound('Техника');
    return {
      slug: t.slug,
      title: t.title,
      modality: t.modality,
      formats: [...t.formats],
      durationMin: t.durationMin,
      goal: t.goal,
      materials: [...t.materials],
      steps: [...t.steps],
      reflection: [...t.reflection],
      limits: [...t.limits],
      keywords: t.keywords,
      source: t.source,
      overridden: t.overridden,
      favorite: eff.favorites.has(slug),
      tags: t.tags,
    };
  }

  async similar(owner: OwnerId, slug: string): Promise<SimilarTechnique[]> {
    const eff = await this.effective(owner);
    if (!eff.bySlug.has(slug)) throw DomainError.notFound('Техника');
    const indexed = await this.catalog.indexTags(eff.items);
    const target = indexed.find((x) => x.slug === slug)!;
    return this.catalog.similar(target, indexed).map((s) => ({ slug: s.item.slug, title: s.item.title, score: s.score }));
  }

  async overview(owner: OwnerId): Promise<LibraryView> {
    const [favorites, recents, customs, overrides, notes] = await Promise.all([
      this.repo.favorites(owner),
      this.repo.recents(owner),
      this.repo.customs(owner),
      this.repo.overrides(owner),
      this.repo.notes(owner),
    ]);
    return { favorites, recents, customCount: customs.length, overrideCount: overrides.size, noteCount: notes.length };
  }

  private async assertExists(owner: OwnerId, slug: string): Promise<void> {
    if (isCustomSlug(slug)) {
      if (!(await this.repo.findCustom(owner, slug))) throw DomainError.notFound('Техника');
      return;
    }
    if (!(await this.catalog.publishedTechniques()).some((t) => t.slug === slug)) throw DomainError.notFound('Техника');
  }

  async setFavorite(owner: OwnerId, slug: string, on: boolean): Promise<void> {
    if (on) {
      await this.assertExists(owner, slug);
      await this.repo.addFavorite(owner, slug);
    } else await this.repo.removeFavorite(owner, slug);
  }

  async touchRecent(owner: OwnerId, slug: string): Promise<void> {
    await this.assertExists(owner, slug);
    await this.repo.touchRecent(owner, slug, this.clock.now(), RECENTS_LIMIT);
  }

  async notes(owner: OwnerId, slug?: string): Promise<TechniqueNoteView[]> {
    return (await this.repo.notes(owner, slug))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((n) => ({ id: n.id, slug: n.slug, date: n.createdAt.toISOString(), text: n.text }));
  }

  async addNote(owner: OwnerId, slug: string, text: string): Promise<TechniqueNoteView> {
    await this.assertExists(owner, slug);
    const n = { id: newId(), ownerId: owner, slug, text: text.trim(), createdAt: this.clock.now() };
    await this.repo.saveNote(n);
    return { id: n.id, slug, date: n.createdAt.toISOString(), text: n.text };
  }

  async deleteNote(owner: OwnerId, id: string): Promise<void> {
    if (!(await this.repo.findNote(owner, id))) throw DomainError.notFound('Заметка');
    await this.repo.deleteNote(owner, id);
  }

  async createCustom(owner: OwnerId, fields: TechniqueFieldsDto): Promise<TechniqueView> {
    validateFields(fields);
    const slug = newCustomSlug();
    await this.repo.saveCustom({ id: newId(), ownerId: owner, slug, fields });
    return this.get(owner, slug);
  }

  async updateCustom(owner: OwnerId, slug: string, fields: TechniqueFieldsDto): Promise<TechniqueView> {
    const c = await this.repo.findCustom(owner, slug);
    if (!c) throw DomainError.notFound('Техника');
    validateFields(fields);
    await this.repo.saveCustom({ ...c, fields });
    return this.get(owner, slug);
  }

  /** Deleting an own technique also drops it from favorites, recents and notes (legacy cascade). */
  async deleteCustom(owner: OwnerId, slug: string): Promise<void> {
    await this.tx.run(async () => {
      if (!(await this.repo.findCustom(owner, slug))) throw DomainError.notFound('Техника');
      await this.repo.deleteCustom(owner, slug);
      await this.repo.removeFavorite(owner, slug);
      await this.repo.deleteNotesFor(owner, slug);
    });
  }

  async setOverride(owner: OwnerId, slug: string, fields: TechniqueFields): Promise<TechniqueView> {
    if (isCustomSlug(slug)) throw DomainError.rule('Свою технику редактируйте напрямую');
    await this.assertExists(owner, slug);
    validateFields(fields);
    await this.repo.setOverride(owner, slug, fields);
    return this.get(owner, slug);
  }

  async resetOverride(owner: OwnerId, slug: string): Promise<TechniqueView> {
    await this.repo.deleteOverride(owner, slug);
    return this.get(owner, slug);
  }
}
