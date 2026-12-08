import type { ConceptDef, SearchableTechnique, SearchConfig } from '../types.js';

/**
 * Offline natural-language technique search.
 * A faithful port of the legacy terapii/search.js; the vocabulary (concepts, modality aliases,
 * stop words) is injected so administrators can edit it in the database.
 */

export interface ParsedQuery {
  norm: string;
  concepts: string[];
  formats: string[];
  maxMinutes: number | null;
  noMaterials: boolean;
  words: string[];
  childAge: number | null;
  modalities: string[];
}

export interface IndexEntry<T extends SearchableTechnique> {
  t: T;
  titleWords: string[];
  keyWords: string[];
  bodyWords: Set<string>;
  tags: Record<string, number>;
}

export interface SearchHit<T extends SearchableTechnique> {
  t: T;
  score: number;
  reasons: string[];
}

export interface SearchEngine {
  normalize(s: string | null | undefined): string;
  detectConcepts(text: string | null | undefined): string[];
  parseQuery(q: string): ParsedQuery;
  buildIndex<T extends SearchableTechnique>(techniques: readonly T[]): IndexEntry<T>[];
  search<T extends SearchableTechnique>(index: readonly IndexEntry<T>[], query: string): SearchHit<T>[];
  conceptLabel(id: string): string;
}

