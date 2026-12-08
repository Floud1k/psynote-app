import type { ReactNode } from 'react';
import { Route, Routes, useParams } from 'react-router';
import { EmptyState, Skeleton } from '@/shared/ui';
import { PageHeader } from '@/shared/data-ui';
import { useAdminUser } from '@/entities/admin/api';
import { AdminTabsLayout } from '@/widgets/admin/AdminTabs';
import { RoleBadge, StatusBadge } from '@/widgets/admin/badges';
import { AdminPage } from '../AdminPage';
import { UserAuditTab } from './UserAuditTab';
import { UserProfileTab } from './UserProfileTab';
import { UserStatsTab } from './UserStatsTab';
import { UserSubscriptionTab } from './UserSubscriptionTab';

export default function UserCardPage(): ReactNode {
  const { id = '' } = useParams();
  const { data: user, isLoading, error } = useAdminUser(id);
  const base = `/admin/users/${id}`;

  if (isLoading) return <Skeleton className="rounded-card h-[40rem]" />;
  if (error || !user)
    return (
      <AdminPage>
        <PageHeader title="Пользователь" back={{ to: '/admin/users', label: 'Пользователи' }} />
        <div className="bg-paper rounded-card shadow-paper p-6">
          <EmptyState title="Пользователь не найден" description="Возможно, он был удалён." />
        </div>
      </AdminPage>
    );

  return (
    <AdminPage>
      <PageHeader
        title={user.name}
        meta={
          <span className="inline-flex items-center gap-2">
            {user.email} <RoleBadge role={user.role} /> <StatusBadge status={user.status} />
          </span>
        }
        back={{ to: '/admin/users', label: 'Пользователи' }}
      />
      <AdminTabsLayout
        label="Разделы карточки"
        tabs={[
          { to: base, label: 'Профиль' },
          { to: `${base}/subscription`, label: 'Подписка' },
          { to: `${base}/stats`, label: 'Статистика' },
          { to: `${base}/audit`, label: 'Аудит' },
        ]}
      >
        <Routes>
          <Route index element={<UserProfileTab user={user} />} />
          <Route path="subscription" element={<UserSubscriptionTab user={user} />} />
          <Route path="stats" element={<UserStatsTab userId={user.id} />} />
          <Route path="audit" element={<UserAuditTab userId={user.id} />} />
        </Routes>
      </AdminTabsLayout>
    </AdminPage>
  );
}
