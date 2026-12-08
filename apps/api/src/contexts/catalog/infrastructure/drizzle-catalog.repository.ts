import { Inject, Injectable, Logger } from '@nestjs/common';
import { asc, count, eq, inArray, sql } from 'drizzle-orm';
import {
  CONCEPTS,
  FORMATS,
  MODALITIES,
  MODALITY_INFO,
  TECHNIQUES,
  defaultModalityAliases,
} from '@psynote/catalog';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import {
  concepts,
  formats,
  libraryFavorites,
  modalities,
  sessionTechniques,
  systemMeta,
  techniques,
  techniqueTags,
} from '../../../infrastructure/db/schema/index.js';
import { newId } from '../../../shared-kernel/domain/ids.js';
import type { CatalogSeeder } from '../../system/application/seed.service.js';
import type { Concept, Format, Modality, Technique } from '../domain/catalog.js';
import type { CatalogRepository } from '../domain/ports.js';

const VERSION_KEY = 'catalog_version';
const SEED_KEY = 'catalog_seed_version';
/** Bump when the bundled seed data changes in a way that should reach existing installs. */
export const CATALOG_SEED_VERSION = 1;

@Injectable()
export class DrizzleCatalogRepository implements CatalogRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  private get db() {
    return this.database.db;
  }

  async listTechniques(opts: { includeUnpublished: boolean }): Promise<Technique[]> {
    const rows = await this.db
      .select()
      .from(techniques)
      .where(opts.includeUnpublished ? undefined : eq(techniques.status, 'published'));
    if (!rows.length) return [];
    const tags = await this.db
      .select()
      .from(techniqueTags)
      .where(inArray(techniqueTags.techniqueId, rows.map((r) => r.id)));
    const byTech = new Map<string, Record<string, number>>();
    for (const t of tags) byTech.set(t.techniqueId, { ...(byTech.get(t.techniqueId) ?? {}), [t.conceptId]: t.weight });
    return rows.map((r) => this.toDomain(r, byTech.get(r.id) ?? {}));
  }

  private toDomain(r: typeof techniques.$inferSelect, tags: Record<string, number>): Technique {
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      modality: r.modalityKey,
      formats: r.formats,
      durationMin: r.durationMin,
      goal: r.goal,
      materials: r.materials,
      steps: r.steps,
      reflection: r.reflection,
      limits: r.limits,
      keywords: r.keywords,
      status: r.status,
      tags,
      version: r.version,
      updatedAt: r.updatedAt,
    };
  }

  private async findBy(where: ReturnType<typeof eq>): Promise<Technique | null> {
    const [r] = await this.db.select().from(techniques).where(where).limit(1);
    if (!r) return null;
    const tags = await this.db.select().from(techniqueTags).where(eq(techniqueTags.techniqueId, r.id));
    return this.toDomain(r, Object.fromEntries(tags.map((t) => [t.conceptId, t.weight])));
  }

  findTechnique(slug: string) {
    return this.findBy(eq(techniques.slug, slug));
  }

  findTechniqueById(id: string) {
    return this.findBy(eq(techniques.id, id));
  }

  async saveTechnique(t: Technique, actorId: string | null): Promise<void> {
    const row = {
      id: t.id,
      slug: t.slug,
      title: t.title,
      modalityKey: t.modality,
      formats: t.formats,
      durationMin: t.durationMin,
      goal: t.goal,
      materials: t.materials,
      steps: t.steps,
      reflection: t.reflection,
      limits: t.limits,
      keywords: t.keywords,
      status: t.status,
      version: t.version,
      updatedBy: actorId,
    };
    await this.db.insert(techniques).values(row).onConflictDoUpdate({ target: techniques.id, set: { ...row, updatedAt: new Date() } });
    await this.db.delete(techniqueTags).where(eq(techniqueTags.techniqueId, t.id));
    const entries = Object.entries(t.tags);
    if (entries.length)
      await this.db.insert(techniqueTags).values(entries.map(([conceptId, weight]) => ({ techniqueId: t.id, conceptId, weight })));
  }

  async listModalities(): Promise<Modality[]> {
    const rows = await this.db.select().from(modalities).orderBy(asc(modalities.sort), asc(modalities.key));
    return rows.map(({ createdAt: _c, updatedAt: _u, ...m }) => m);
  }

  async saveModality(m: Modality): Promise<void> {
    await this.db.insert(modalities).values(m).onConflictDoUpdate({ target: modalities.key, set: { ...m, updatedAt: new Date() } });
  }

  async deleteModality(key: string): Promise<void> {
    await this.db.delete(modalities).where(eq(modalities.key, key));
  }

  async listConcepts(): Promise<Concept[]> {
    const rows = await this.db.select().from(concepts).orderBy(asc(concepts.sort), asc(concepts.id));
    return rows.map(({ createdAt: _c, updatedAt: _u, ...c }) => c);
  }

  async saveConcept(c: Concept): Promise<void> {
    await this.db.insert(concepts).values(c).onConflictDoUpdate({ target: concepts.id, set: { ...c, updatedAt: new Date() } });
  }

  async deleteConcept(id: string): Promise<void> {
    await this.db.delete(concepts).where(eq(concepts.id, id));
  }

  async listFormats(): Promise<Format[]> {
    return this.db.select().from(formats).orderBy(asc(formats.sort), asc(formats.key));
  }

  async saveFormat(f: Format): Promise<void> {
    await this.db.insert(formats).values(f).onConflictDoUpdate({ target: formats.key, set: f });
  }

  async deleteFormat(key: string): Promise<void> {
    await this.db.delete(formats).where(eq(formats.key, key));
  }

  async version(): Promise<number> {
    const [r] = await this.db.select().from(systemMeta).where(eq(systemMeta.key, VERSION_KEY)).limit(1);
    return typeof r?.value === 'number' ? r.value : 0;
  }

  async bumpVersion(): Promise<number> {
    const [r] = await this.db
      .insert(systemMeta)
      .values({ key: VERSION_KEY, value: 1 })
      .onConflictDoUpdate({ target: systemMeta.key, set: { value: sql`to_jsonb((${systemMeta.value})::int + 1)` } })
      .returning();
    return r!.value as number;
  }

  async usage(slug: string) {
    const [s] = await this.db.select({ n: count() }).from(sessionTechniques).where(eq(sessionTechniques.techniqueSlug, slug));
    const [f] = await this.db.select({ n: count() }).from(libraryFavorites).where(eq(libraryFavorites.techniqueSlug, slug));
    return { sessions: s?.n ?? 0, favorites: f?.n ?? 0 };
  }
}

