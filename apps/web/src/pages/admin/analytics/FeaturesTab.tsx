import { useMemo, type ReactNode } from 'react';
import type { FeatureUsageRow, ScreenRow } from '@psynote/contracts';
import { DataTable, type Column } from '@/shared/data-ui';
import { HBarList } from '@/shared/charts/BarChart';
import { useAnalyticsFeatures } from '@/entities/admin/api';
import {
  featureArea,
  featureLabel,
  formatDuration,
  pct,
  screenLabel,
  targetLabel,
} from '@/entities/admin/analytics-labels';
import { tx } from '@/shared/i18n';
import { Loading, Section, Trend, usePeriod } from './common';

export default function FeaturesTab(): ReactNode {
  const { range } = usePeriod();
  const { data } = useAnalyticsFeatures(range);
  const areas = useMemo(() => {
    const m = new Map<string, { users: number; events: number }>();
    for (const f of data?.features ?? []) {
      const a = featureArea(f.feature);
      const cur = m.get(a) ?? { users: 0, events: 0 };
      m.set(a, { users: Math.max(cur.users, f.users), events: cur.events + f.events });
    }
    return [...m.entries()].sort((a, b) => b[1].events - a[1].events);
  }, [data]);
  if (!data) return <Loading />;

  const featureColumns: Column<FeatureUsageRow>[] = [
    {
      key: 'feature',
      header: tx('Функция'),
      cell: (f) => <span title={f.feature}>{featureLabel(f.feature)}</span>,
      sortValue: (f) => featureLabel(f.feature),
    },
    {
      key: 'area',
      header: tx('Раздел'),
      cell: (f) => featureArea(f.feature),
      sortValue: (f) => featureArea(f.feature),
    },
    {
      key: 'users',
      header: tx('Пользователей'),
      type: 'number',
      cell: (f) => f.users,
      sortValue: (f) => f.users,
    },
    {
      key: 'share',
      header: tx('Доля активных'),
      type: 'number',
      cell: (f) => pct(f.share),
      sortValue: (f) => f.share,
    },
    {
      key: 'events',
      header: tx('Действий'),
      type: 'number',
      cell: (f) => f.events,
      sortValue: (f) => f.events,
    },
    {
      key: 'trend',
      header: tx('К прошлому периоду'),
      type: 'number',
      cell: (f) => <Trend now={f.users} before={f.prevUsers} />,
      sortValue: (f) => f.users - f.prevUsers,
    },
  ];
  const screenColumns: Column<ScreenRow>[] = [
    {
      key: 'screen',
      header: tx('Экран'),
      cell: (s) => <span title={s.screen}>{screenLabel(s.screen)}</span>,
      sortValue: (s) => s.screen,
    },
    {
      key: 'views',
      header: tx('Просмотров'),
      type: 'number',
      cell: (s) => s.views,
      sortValue: (s) => s.views,
    },
    { key: 'users', header: tx('Людей'), type: 'number', cell: (s) => s.users, sortValue: (s) => s.users },
    {
      key: 'time',
      header: tx('Время на экране (медиана)'),
      type: 'number',
      cell: (s) => formatDuration(s.medianMs),
      sortValue: (s) => s.medianMs,
    },
    {
      key: 'exits',
      header: tx('Уходы с экрана'),
      type: 'number',
      cell: (s) => `${s.exits} · ${pct(s.exitRate)}`,
      sortValue: (s) => s.exitRate,
    },
  ];
  const rare = data.features
    .filter((f) => f.users > 0)
    .slice(-8)
    .reverse();
  return (
    <>
      <Section title={tx('Разделы')} hint={tx('Сколько действий сделано в каждом разделе приложения.')}>
        <HBarList format={String} rows={areas.map(([label, v]) => ({ label, value: v.events }))} />
      </Section>
      <Section
        title={tx('Функции')}
        hint={tx(
          'Каждое успешное сохранение — использование функции. Доля — от пользователей, которые заходили за период.',
        )}
      >
        <DataTable
          columns={featureColumns}
          rows={data.features}
          rowKey={(f) => f.feature}
          empty={tx('Пока нет данных')}
        />
      </Section>
      {rare.length ? (
        <Section
          title={tx('Реже всего используют')}
          hint={tx('Кандидаты на улучшение, подсказку в интерфейсе или удаление.')}
        >
          <HBarList
            format={(v) => `${v} ${tx('польз.')}`}
            rows={rare.map((f) => ({ label: featureLabel(f.feature), value: f.users }))}
          />
        </Section>
      ) : null}
      <Section
        title={tx('Экраны')}
        hint={tx(
          'Уходы — визит закончился на этом экране: высокая доля на рабочем экране может означать затык.',
        )}
      >
        <DataTable
          columns={screenColumns}
          rows={data.screens}
          rowKey={(s) => s.screen}
          empty={tx('Пока нет данных')}
        />
      </Section>
      <Section title={tx('На что нажимают')}>
        <DataTable
          columns={[
            {
              key: 'target',
              header: tx('Элемент'),
              cell: (c) => <span title={c.target}>{targetLabel(c.target)}</span>,
            },
            { key: 'screen', header: tx('Экран'), cell: (c) => screenLabel(c.screen) },
            {
              key: 'count',
              header: tx('Нажатий'),
              type: 'number',
              cell: (c) => c.count,
              sortValue: (c) => c.count,
            },
            {
              key: 'users',
              header: tx('Людей'),
              type: 'number',
              cell: (c) => c.users,
              sortValue: (c) => c.users,
            },
          ]}
          rows={data.clicks}
          rowKey={(c) => `${c.screen}|${c.target}`}
          empty={tx('Пока нет данных')}
        />
      </Section>
    </>
  );
}
