import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, notInArray } from 'drizzle-orm';
import { FieldCodec } from '../../../infrastructure/crypto/field-codec.js';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import {
  customTechniques,
  libraryFavorites,
  libraryRecents,
  techniqueNotes,
  techniqueOverrides,
} from '../../../infrastructure/db/schema/index.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import type { CustomTechnique, TechniqueFields, TechniqueNote } from '../domain/library.js';
import type { LibraryRepository } from '../domain/ports.js';

@Injectable()
export class DrizzleLibraryRepository implements LibraryRepository {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly codec: FieldCodec,
  ) {}

  private get db() {
    return this.database.db;
  }

  async favorites(owner: OwnerId) {
    const rows = await this.db
      .select()
      .from(libraryFavorites)
      .where(eq(libraryFavorites.ownerId, owner))
      .orderBy(desc(libraryFavorites.createdAt));
    return rows.map((r) => r.techniqueSlug);
  }

  async addFavorite(owner: OwnerId, slug: string) {
    await this.db.insert(libraryFavorites).values({ ownerId: owner, techniqueSlug: slug }).onConflictDoNothing();
  }

  async removeFavorite(owner: OwnerId, slug: string) {
    await this.db.delete(libraryFavorites).where(and(eq(libraryFavorites.ownerId, owner), eq(libraryFavorites.techniqueSlug, slug)));
  }

  async recents(owner: OwnerId) {
    const rows = await this.db.select().from(libraryRecents).where(eq(libraryRecents.ownerId, owner)).orderBy(desc(libraryRecents.viewedAt));
    return rows.map((r) => r.techniqueSlug);
  }

  async touchRecent(owner: OwnerId, slug: string, at: Date, keep: number) {
    await this.db
      .insert(libraryRecents)
      .values({ ownerId: owner, techniqueSlug: slug, viewedAt: at })
      .onConflictDoUpdate({ target: [libraryRecents.ownerId, libraryRecents.techniqueSlug], set: { viewedAt: at } });
    const keepSlugs = (await this.recents(owner)).slice(0, keep);
    await this.db.delete(libraryRecents).where(and(eq(libraryRecents.ownerId, owner), notInArray(libraryRecents.techniqueSlug, keepSlugs)));
  }

  private note(r: typeof techniqueNotes.$inferSelect): TechniqueNote {
    return {
      id: r.id,
      ownerId: r.ownerId as OwnerId,
      slug: r.techniqueSlug,
      text: this.codec.dec('technique_notes', 'text', r.id, r.textEnc),
      createdAt: r.createdAt,
      legacyRef: r.legacyRef,
    };
  }

  async notes(owner: OwnerId, slug?: string) {
    const rows = await this.db
      .select()
      .from(techniqueNotes)
      .where(and(eq(techniqueNotes.ownerId, owner), slug ? eq(techniqueNotes.techniqueSlug, slug) : undefined));
    return rows.map((r) => this.note(r));
  }

  async findNote(owner: OwnerId, id: string) {
    const [r] = await this.db.select().from(techniqueNotes).where(and(eq(techniqueNotes.ownerId, owner), eq(techniqueNotes.id, id))).limit(1);
    return r ? this.note(r) : null;
  }

  async saveNote(n: TechniqueNote) {
    await this.db.insert(techniqueNotes).values({
      id: n.id,
      ownerId: n.ownerId,
      techniqueSlug: n.slug,
      textEnc: this.codec.encRequired('technique_notes', 'text', n.id, n.text),
      legacyRef: n.legacyRef ?? null,
      createdAt: n.createdAt,
    });
  }

  async deleteNote(owner: OwnerId, id: string) {
    await this.db.delete(techniqueNotes).where(and(eq(techniqueNotes.ownerId, owner), eq(techniqueNotes.id, id)));
  }

  async deleteNotesFor(owner: OwnerId, slug: string) {
    await this.db.delete(techniqueNotes).where(and(eq(techniqueNotes.ownerId, owner), eq(techniqueNotes.techniqueSlug, slug)));
  }

  async customs(owner: OwnerId): Promise<CustomTechnique[]> {
    const rows = await this.db.select().from(customTechniques).where(eq(customTechniques.ownerId, owner));
    return rows.map((r) => ({ id: r.id, ownerId: r.ownerId as OwnerId, slug: r.slug, fields: r.fields, legacyRef: r.legacyRef }));
  }

  async findCustom(owner: OwnerId, slug: string) {
    return (await this.customs(owner)).find((c) => c.slug === slug) ?? null;
  }

  async saveCustom(t: CustomTechnique) {
    await this.db
      .insert(customTechniques)
      .values({ id: t.id, ownerId: t.ownerId, slug: t.slug, fields: t.fields, legacyRef: t.legacyRef ?? null })
      .onConflictDoUpdate({ target: customTechniques.id, set: { fields: t.fields, updatedAt: new Date() } });
  }

  async deleteCustom(owner: OwnerId, slug: string) {
    await this.db.delete(customTechniques).where(and(eq(customTechniques.ownerId, owner), eq(customTechniques.slug, slug)));
  }

  async overrides(owner: OwnerId) {
    const rows = await this.db.select().from(techniqueOverrides).where(eq(techniqueOverrides.ownerId, owner));
    return new Map<string, TechniqueFields>(rows.map((r) => [r.techniqueSlug, r.fields]));
  }

  async setOverride(owner: OwnerId, slug: string, fields: TechniqueFields) {
    await this.db
      .insert(techniqueOverrides)
      .values({ ownerId: owner, techniqueSlug: slug, fields })
      .onConflictDoUpdate({ target: [techniqueOverrides.ownerId, techniqueOverrides.techniqueSlug], set: { fields, updatedAt: new Date() } });
  }

  async deleteOverride(owner: OwnerId, slug: string) {
    await this.db.delete(techniqueOverrides).where(and(eq(techniqueOverrides.ownerId, owner), eq(techniqueOverrides.techniqueSlug, slug)));
  }
}
