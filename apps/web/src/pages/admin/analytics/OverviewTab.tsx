import type { ReactNode } from 'react';
import { StatTile } from '@/shared/ui';
import { HBarList } from '@/shared/charts/BarChart';
import { useAnalyticsOverview } from '@/entities/admin/api';
import { formatDuration, pct } from '@/entities/admin/analytics-labels';
import { tx } from '@/shared/i18n';
import { DailyBars, Loading, Section, usePeriod } from './common';

export default function OverviewTab(): ReactNode {
  const { range } = usePeriod();
  const { data } = useAnalyticsOverview(range);
  if (!data) return <Loading />;
  const t = data.totals;
  return (
    <>
      <Section title={tx('Активность')} hint={tx('Только пользователи (без админов и режима «войти как»).')}>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <StatTile label={tx('Активных пользователей')} value={t.activeUsers} tone="win" />
          <StatTile label={tx('DAU / MAU (липкость)')} value={pct(t.stickiness)} />
          <StatTile label={tx('WAU · последние 7 дней')} value={t.wau} />
          <StatTile label={tx('MAU · последние 30 дней')} value={t.mau} />
          <StatTile label={tx('Новых пользователей')} value={t.newUsers} />
          <StatTile label={tx('Анонимных посетителей')} value={t.anonymousVisitors} />
          <StatTile label={tx('Визитов')} value={t.sessions} />
          <StatTile label={tx('Визитов на пользователя')} value={t.sessionsPerUser.toFixed(1)} />
        </div>
      </Section>
      <Section
        title={tx('Время в приложении')}
        hint={tx(
          'Активное время: вкладка открыта и человек что-то делает (минута без действий не считается).',
        )}
      >
        <div className="grid grid-cols-2 gap-2 md:grid-cols-2">
          <StatTile label={tx('Средний визит')} value={formatDuration(t.avgSessionMs)} />
          <StatTile
            label={tx('В среднем за день на пользователя')}
            value={formatDuration(t.avgDailyActiveMs)}
          />
        </div>
        <DailyBars
          label={tx('Активное время на пользователя по дням')}
          data={data.daily.map((d) => ({ date: d.date, value: d.activeMs }))}
          format={formatDuration}
        />
      </Section>
      <Section title={tx('Активные пользователи по дням (DAU)')}>
        <DailyBars label={tx('DAU по дням')} data={data.daily.map((d) => ({ date: d.date, value: d.dau }))} />
      </Section>
      <Section title={tx('Новые пользователи по дням')}>
        <DailyBars
          label={tx('Регистрации по дням')}
          data={data.daily.map((d) => ({ date: d.date, value: d.newUsers }))}
        />
      </Section>
      <Section title={tx('Устройства')}>
        <HBarList
          format={String}
          rows={data.devices.map((d) => ({
            label: `${d.device === 'mobile' ? tx('Телефон') : tx('Компьютер')} · ${d.displayMode === 'standalone' ? tx('установлено (PWA)') : tx('в браузере')} — ${d.users} ${tx('польз.')}`,
            value: d.sessions,
          }))}
        />
      </Section>
    </>
  );
}
