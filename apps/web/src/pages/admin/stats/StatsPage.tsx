import type { ReactNode } from 'react';
import { Card, Skeleton, StatTile } from '@/shared/ui';
import { PageHeader } from '@/shared/data-ui';
import { useOverview } from '@/entities/admin/api';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';

/** Bar geometry for the registrations chart (pure, for tests). */
export function barLayout(values: number[], height: number): { h: number; y: number }[] {
  const max = Math.max(1, ...values);
  return values.map((v) => {
    const h = Math.round((v / max) * height);
    return { h, y: height - h };
  });
}

function RegistrationsChart({ data }: { data: { date: string; count: number }[] }): ReactNode {
  const H = 140;
  const bw = 14;
  const gap = 6;
  const bars = barLayout(data.map((d) => d.count), H);
  const width = Math.max(1, data.length) * (bw + gap);
  if (!data.length) return <p className="text-meta text-muted-foreground">Регистраций за период нет.</p>;
  return (
    <div className="overflow-x-auto">
      <svg width={width} height={H + 22} role="img" aria-label="Регистрации по дням" className="text-cta">
        {data.map((d, i) => (
          <g key={d.date}>
            <title>{`${d.date}: ${d.count}`}</title>
            <rect x={i * (bw + gap)} y={bars[i]!.y} width={bw} height={Math.max(bars[i]!.h, d.count ? 2 : 0)} rx={4} fill="currentColor" opacity={0.85} />
            {i % 5 === 0 ? (
              <text x={i * (bw + gap) + bw / 2} y={H + 16} textAnchor="middle" className="fill-muted-foreground" fontSize={10}>
                {d.date.slice(8, 10)}.{d.date.slice(5, 7)}
              </text>
            ) : null}
          </g>
        ))}
        <line x1={0} x2={width} y1={H + 0.5} y2={H + 0.5} className="stroke-line" />
      </svg>
    </div>
  );
}

export default function StatsPage(): ReactNode {
  const { data, isLoading } = useOverview();
  return (
    <AdminPage>
      <PageHeader title="Статистика" breadcrumbs={[ADMIN_CRUMB]} />
      {isLoading || !data ? (
        <Skeleton className="rounded-card h-96" />
      ) : (
        <>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-item font-semibold">Пользователи</h2>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
              <StatTile label="Всего" value={data.users.total} />
              <StatTile label="Активных" value={data.users.active} tone="win" />
              <StatTile label="Заблокировано" value={data.users.blocked} />
              <StatTile label="Администраторов" value={data.users.admins} />
              <StatTile label="Новых за 30 дней" value={data.users.newLast30} />
            </div>
          </Card>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-item font-semibold">Подписки</h2>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <StatTile label="Пробный период" value={data.subscriptions.trial} />
              <StatTile label="Активны" value={data.subscriptions.active} tone="win" />
              <StatTile label="Заканчиваются" value={data.subscriptions.expiring} />
              <StatTile label="Истекли" value={data.subscriptions.expired} />
            </div>
          </Card>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-item font-semibold">Данные</h2>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <StatTile label="Клиентов" value={data.data.clients} />
              <StatTile label="Сессий" value={data.data.sessions} />
              <StatTile label="Техник в каталоге" value={data.data.techniques} />
              <StatTile label="Авторских техник" value={data.data.customTechniques} />
            </div>
          </Card>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-item font-semibold">Регистрации</h2>
            <RegistrationsChart data={data.registrations} />
          </Card>
        </>
      )}
    </AdminPage>
  );
}
