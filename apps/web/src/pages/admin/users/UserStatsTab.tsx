import type { ReactNode } from 'react';
import { Card, Skeleton, StatTile } from '@/shared/ui';
import { useAdminUserStats, useUserAnalytics } from '@/entities/admin/api';
import { featureLabel, formatDuration } from '@/entities/admin/analytics-labels';
import { HBarList } from '@/shared/charts/BarChart';
import { formatMoney } from '@/shared/lib/money';
import { fmtDateTime } from '@/entities/admin/helpers';
import { tx } from '@/shared/i18n';

export function UserStatsTab({ userId }: { userId: string }): ReactNode {
  const { data, isLoading } = useAdminUserStats(userId);
  if (isLoading || !data) return <Skeleton className="rounded-card h-48" />;
  return (
    <>
      <Card className="flex flex-col gap-4 p-6">
        <div>
          <h2 className="text-item font-semibold">{tx('Использование')}</h2>
          <p className="text-meta text-muted-foreground">
            {tx('Только счётчики — содержимое записей зашифровано и здесь не показывается.')}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <StatTile label={tx('Клиентов')} value={data.clients} />
          <StatTile label={tx('В архиве')} value={data.archivedClients} />
          <StatTile label={tx('Сессий всего')} value={data.sessions} />
          <StatTile
            label={tx('Сессий за 30 дней')}
            value={data.sessionsLast30}
            tone={data.sessionsLast30 > 0 ? 'win' : 'default'}
          />
          <StatTile label={tx('Записей дневника')} value={data.diaryEntries} />
          <StatTile label={tx('Авторских техник')} value={data.customTechniques} />
          <StatTile label={tx('Расходов')} value={data.expenses} />
          <StatTile
            label={tx('Последняя активность')}
            value={<span className="text-meta">{fmtDateTime(data.lastActivityAt)}</span>}
          />
        </div>
      </Card>
      <UserActivityCard userId={userId} />
    </>
  );
}

/** How the person uses the app and what they have paid (product analytics). */
function UserActivityCard({ userId }: { userId: string }): ReactNode {
  const { data } = useUserAnalytics(userId);
  if (!data) return <Skeleton className="rounded-card h-40" />;
  const a = data.acquisition;
  const source = a
    ? [a.source ?? a.referrerHost ?? tx('Прямые заходы'), a.medium, a.campaign].filter(Boolean).join(' / ')
    : '—';
  return (
    <Card className="flex flex-col gap-4 p-6">
      <h2 className="text-item font-semibold">{tx('Активность и деньги')}</h2>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <StatTile
          label={tx('Дней с визитами за 30 дней')}
          value={data.last30.activeDays}
          tone={data.last30.activeDays ? 'win' : 'default'}
        />
        <StatTile label={tx('Активное время за 30 дней')} value={formatDuration(data.last30.activeMs)} />
        <StatTile label={tx('Визитов за 30 дней')} value={data.last30.sessions} />
        <StatTile
          label={tx('Последний визит')}
          value={<span className="text-meta">{fmtDateTime(data.lastSeenAt)}</span>}
        />
        <StatTile
          label={tx('Принёс денег (LTV)')}
          value={
            data.revenue.payments ? formatMoney(data.revenue.total, data.revenue.currency ?? undefined) : '—'
          }
          tone={data.revenue.total ? 'win' : 'default'}
        />
        <StatTile label={tx('Оплат')} value={data.revenue.payments} />
        <StatTile
          label={tx('Источник')}
          value={<span className="text-meta">{source}</span>}
          className="md:col-span-2"
        />
      </div>
      {data.topFeatures.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-meta font-semibold">{tx('Чем пользуется чаще всего (30 дней)')}</h3>
          <HBarList
            format={String}
            rows={data.topFeatures.map((f) => ({ label: featureLabel(f.feature), value: f.count }))}
          />
        </div>
      ) : null}
    </Card>
  );
}
