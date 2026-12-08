import type { ReactNode } from 'react';
import { Card, Skeleton, StatTile } from '@/shared/ui';
import { PageHeader } from '@/shared/data-ui';
import { useOverview } from '@/entities/admin/api';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';
import { tx } from '@/shared/i18n';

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
  const bars = barLayout(
    data.map((d) => d.count),
    H,
  );
  const width = Math.max(1, data.length) * (bw + gap);
  if (!data.length)
    return <p className="text-meta text-muted-foreground">{tx('Регистраций за период нет.')}</p>;
  return (
    <div className="overflow-x-auto">
      <svg
        width={width}
        height={H + 22}
        role="img"
        aria-label={tx('Регистрации по дням')}
        className="text-cta"
      >
        {data.map((d, i) => (
          <g key={d.date}>
            <title>{`${d.date}: ${d.count}`}</title>
            <rect
              x={i * (bw + gap)}
              y={bars[i]!.y}
              width={bw}
              height={Math.max(bars[i]!.h, d.count ? 2 : 0)}
              rx={4}
              fill="currentColor"
              opacity={0.85}
            />
            {i % 5 === 0 ? (
              <text
                x={i * (bw + gap) + bw / 2}
                y={H + 16}
                textAnchor="middle"
                className="fill-muted-foreground"
                fontSize={10}
              >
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
      <PageHeader title={tx('Статистика')} breadcrumbs={[ADMIN_CRUMB]} />
      {isLoading || !data ? (
        <Skeleton className="rounded-card h-96" />
      ) : (
        <>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-item font-semibold">{tx('Пользователи')}</h2>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
              <StatTile label={tx('Всего')} value={data.users.total} />
              <StatTile label={tx('Активных')} value={data.users.active} tone="win" />
              <StatTile label={tx('Заблокировано')} value={data.users.blocked} />
              <StatTile label={tx('Администраторов')} value={data.users.admins} />
              <StatTile label={tx('Новых за 30 дней')} value={data.users.newLast30} />
            </div>
          </Card>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-item font-semibold">{tx('Подписки')}</h2>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <StatTile label={tx('Пробный период')} value={data.subscriptions.trial} />
              <StatTile label={tx('Активны')} value={data.subscriptions.active} tone="win" />
              <StatTile label={tx('Заканчиваются')} value={data.subscriptions.expiring} />
              <StatTile label={tx('Истекли')} value={data.subscriptions.expired} />
            </div>
          </Card>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-item font-semibold">{tx('Данные')}</h2>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              <StatTile label={tx('Клиентов')} value={data.data.clients} />
              <StatTile label={tx('Сессий')} value={data.data.sessions} />
              <StatTile label={tx('Техник в каталоге')} value={data.data.techniques} />
              <StatTile label={tx('Авторских техник')} value={data.data.customTechniques} />
            </div>
          </Card>
          <Card className="flex flex-col gap-3 p-6">
            <h2 className="text-item font-semibold">{tx('Регистрации')}</h2>
            <RegistrationsChart data={data.registrations} />
          </Card>
        </>
      )}
    </AdminPage>
  );
}