export function normalize(s: string | null | undefined): string {
  return (s || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(s: string | null | undefined): string[] {
  return normalize(s)
    .split(/[\s-]+/)
    .filter((t) => t.length >= 2);
}

/** True when the Levenshtein distance between a and b is ≤ 1. */
export function lev1(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (la > lb) i++;
    else if (lb > la) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (la - i) + (lb - j) <= 1;
}

function entryMatches(entry: string, tokens: string[], text: string, strict?: boolean): boolean {
  if (entry.includes(' ')) return (' ' + text + ' ').includes(' ' + entry + (strict ? ' ' : ''));
  for (const t of tokens) {
    if (entry.length <= 3 ? t === entry : t.startsWith(entry)) return true;
    // Typo tolerance for long stems (except "strict" topics where neighbours mean something else).
    if (!strict && entry.length >= 6 && t.length >= entry.length - 1 && lev1(t.slice(0, entry.length), entry))
      return true;
  }
  return false;
}

function wordHit(word: string, list: Iterable<string>): boolean {
  const stem = word.slice(0, Math.max(4, word.length - 2));
  for (const w of list) if (w.startsWith(stem)) return true;
  return false;
}

const byTitle = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title, 'ru');

export function createSearchEngine(config: SearchConfig): SearchEngine {
  const concepts: readonly ConceptDef[] = config.concepts;
  const byId = new Map<string, ConceptDef>(concepts.map((c) => [c.id, c]));
  const stop = config.stopWords instanceof Set ? config.stopWords : new Set(config.stopWords);
  const who = config.who;
  const modAliases = config.modalityAliases;

  const concept = (id: string): ConceptDef => byId.get(id)!;

  function detectConcepts(text: string | null | undefined): string[] {
    const norm = normalize(text);
    const tokens = tokenize(text);
    const found: string[] = [];
    for (const c of concepts) if (c.w.some((e) => entryMatches(e, tokens, norm, c.strict))) found.push(c.id);
    return found;
  }

  function parseQuery(q: string): ParsedQuery {
    const norm = normalize(q);
    const found = detectConcepts(q);
    const age = norm.match(/(\d{1,2})\s*(лет|год)/);
    if (age && +age[1]! < 18 && byId.has('child') && !found.includes('child')) found.push('child');
    // Approximate child age, so preschool techniques are not offered for teenagers and vice versa.
    let childAge: number | null = age && +age[1]! < 18 ? +age[1]! : null;
    if (childAge == null && /подрост|тинейдж/.test(norm)) childAge = 15;
    if (childAge == null && /дошкол|малыш/.test(norm)) childAge = 5;
    const formats = found.map((id) => concept(id).format).filter((f): f is string => Boolean(f));
    let maxMinutes: number | null = null;
    const m = norm.match(/(\d+)\s*(мин|m)/);
    if (m) maxMinutes = parseInt(m[1]!, 10);
    else if (/(быстр|коротк|срочно|экспресс|пара минут|несколько минут)/.test(norm)) maxMinutes = 10;
    const noMaterials = /без материал|ничего нет под рукой|без реквизит/.test(norm);
    // Words already recognised as a concept do not take part in the text search (no double counting).
    const words = tokenize(q).filter(
      (t) => t.length >= 3 && !stop.has(t) && !/^\d+$/.test(t) && !detectConcepts(t).length,
    );
    const padded = ' ' + norm + ' ';
    const modalities = Object.keys(modAliases).filter((key) => modAliases[key]!.some((a) => padded.includes(a)));
    return { norm, concepts: found, formats, maxMinutes, noMaterials, words, childAge, modalities };
  }

  function buildIndex<T extends SearchableTechnique>(techniques: readonly T[]): IndexEntry<T>[] {
    return techniques.map((t) => {
      const titleWords = tokenize(t.title);
      const keyWords = tokenize(t.keywords);
      const bodyWords = tokenize([t.goal, (t.materials || []).join(' '), (t.steps || []).join(' ')].join(' '));
      // Auto tags from the text complement the manual ones (weight 1).
      const tags: Record<string, number> = { ...(t.tags || {}) };
      for (const id of detectConcepts([t.title, t.goal, t.keywords].join(' '))) if (!tags[id]) tags[id] = 1;
      // In user-authored techniques "keywords" is an explicit statement: weight 2.
      if (t.custom) for (const id of detectConcepts(t.keywords || '')) tags[id] = Math.max(tags[id] || 0, 2);
      return { t, titleWords, keyWords, bodyWords: new Set(bodyWords), tags };
    });
  }

  function search<T extends SearchableTechnique>(index: readonly IndexEntry<T>[], query: string): SearchHit<T>[] {
    const q = parseQuery(query);
    if (!q.norm)
      return index
        .map((x) => ({ t: x.t, score: 0, reasons: [] as string[] }))
        .sort((a, b) => byTitle(a.t, b.t));

    const stateConcepts = q.concepts.filter((id) => !concept(id).format && !concept(id).alias);
    const whoSet = new Set(q.concepts.map((id) => concept(id).alias || id).filter((id) => who.includes(id)));
    const out: SearchHit<T>[] = [];
    for (const x of index) {
      let score = 0;
      const reasons: string[] = [];
      for (const id of q.concepts) {
        const c = concept(id);
        const w = c.alias ? (x.tags[c.alias] || 0) * (c.factor ?? 1) : x.tags[id];
        if (!w) continue;
        score += w * (c.format ? 0.8 : c.alias ? 1 : 1.5);
        if (!c.alias && (w >= 2 || !c.format)) reasons.push(c.label);
      }
      let titleHit = false;
      for (const word of q.words) {
        if (wordHit(word, x.titleWords)) {
          score += 2;
          titleHit = true;
        } else if (wordHit(word, x.keyWords)) {
          score += 2;
          titleHit = true;
        } else if (wordHit(word, x.bodyWords)) score += 0.5;
      }
      // A named modality ("арт-терапия", "КПТ") lifts its techniques.
      if (x.t.modality && q.modalities.includes(x.t.modality)) {
        score += 3;
        titleHit = true;
      }
      if (score <= 0) continue;
      // A query about a state: the technique must address at least one state (or hit the title).
      if (stateConcepts.length && !stateConcepts.some((id) => x.tags[id]) && !titleHit) continue;
      // Format given (couple, family, child…): techniques without it go lower.
      const fits = (f: string) => x.t.formats?.includes(f) || (f === 'child' && (x.tags.parenting ?? 0) >= 2);
      if (q.formats.length && !q.formats.some(fits)) score *= 0.45;
      // "Who we work with" given: techniques built for another composition go lower.
      if (
        whoSet.size &&
        who.some((id) => !whoSet.has(id) && (x.tags[id] ?? 0) >= 3) &&
        !who.some((id) => whoSet.has(id) && (x.tags[id] ?? 0) >= 2)
      )
        score *= 0.5;
      if (q.maxMinutes && x.t.duration > q.maxMinutes) score *= 0.5;
      if (q.childAge != null) {
        const r = x.t.title.match(/\((\d+)\s*[–-]\s*(\d+)\s*лет\)/);
        if (r && (q.childAge < +r[1]! - 1 || q.childAge > +r[2]! + 1)) score *= 0.4;
        else if (q.childAge < 11 && /подрост/i.test(x.t.title)) score *= 0.4;
      }
      if (q.noMaterials && x.t.materials?.length) score *= 0.6;
      // Crisis/safety first when risk is mentioned directly.
      if (q.concepts.includes('suicide') && (x.tags.suicide ?? 0) >= 3) score += 10;
      out.push({ t: x.t, score, reasons: [...new Set(reasons)].slice(0, 4) });
    }
    out.sort((a, b) => b.score - a.score || byTitle(a.t, b.t));
    return out;
  }

  return {
    normalize,
    detectConcepts,
    parseQuery,
    buildIndex,
    search,
    conceptLabel: (id) => byId.get(id)?.label || id,
  };
}
