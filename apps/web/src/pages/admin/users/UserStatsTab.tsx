import type { ReactNode } from 'react';
import { Card, Skeleton, StatTile } from '@/shared/ui';
import { useAdminUserStats } from '@/entities/admin/api';
import { fmtDateTime } from '@/entities/admin/helpers';

export function UserStatsTab({ userId }: { userId: string }): ReactNode {
  const { data, isLoading } = useAdminUserStats(userId);
  if (isLoading || !data) return <Skeleton className="rounded-card h-48" />;
  return (
    <Card className="flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-item font-semibold">Использование</h2>
        <p className="text-meta text-muted-foreground">Только счётчики — содержимое записей зашифровано и здесь не показывается.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <StatTile label="Клиентов" value={data.clients} />
        <StatTile label="В архиве" value={data.archivedClients} />
        <StatTile label="Сессий всего" value={data.sessions} />
        <StatTile label="Сессий за 30 дней" value={data.sessionsLast30} tone={data.sessionsLast30 > 0 ? 'win' : 'default'} />
        <StatTile label="Записей дневника" value={data.diaryEntries} />
        <StatTile label="Авторских техник" value={data.customTechniques} />
        <StatTile label="Расходов" value={data.expenses} />
        <StatTile label="Последняя активность" value={<span className="text-meta">{fmtDateTime(data.lastActivityAt)}</span>} />
      </div>
    </Card>
  );
}
