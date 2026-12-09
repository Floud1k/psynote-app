import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, useLocation, useParams } from 'react-router';
import { PageHeader } from '@/shared/data-ui';
import { AdminTabsLayout } from '@/widgets/admin/AdminTabs';
import { tx } from '@/shared/i18n';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';
import { Loading, PeriodPicker } from './common';

const TABS = {
  overview: lazy(() => import('./OverviewTab')),
  features: lazy(() => import('./FeaturesTab')),
  friction: lazy(() => import('./FrictionTab')),
  funnel: lazy(() => import('./FunnelTab')),
  revenue: lazy(() => import('./RevenueTab')),
  channels: lazy(() => import('./ChannelsTab')),
} as const;
type Tab = keyof typeof TABS;

/** Product, marketing and revenue analytics (first-party: nothing leaves our database). */
export default function AnalyticsPage(): ReactNode {
  const { tab } = useParams();
  const keep = useLocation().search;
  if (!tab || !(tab in TABS)) return <Navigate to="/admin/analytics/overview" replace />;
  const Body = TABS[tab as Tab];
  return (
    <AdminPage>
      <PageHeader
        title={tx('Аналитика')}
        breadcrumbs={[ADMIN_CRUMB]}
        description={tx(
          'Как пользуются приложением: активность, функции, затыки, удержание, деньги и каналы привлечения.',
        )}
        actions={tab === 'revenue' ? undefined : <PeriodPicker />}
      />
      <AdminTabsLayout
        label={tx('Разделы аналитики')}
        tabs={[
          { to: `/admin/analytics/overview${keep}`, label: tx('Обзор') },
          { to: `/admin/analytics/features${keep}`, label: tx('Функции и экраны') },
          { to: `/admin/analytics/friction${keep}`, label: tx('Затыки') },
          { to: `/admin/analytics/funnel${keep}`, label: tx('Воронка и удержание') },
          { to: `/admin/analytics/revenue${keep}`, label: tx('Деньги и LTV') },
          { to: `/admin/analytics/channels${keep}`, label: tx('Каналы и реклама') },
        ]}
      >
        <div className="flex flex-col gap-4">
          <Suspense fallback={<Loading />}>
            <Body />
          </Suspense>
        </div>
      </AdminTabsLayout>
    </AdminPage>
  );
}
