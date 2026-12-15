import { describe, expect, it } from 'vitest';
import {
  activeFilterCount,
  clientText,
  mergePicked,
  sourceBadge,
  techniqueFacets,
  techniqueParams,
  toLines,
} from './lib';

describe('technique query params', () => {
  it('drops empty values and the default source', () => {
    expect(
      techniqueParams({ q: '  паника ', modality: null, format: 'child', time: '', source: 'all' }),
    ).toEqual({ q: 'паника', format: 'child' });
    expect(techniqueParams({ source: 'favorites' })).toEqual({ source: 'favorites' });
    expect(activeFilterCount({ q: 'x', modality: 'art', time: 't5' })).toBe(2);
  });
});

describe('technique facets', () => {
  const found = [
    { modality: 'cbt', formats: ['individual'], durationMin: 5 },
    { modality: 'art', formats: ['individual', 'group'], durationMin: 30 },
    { modality: null, formats: ['child'], durationMin: 45 },
  ];
  const keys = ['cbt', 'art', 'gestalt'];
  const formats = ['individual', 'group', 'child', 'couple'];
  const times = ['t5', 't15', 't30', 't60'];

  it('offers only what the query found', () => {
    const f = techniqueFacets(found, {});
    expect(keys.filter(f.modality)).toEqual(['cbt', 'art']);
    expect(formats.filter(f.format)).toEqual(['individual', 'group', 'child']);
    expect(times.filter(f.time)).toEqual(times);
  });

  it('narrows each filter by the other two, not by itself', () => {
    const f = techniqueFacets(found, { modality: 'art' });
    expect(keys.filter(f.modality)).toEqual(['cbt', 'art']);
    expect(formats.filter(f.format)).toEqual(['individual', 'group']);
    expect(times.filter(f.time)).toEqual(['t30']);
  });

  it('keeps the picked value even when the query no longer finds it', () => {
    const f = techniqueFacets(found, { modality: 'gestalt' });
    expect(f.modality('gestalt')).toBe(true);
    expect(formats.filter(f.format)).toEqual([]);
  });
});

describe('client share text', () => {
  it('matches the legacy layout without limits/reflection', () => {
    expect(
      clientText({ title: 'Дыхание', goal: 'Успокоиться', materials: ['стул'], steps: ['Вдох', 'Выдох'] }),
    ).toBe('Дыхание\n\nЗачем: Успокоиться\nПонадобится: стул\n\nКак выполнять:\n1. Вдох\n2. Выдох');
    expect(clientText({ title: 'T', goal: 'G', materials: [], steps: [] })).toBe('T\n\nЗачем: G');
  });
});

describe('pick mode', () => {
  it('adds a technique once with no rating', () => {
    const existing = [{ slug: 'a', title: 'A', rating: 2 as const }];
    expect(mergePicked(existing, { slug: 'b', title: 'B' })).toEqual([
      ...existing,
      { slug: 'b', title: 'B', rating: null },
    ]);
    expect(mergePicked(existing, { slug: 'a', title: 'A again' })).toBe(existing);
  });
});

describe('helpers', () => {
  it('labels sources and splits lines', () => {
    expect(sourceBadge({ source: 'custom', overridden: false })).toBe('Своя');
    expect(sourceBadge({ source: 'base', overridden: true })).toBe('Изменена');
    expect(sourceBadge({ source: 'base', overridden: false })).toBeNull();
    expect(toLines(' a \n\n b\n')).toEqual(['a', 'b']);
  });
});
