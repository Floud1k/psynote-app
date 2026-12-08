import { describe, expect, it } from 'vitest';
import type { AdminTechnique } from '@psynote/contracts';
import { auditQuery } from './audit/AuditPage';
import { cleanDraft } from './catalog/TechniqueFormPage';
import { filterTechniques } from './catalog/TechniquesPage';
import { draftToPlan, planToDraft } from './plans/PlansPage';
import { barLayout } from './stats/StatsPage';
import { compactJson, actionLabel } from '@/widgets/admin/AuditTable';

describe('plan form', () => {
  it('round-trips a plan through the draft', () => {
    const plan = {
      key: 'half',
      title: '6 месяцев',
      months: 6,
      priceMinor: 5050,
      currency: 'BYN',
      active: true,
      sort: 2,
    };
    const d = planToDraft(plan);
    expect(d.price).toBe('50,50');
    expect(draftToPlan(d)).toEqual({ plan });
  });
  it('reports a bad price and bad key', () => {
    expect(draftToPlan({ ...planToDraft(null), key: 'x1', title: 't', price: 'дорого' })).toEqual({
      errors: { price: expect.any(String) },
    });
    const r = draftToPlan({ ...planToDraft(null), key: 'Bad Key', title: 't', price: '10' });
    expect('errors' in r && r.errors.key).toBeTruthy();
  });
});

describe('audit filters', () => {
  it('builds the query without empty fields', () => {
    expect(
      auditQuery({ action: ' admin.user ', targetType: '', targetId: '', from: '2026-12-01', to: '' }, 1, 50),
    ).toEqual({
      page: 1,
      pageSize: 50,
      action: 'admin.user',
      from: '2026-12-01',
    });
  });
  it('labels actions and compacts meta', () => {
    expect(actionLabel('admin.user.block')).toBe('Блокировка');
    expect(actionLabel('custom.thing')).toBe('custom.thing');
    expect(compactJson({})).toBe('');
    expect(compactJson({ planKey: 'year' })).toBe('{"planKey":"year"}');
  });
});

describe('catalog', () => {
  const t = (over: Partial<AdminTechnique>): AdminTechnique => ({
    id: '1',
    slug: 'a',
    title: 'Дыхание',
    modality: 'body',
    formats: [],
    durationMin: 5,
    goal: '',
    materials: [],
    steps: [],
    reflection: [],
    limits: [],
    keywords: 'паника',
    status: 'published',
    tags: {},
    version: 1,
    updatedAt: '',
    ...over,
  });
  it('filters techniques by text, modality and status', () => {
    const list = [
      t({}),
      t({ id: '2', slug: 'b', title: 'Рисунок', modality: 'art', status: 'draft', keywords: '' }),
    ];
    expect(filterTechniques(list, 'пани', '', '').map((x) => x.id)).toEqual(['1']);
    expect(filterTechniques(list, '', 'art', '').map((x) => x.id)).toEqual(['2']);
    expect(filterTechniques(list, '', '', 'draft').map((x) => x.id)).toEqual(['2']);
    expect(filterTechniques(list, 'b', '', '').map((x) => x.id)).toEqual(['2']);
  });
  it('cleans empty lines and parses duration', () => {
    const out = cleanDraft({
      slug: 's',
      title: 't',
      modality: null,
      formats: [],
      durationMin: '20',
      goal: '',
      materials: [' ', 'бумага'],
      steps: ['шаг', ''],
      reflection: [],
      limits: [],
      keywords: '',
      status: 'draft',
      tags: {},
    }) as { durationMin: number; materials: string[]; steps: string[] };
    expect(out.durationMin).toBe(20);
    expect(out.materials).toEqual(['бумага']);
    expect(out.steps).toEqual(['шаг']);
  });
});

describe('stats chart', () => {
  it('scales bars to the max value', () => {
    expect(barLayout([0, 5, 10], 100)).toEqual([
      { h: 0, y: 100 },
      { h: 50, y: 50 },
      { h: 100, y: 0 },
    ]);
    expect(barLayout([0, 0], 10)).toEqual([
      { h: 0, y: 10 },
      { h: 0, y: 10 },
    ]);
  });
});
