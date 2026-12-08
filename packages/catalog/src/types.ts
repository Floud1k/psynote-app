/** Concept weight in a technique: 1 — fits, 2 — fits well, 3 — main use case. */
export type TagWeight = 1 | 2 | 3;

export interface TechniqueSeed {
  id: string;
  title: string;
  modality: string;
  formats: string[];
  duration: number;
  goal: string;
  materials: string[];
  steps: string[];
  reflection: string[];
  limits: string[];
  tags: Record<string, number>;
  keywords: string;
}

export interface ModalityInfo {
  essence: string;
  theses: string[];
  bestFor: string[];
  limits: string[];
  people: string;
}

export interface ConceptDef {
  id: string;
  label: string;
  /** Word stems / phrases that signal the concept. */
  w: string[];
  format?: string;
  alias?: string;
  factor?: number;
  strict?: boolean;
}

/** Minimal shape the search engine needs. */
export interface SearchableTechnique {
  id: string;
  title: string;
  modality: string | null;
  formats: readonly string[];
  duration: number;
  goal?: string | null;
  materials?: readonly string[];
  steps?: readonly string[];
  keywords?: string | null;
  tags?: Readonly<Record<string, number>>;
  /** User-authored technique: keywords count as explicit "fits well" signals. */
  custom?: boolean;
}

export interface SearchConfig {
  concepts: readonly ConceptDef[];
  /** modality key -> list of substrings (already normalized, may contain padding spaces). */
  modalityAliases: Readonly<Record<string, readonly string[]>>;
  stopWords: ReadonlySet<string> | readonly string[];
  /** Concept ids that describe "who we work with". */
  who: readonly string[];
}