/**
 * Seeds the bundled catalog (from the legacy terapii data) once per seed version.
 * Inserts never overwrite rows, so administrator edits survive redeploys.
 */
@Injectable()
export class DrizzleCatalogSeeder implements CatalogSeeder {
  private readonly logger = new Logger('CatalogSeed');

  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async seed(): Promise<void> {
    const db = this.database.root;
    const [meta] = await db.select().from(systemMeta).where(eq(systemMeta.key, SEED_KEY)).limit(1);
    if (typeof meta?.value === 'number' && meta.value >= CATALOG_SEED_VERSION) return;

    await this.database.run(async () => {
      const tx = this.database.db;
      await tx
        .insert(formats)
        .values(Object.entries(FORMATS).map(([key, label], i) => ({ key, label, sort: i })))
        .onConflictDoNothing();
      const aliases = defaultModalityAliases();
      await tx
        .insert(modalities)
        .values(
          Object.entries(MODALITIES).map(([key, name], i) => {
            const info = MODALITY_INFO[key];
            return {
              key,
              name,
              essence: info?.essence ?? '',
              theses: info?.theses ?? [],
              bestFor: info?.bestFor ?? [],
              limits: info?.limits ?? [],
              people: info?.people ?? '',
              aliases: aliases[key] ?? [],
              sort: i,
            };
          }),
        )
        .onConflictDoNothing();
      // Insert concepts without alias links first, then link (alias_of has no FK, but keep order tidy).
      await tx
        .insert(concepts)
        .values(
          CONCEPTS.map((c, i) => ({
            id: c.id,
            label: c.label,
            stems: c.w,
            formatKey: c.format ?? null,
            aliasOf: c.alias ?? null,
            factor: c.factor ?? null,
            strict: c.strict ?? false,
            sort: i,
          })),
        )
        .onConflictDoNothing();
      const existing = new Set((await tx.select({ slug: techniques.slug }).from(techniques)).map((r) => r.slug));
      for (const t of TECHNIQUES) {
        if (existing.has(t.id)) continue;
        const id = newId();
        await tx.insert(techniques).values({
          id,
          slug: t.id,
          title: t.title,
          modalityKey: t.modality,
          formats: t.formats,
          durationMin: t.duration,
          goal: t.goal,
          materials: t.materials,
          steps: t.steps,
          reflection: t.reflection,
          limits: t.limits,
          keywords: t.keywords,
          status: 'published',
        });
        const tags = Object.entries(t.tags);
        if (tags.length)
          await tx.insert(techniqueTags).values(tags.map(([conceptId, weight]) => ({ techniqueId: id, conceptId, weight })));
      }
      await tx
        .insert(systemMeta)
        .values({ key: SEED_KEY, value: CATALOG_SEED_VERSION })
        .onConflictDoUpdate({ target: systemMeta.key, set: { value: CATALOG_SEED_VERSION } });
      await tx
        .insert(systemMeta)
        .values({ key: VERSION_KEY, value: 1 })
        .onConflictDoUpdate({ target: systemMeta.key, set: { value: sql`to_jsonb((${systemMeta.value})::int + 1)` } });
    });
    this.logger.log(`catalog seeded (${TECHNIQUES.length} techniques)`);
  }
}
