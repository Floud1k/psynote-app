import { describe, expect, it } from 'vitest';
import {
  createSearchEngine,
  defaultSearchConfig,
  inTimeBucket,
  lev1,
  normalize,
  tokenize,
  type ConceptDef,
} from '../src/index.js';

describe('text helpers', () => {
  it('normalizes ё, punctuation and spaces', () => {
    expect(normalize('  Ёжик, «тревога»!  ')).toBe('ежик тревога');
    expect(normalize(undefined)).toBe('');
  });
  it('tokenizes by spaces and hyphens, dropping 1-char tokens', () => {
    expect(tokenize('арт-терапия и я')).toEqual(['арт', 'терапия']);
  });
  it('lev1 detects distance ≤ 1', () => {
    expect(lev1('тревога', 'тревога')).toBe(true);
    expect(lev1('тревога', 'тревоги')).toBe(true);
    expect(lev1('тревога', 'тревгоа')).toBe(false);
    expect(lev1('тревога', 'тревог')).toBe(true);
    expect(lev1('тревог', 'тревога')).toBe(true);
    expect(lev1('ab', 'abcd')).toBe(false);
  });
});

describe('configurable vocabulary', () => {
  const concepts: ConceptDef[] = [
    { id: 'cats', label: 'кошки', w: ['кошк', 'кот'] },
    { id: 'pair', label: 'пара', format: 'couple', w: ['пара'] },
  ];
  const engine = createSearchEngine({
    concepts,
    modalityAliases: { zoo: ['зоотерап'] },
    stopWords: new Set(['про']),
    who: ['pair'],
  });
  const index = engine.buildIndex([
    { id: 'a', title: 'Про кошек', modality: 'zoo', formats: ['individual'], duration: 5, tags: { cats: 3 } },
    { id: 'b', title: 'Собаки', modality: null, formats: ['couple'], duration: 40, materials: ['мяч'] },
  ]);

  it('uses injected concepts and aliases', () => {
    expect(engine.detectConcepts('мой кот')).toEqual(['cats']);
    expect(engine.parseQuery('зоотерапия').modalities).toEqual(['zoo']);
    const hits = engine.search(index, 'кошки');
    expect(hits.map((h) => h.t.id)).toEqual(['a']);
    expect(hits[0]!.reasons).toEqual(['кошки']);
  });

  it('returns all techniques alphabetically for an empty query', () => {
    expect(engine.search(index, '   ').map((h) => h.t.id)).toEqual(['a', 'b']);
  });

  it('applies the time and materials penalties', () => {
    const [hit] = engine.search(index, 'собаки 10 минут без материалов');
    expect(hit!.t.id).toBe('b');
    expect(hit!.score).toBeCloseTo(2 * 0.5 * 0.6);
  });

  it('works with the default config built from seeds', () => {
    const cfg = defaultSearchConfig();
    expect(cfg.modalityAliases.cbt).toContain(' кпт ');
    expect(cfg.modalityAliases.cbt![0]).toBe(' кпт ');
  });
});

describe('time buckets', () => {
  it('classifies durations', () => {
    expect(inTimeBucket('t5', 5)).toBe(true);
    expect(inTimeBucket('t15', 20)).toBe(false);
    expect(inTimeBucket('t60', 45)).toBe(true);
    expect(inTimeBucket('t60', 30)).toBe(false);
    expect(inTimeBucket('unknown', 30)).toBe(true);
  });
});
