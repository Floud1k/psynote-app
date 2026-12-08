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
