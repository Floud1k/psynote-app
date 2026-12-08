import type { ReactNode } from 'react';
import { Card, Skeleton, StatTile } from '@/shared/ui';
import { useAdminUserStats } from '@/entities/admin/api';
import { fmtDateTime } from '@/entities/admin/helpers';
import { tx } from '@/shared/i18n';

export function UserStatsTab({ userId }: { userId: string }): ReactNode {
  const { data, isLoading } = useAdminUserStats(userId);
  if (isLoading || !data) return <Skeleton className="rounded-card h-48" />;
  return (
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
  );
}
