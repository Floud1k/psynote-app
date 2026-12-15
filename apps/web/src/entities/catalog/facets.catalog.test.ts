import { describe, expect, it } from 'vitest';
import {
  createSearchEngine,
  defaultSearchConfig,
  FORMATS,
  inTimeBucket,
  MODALITIES,
  TECHNIQUES,
  TIME_BUCKETS,
} from '@psynote/catalog';
import { EXAMPLES, techniqueFacets } from './lib';

/** The real catalog and search: an option on offer must lead somewhere, a hidden one must not. */
describe('technique facets on the real catalog', () => {
  const engine = createSearchEngine(defaultSearchConfig());
  const index = engine.buildIndex(
    TECHNIQUES.map((t) => ({ ...t, slug: t.id, durationMin: t.duration }) as never),
  );
  const modalities = Object.keys(MODALITIES);
  const formats = Object.keys(FORMATS);
  const times = TIME_BUCKETS.map((b) => b.id);

  it.each(EXAMPLES)('«%s»', (q) => {
    const found = engine.search(index, q).map((h) => h.t as unknown as Found);
    expect(found.length).toBeGreaterThan(0);
    const { modality, format, time } = techniqueFacets(found, {});
    for (const k of modalities) expect(modality(k)).toBe(found.some((t) => t.modality === k));
    for (const k of formats) expect(format(k)).toBe(found.some((t) => t.formats.includes(k)));
    for (const k of times) expect(time(k)).toBe(found.some((t) => inTimeBucket(k, t.durationMin)));
  });
});

interface Found {
  modality: string | null;
  formats: string[];
  durationMin: number;
}
