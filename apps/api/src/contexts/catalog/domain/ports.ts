import type { Concept, Format, Modality, Technique } from './catalog.js';

export const CATALOG_REPOSITORY = Symbol('CatalogRepository');

export interface CatalogRepository {
  listTechniques(opts: { includeUnpublished: boolean }): Promise<Technique[]>;
  findTechnique(slug: string): Promise<Technique | null>;
  findTechniqueById(id: string): Promise<Technique | null>;
  saveTechnique(t: Technique, actorId: string | null): Promise<void>;

  listModalities(): Promise<Modality[]>;
  saveModality(m: Modality): Promise<void>;
  deleteModality(key: string): Promise<void>;

  listConcepts(): Promise<Concept[]>;
  saveConcept(c: Concept): Promise<void>;
  deleteConcept(id: string): Promise<void>;

  listFormats(): Promise<Format[]>;
  saveFormat(f: Format): Promise<void>;
  deleteFormat(key: string): Promise<void>;

  /** Monotonic version bumped on every catalog edit (search index cache key). */
  version(): Promise<number>;
  bumpVersion(): Promise<number>;

  usage(slug: string): Promise<{ sessions: number; favorites: number }>;
}
