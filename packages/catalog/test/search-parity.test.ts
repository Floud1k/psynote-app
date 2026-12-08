import { describe, expect, it } from 'vitest';
import { CONCEPTS, TECHNIQUES, createSearchEngine, defaultSearchConfig } from '../src/index.js';

/* The legacy engine is plain JS; load it untyped. */
const legacySearchPath = '../legacy-src/search.js';
const legacyDataPath = '../legacy-src/data.js';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const legacy: any = await import(/* @vite-ignore */ legacySearchPath);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const legacyData: any = await import(/* @vite-ignore */ legacyDataPath);

const engine = createSearchEngine(defaultSearchConfig());

export const QUERIES = [
  '',
  'Клиентка в остром стрессе, плачет',
  'Семейная пара, конфликт из-за денег',
  'РПП, срыв, чувство вины',
  'Панические атаки',
  'Утрата близкого',
  'Подросток, гнев',
  'Выгорание',
  'Первая встреча с ребёнком',
  'Узнала об измене',
  'Муж пьёт',
  'Метафорические карты',
  'паническая атака 5 минут',
  'быстро успокоиться',
  'тревога без материалов',
  'ребенок 6 лет страхи',
  'ребёнок 14 лет агрессия',
  'дошкольник истерики',
  'подросток самоповреждение',
  'не хочу жить',
  'суицидальные мысли',
  'горе умер отец',
  'конфликт с мамой',
  'сын не слушается',
  'КПТ тревога',
  'арт-терапия',
  'арт терапия травма',
  'гештальт',
  'ДБТ эмоции',
  'майндфулнесс',
  'сказкотерапия для детей',
  'игровая терапия',
  'нарративная практика',
  'схема-терапия внутренний критик',
  'мотивационное интервьюирование алкоголь',
  'ревность',
  'изменения в жизни',
  'изменил жене',
  'развод опека',
  'беременность тревога',
  'пожилой человек одиночество',
  'онкология диагноз',
  'социофобия выступление',
  'прокрастинация дедлайны',
  'перфекционизм',
  'бессонница кошмары',
  'психосоматика головная боль',
  'не понимает что чувствует',
  'ресурсы стабилизация',
  'выбор работы сомневается',
  'смысл жизни',
  'окр ритуалы',
  'созависимость муж пьет',
  'зависимость тяга',
  'образ тела зеркало',
  'панниеские атки',
  'тревжность',
  'выгорене',
  'группа тренинг знакомство',
  'онлайн сессия тревога',
  'пара ссоры общение',
  'границы не может отказать',
  'самооценка неуверенность',
  'стыд',
  'вина после смерти',
  'диссоциация замирание',
  'флешбэки после аварии',
  'завершение терапии',
  'первая сессия контакт',
  'кто я идентичность',
  'родительство воспитание',
  'деньги долги ссоры',
  'семья переезд',
  'травма насилие 10 минут',
  'дыхание',
  'письмо',
  'карты',
  'рисунок семьи',
  'экспресс техника',
  'клиент молчит',
  'ребенок 3 года',
  'терапия принятия ценности',
];

describe('search parity with the legacy engine', () => {
  const legacyIndex = legacy.buildIndex(legacyData.TECHNIQUES);
  const index = engine.buildIndex(TECHNIQUES);

  it('uses the same seed data and vocabulary', () => {
    expect(TECHNIQUES).toEqual(legacyData.TECHNIQUES);
    expect(CONCEPTS).toEqual(legacy.CONCEPTS);
    expect(TECHNIQUES).toHaveLength(149);
  });

  it.each(QUERIES)('query %j ranks identically', (q) => {
    const a = legacy.search(legacyIndex, q) as { t: { id: string }; score: number; reasons: string[] }[];
    const b = engine.search(index, q);
    expect(b.map((x) => x.t.id)).toEqual(a.map((x) => x.t.id));
    expect(b.map((x) => x.reasons)).toEqual(a.map((x) => x.reasons));
    b.forEach((x, i) => expect(x.score).toBeCloseTo(a[i]!.score, 10));
  });

  it.each(QUERIES)('parseQuery %j matches', (q) => {
    expect(engine.parseQuery(q)).toEqual(legacy.parseQuery(q));
  });

  it('indexes custom techniques like the legacy engine', () => {
    const custom = [
      {
        id: 'my-1',
        title: 'Моя техника',
        modality: 'cbt',
        formats: ['individual'],
        duration: 10,
        goal: 'Снизить тревогу',
        materials: [],
        steps: ['шаг'],
        keywords: 'панические атаки, бессонница',
        custom: true,
      },
    ];
    const a = legacy.buildIndex(custom)[0];
    const b = engine.buildIndex(custom)[0]!;
    expect(b.tags).toEqual(a.tags);
    expect(engine.conceptLabel('panic')).toBe(legacy.conceptLabel('panic'));
    expect(engine.conceptLabel('nope')).toBe('nope');
  });
});
