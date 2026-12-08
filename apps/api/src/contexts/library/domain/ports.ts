import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import type { CustomTechnique, TechniqueFields, TechniqueNote } from './library.js';

export const LIBRARY_REPOSITORY = Symbol('LibraryRepository');

export interface LibraryRepository {
  favorites(owner: OwnerId): Promise<string[]>;
  addFavorite(owner: OwnerId, slug: string): Promise<void>;
  removeFavorite(owner: OwnerId, slug: string): Promise<void>;

  recents(owner: OwnerId): Promise<string[]>;
  touchRecent(owner: OwnerId, slug: string, at: Date, keep: number): Promise<void>;

  notes(owner: OwnerId, slug?: string): Promise<TechniqueNote[]>;
  findNote(owner: OwnerId, id: string): Promise<TechniqueNote | null>;
  saveNote(note: TechniqueNote): Promise<void>;
  deleteNote(owner: OwnerId, id: string): Promise<void>;
  deleteNotesFor(owner: OwnerId, slug: string): Promise<void>;

  customs(owner: OwnerId): Promise<CustomTechnique[]>;
  findCustom(owner: OwnerId, slug: string): Promise<CustomTechnique | null>;
  saveCustom(t: CustomTechnique): Promise<void>;
  deleteCustom(owner: OwnerId, slug: string): Promise<void>;

  overrides(owner: OwnerId): Promise<Map<string, TechniqueFields>>;
  setOverride(owner: OwnerId, slug: string, fields: TechniqueFields): Promise<void>;
  deleteOverride(owner: OwnerId, slug: string): Promise<void>;
}
