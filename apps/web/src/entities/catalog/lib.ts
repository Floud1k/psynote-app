import type {
  SessionTechnique,
  TechniqueFields,
  TechniqueListItem,
  TechniqueListQuery,
  TechniqueView,
} from '@psynote/contracts';
import { tx } from '@/shared/i18n';

/** Example queries from the legacy «Под рукой» app. */
export const EXAMPLES = [
  tx('Клиентка в остром стрессе, плачет'),
  tx('Семейная пара, конфликт из-за денег'),
  tx('РПП, срыв, чувство вины'),
  tx('Панические атаки'),
  tx('Утрата близкого'),
  tx('Подросток, гнев'),
  tx('Выгорание'),
  tx('Первая встреча с ребёнком'),
  tx('Узнала об измене'),
  tx('Муж пьёт'),
  tx('Метафорические карты'),
];

export interface TechniqueFilters {
  q?: string;
  modality?: string | null;
  format?: string | null;
  time?: string | null;
  source?: TechniqueListQuery['source'];
}

/** Query-string params for GET /catalog/techniques (empty values omitted). */
export function techniqueParams(f: TechniqueFilters): Record<string, string> {
  const out: Record<string, string> = {};
  const q = f.q?.trim();
  if (q) out.q = q;
  if (f.modality) out.modality = f.modality;
  if (f.format) out.format = f.format;
  if (f.time) out.time = f.time;
  if (f.source && f.source !== 'all') out.source = f.source;
  return out;
}

export function activeFilterCount(f: TechniqueFilters): number {
  return [f.modality, f.format, f.time].filter(Boolean).length;
}

/** Same buckets as the server's inTimeBucket (packages/catalog); an unknown bucket passes everything there too. */
function inTimeBucket(id: string, minutes: number): boolean {
  if (id === 't5') return minutes <= 5;
  if (id === 't15') return minutes <= 15;
  if (id === 't30') return minutes <= 30;
  if (id === 't60') return minutes > 30;
  return true;
}

/**
 * Which filter values still lead somewhere: each filter is checked against the query's results
 * narrowed by the other two, so no option on offer ends in an empty list.
 */
export function techniqueFacets(
  found: readonly Pick<TechniqueListItem, 'modality' | 'formats' | 'durationMin'>[],
  f: Pick<TechniqueFilters, 'modality' | 'format' | 'time'>,
) {
  type Item = (typeof found)[number];
  const byModality = (t: Item) => !f.modality || t.modality === f.modality;
  const byFormat = (t: Item) => !f.format || t.formats.includes(f.format);
  const byTime = (t: Item) => !f.time || inTimeBucket(f.time, t.durationMin);
  // The picked value always stays, so the pill keeps showing it and can be cleared.
  return {
    modality: (key: string) =>
      key === f.modality || found.some((t) => t.modality === key && byFormat(t) && byTime(t)),
    format: (key: string) =>
      key === f.format || found.some((t) => t.formats.includes(key) && byModality(t) && byTime(t)),
    time: (id: string) =>
      id === f.time || found.some((t) => inTimeBucket(id, t.durationMin) && byModality(t) && byFormat(t)),
  };
}

/** Exercise text for the client: no limits or questions meant for the psychologist (legacy clientText). */
export function clientText(t: Pick<TechniqueView, 'title' | 'goal' | 'materials' | 'steps'>): string {
  const out = [t.title, '', tx('Зачем: ') + t.goal];
  if (t.materials.length) out.push(tx('Понадобится: ') + t.materials.join(', '));
  if (t.steps.length) out.push('', tx('Как выполнять:'), ...t.steps.map((s, i) => `${i + 1}. ${s}`));
  return out.join('\n');
}

/** Adds a picked technique to a session's list (no duplicates, rating not set yet). */
export function mergePicked(
  existing: SessionTechnique[],
  picked: { slug: string; title: string },
): SessionTechnique[] {
  if (existing.some((x) => x.slug === picked.slug)) return existing;
  return [...existing, { slug: picked.slug, title: picked.title, rating: null }];
}

export function sourceBadge(t: Pick<TechniqueListItem, 'source' | 'overridden'>): string | null {
  if (t.source === 'custom') return tx('Своя');
  if (t.overridden) return tx('Изменена');
  return null;
}

export const EMPTY_FIELDS: TechniqueFields = {
  title: '',
  modality: null,
  formats: ['individual'],
  durationMin: 10,
  goal: '',
  materials: [],
  steps: [],
  reflection: [],
  limits: [],
  keywords: '',
};

export function fieldsOf(t: TechniqueView): TechniqueFields {
  return {
    title: t.title,
    modality: t.modality,
    formats: t.formats,
    durationMin: t.durationMin,
    goal: t.goal,
    materials: t.materials,
    steps: t.steps,
    reflection: t.reflection,
    limits: t.limits,
    keywords: t.keywords,
  };
}

/** One item per non-empty line. */
export const toLines = (s: string): string[] =>
  s
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

/** Shares the text (system sheet on phones) or copies it; returns what happened. */
export async function shareText(text: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return 'shared';
    }
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return 'cancelled';
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
