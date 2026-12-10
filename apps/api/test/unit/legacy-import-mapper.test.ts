import { readFileSync } from 'node:fs';
import { TECHNIQUES } from '@psynote/catalog';
import { describe, expect, it } from 'vitest';
import { mapLegacyBackup } from '../../src/contexts/portability/application/legacy-import.mapper.js';
import { asOwnerId } from '../../src/shared-kernel/domain/ids.js';

const fixture = (n: string) => readFileSync(new URL(`../../../../packages/legacy/fixtures/${n}`, import.meta.url), 'utf8');
let seq = 0;
const plan = mapLegacyBackup(
  {
    data: JSON.parse(fixture('psy-data.full.json')),
    ter: fixture('podrukoy.v1.json'),
    theme: 'mint',
    savedAt: '2026-12-08T09:00:00.000Z',
  },
  {
    ownerId: asOwnerId('0190a5b8-7c1e-7000-8000-00000000000a'),
    now: new Date('2026-12-08T09:00:00Z'),
    newId: () => `00000000-0000-7000-8000-${String(++seq).padStart(12, '0')}`,
    baseSlugs: new Set(TECHNIQUES.map((t) => t.id)),
  },
);

describe('legacy import mapper', () => {
  it('counts everything it maps', () => {
    expect(plan.counts).toEqual({
      clients: 3,
      sessions: 8,
      series: 1,
      services: 2,
      notes: 2,
      goals: 1,
      scales: 2,
      packages: 1,
      expenses: 3,
      supervision: 1,
      supervisionTopics: 2,
      diary: 2,
      dayNotes: 1,
      householdExpenses: 2,
      vacations: 1,
      favorites: 2,
      techniqueNotes: 2,
      customTechniques: 1,
      overrides: 1,
    });
  });

  it('maps clients with prior history, archive and enums', () => {
    const [anna, boris, vera] = plan.clients.map((c) => c.snapshot());
    expect(anna).toMatchObject({ name: 'Анна Тестовая', mode: 'online', request: 'тревога, панические атаки', legacyRef: 'c:1' });
    expect(anna!.priorHistory).toEqual({ count: 3, receivedMinor: 24000, debtMinor: 8000, last: ['знакомство', 'тревога'] });
    expect(anna!.packages[0]).toMatchObject({ sessionsCount: 4, priceMinor: 28050, purchasedOn: '2026-11-21' });
    expect(boris).toMatchObject({ mode: 'offline', legacyRef: 'c:n101' });
    expect(vera!.archive).toEqual({ date: '2026-10-01', reason: 'goal_reached', summary: 'Работа завершена успешно' });
    expect(plan.notes.map((n) => n.date)).toEqual(['2026-11-20', '2026-11-25']);
  });

  it('maps sessions, statuses, packages, goal marks and techniques', () => {
    const byRef = new Map(plan.sessions.map((s) => [s.snapshot().legacyRef, s.snapshot()]));
    const s101 = byRef.get('s:101')!;
    expect(s101).toMatchObject({ priceMinor: 8000, paid: true, serviceName: 'Консультация', load: 3 });
    expect(s101.note).toEqual({ did: 'дыхание', obs: '', hw: 'дневник тревоги', plan: 'КПТ' });
    expect(s101.techniques).toEqual([
      { slug: 'grounding-54321', title: 'Заземление', rating: 2 },
      { slug: 'my-abc12', title: 'Моя техника', rating: null },
    ]);
    expect(Object.values(s101.goalMarks)).toEqual([1]);
    expect(byRef.get('s:102')).toMatchObject({ paid: true, paymentMethod: 'card' });
    expect(byRef.get('s:102')!.packageId).toBe(plan.clients[0]!.packages[0]!.id);
    expect(byRef.get('s:103')!.status).toBe('cancelled');
    expect(byRef.get('s:105')).toMatchObject({ date: '2026-12-10', priceMinor: 7550, durationMin: 90, mode: 'offline', serviceName: 'Первичная' });
    expect(byRef.get('s:106')!.status).toBe('no_show');
    expect(byRef.get('s:107')!.noPackage).toBe(true);
    expect(byRef.has('s:108')).toBe(false); // unknown client
  });

  it('rebuilds the weekly series from the latest repeated occurrence', () => {
    const series = plan.series[0]!.snapshot();
    expect(series).toMatchObject({ anchorDate: '2026-12-11', startTime: '10:00', materializedUntil: '2026-12-11', active: true });
    const linked = plan.sessions.filter((s) => s.seriesId === series.id).map((s) => s.date);
    expect(linked).toEqual(['2026-11-20', '2026-11-27', '2026-12-04', '2026-12-11']);
  });

  it('maps schedule, finance, journal and settings', () => {
    expect(plan.workSettings).toEqual({
      workDays: [1, 2, 3, 4, 5],
      defaultDurationMin: 50,
      slots: ['10:00', '11:30', '15:30', '18:30'],
      vacations: [{ from: '2026-12-28', to: '2027-01-04' }],
    });
    expect(plan.services.map((s) => s.name)).toEqual(['Консультация', 'Первичная']);
    expect(plan.tax).toEqual({ rate: 5.5, base: 'profit' });
    expect(plan.expenses.map((e) => `${e.period}:${e.name}:${e.amountMinor}`)).toEqual([
      '2026-11:Аренда:15000',
      '2026-11:Супервизия:6000',
      '2026-10:Реклама:2050',
    ]);
    expect(plan.household.map((h) => h.category)).toEqual(['food', 'other']);
    expect(plan.householdBudgetMinor).toBe(50000);
    expect(plan.supervision[0]).toMatchObject({ type: 'sup', hours: 1.5, costMinor: 6000, text: 'разбор случая' });
    expect(plan.topics[0]!.clientId).toBe(plan.clients[0]!.id);
    expect(plan.topics[1]!.clientId).toBeNull();
    expect(plan.diary.map((d) => d.tag)).toEqual(['feelings', null]);
    expect(plan.crisisPlan).toBe('Позвонить супервизору');
    expect(plan.settings).toEqual({ homeMode: false, theme: 'light' });
  });

  it('maps the techniques library and reports what was dropped', () => {
    expect(plan.customs[0]).toMatchObject({ slug: 'my-abc12', fields: { title: 'Моя техника «Облака»', durationMin: 10 } });
    expect(plan.overrides).toEqual([
      expect.objectContaining({ slug: 'breath-long-exhale', fields: expect.objectContaining({ durationMin: 7, materials: [] }) }),
    ]);
    expect(plan.favorites).toEqual(['grounding-54321', 'my-abc12']);
    expect(plan.recents).toEqual(['grounding-54321', 'breath-long-exhale']);
    expect(plan.warnings).toEqual(
      expect.arrayContaining([
        'Пропущена запись 108: клиент не найден',
        'Пропущены отметки по удалённым целям',
        'Часть избранного не найдена в каталоге',
        'Личные расходы с неизвестной категорией отнесены к «Другое»',
        'Записи дневника с неизвестным тегом импортированы без тега',
      ]),
    );
  });

  it('survives an empty or broken payload', () => {
    const empty = mapLegacyBackup(
      { data: { clients: [{ id: 5 }], sessions: [{ id: 1, cid: 5 }], exp: { bad: [{ name: 'x' }] } } as never },
      { ownerId: asOwnerId('o'), now: new Date(), newId: () => crypto.randomUUID(), baseSlugs: new Set() },
    );
    expect(empty.counts.clients).toBe(0);
    expect(empty.warnings.length).toBeGreaterThan(0);
    expect(empty.workSettings).toBeNull();
  });
});
