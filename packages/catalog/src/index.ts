export * from './types.js';
export { MODALITIES, FORMATS, TECHNIQUES } from './data/data.js';
export { MODALITY_INFO } from './data/data-modalities.js';
export { CONCEPTS } from './search/concepts.js';
export {
  EXTRA_MODALITY_ALIASES,
  STOP_WORDS,
  WHO,
  defaultModalityAliases,
  defaultSearchConfig,
  nameAlias,
} from './search/defaults.js';
export {
  createSearchEngine,
  normalize,
  tokenize,
  lev1,
  type SearchEngine,
  type ParsedQuery,
  type IndexEntry,
  type SearchHit,
} from './search/engine.js';

/** Time filter buckets (pure data — the legacy version carried functions). */
export const TIME_BUCKETS = [
  { id: 't5', label: 'до 5 мин', max: 5 },
  { id: 't15', label: 'до 15 мин', max: 15 },
  { id: 't30', label: 'до 30 мин', max: 30 },
  { id: 't60', label: '30+ мин', min: 31 },
] as const;

export function inTimeBucket(bucketId: string, minutes: number): boolean {
  const b = TIME_BUCKETS.find((x) => x.id === bucketId);
  if (!b) return true;
  if ('max' in b) return minutes <= b.max;
  return minutes >= b.min;
}
