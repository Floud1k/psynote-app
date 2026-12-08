import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, Lock, LockOpen, Plus } from 'lucide-react';
import type { AdminUser, AdminUserListQuery } from '@psynote/contracts';
import { Button, SearchField, toast } from '@/shared/ui';
import { DataTable, FilterBar, FilterPill, FilterSummary, PageHeader, Pagination, type Column } from '@/shared/data-ui';
import { useAdminUsers, useSetBlocked } from '@/entities/admin/api';
import { activeFilterCount, EMPTY_USER_FILTERS, fmtDate, fmtDateTime, usersQuery, type UserFilters } from '@/entities/admin/helpers';
import { RoleBadge, StatusBadge, SubscriptionBadge } from '@/widgets/admin/badges';
import { errorMessage } from '@/shared/api/errors';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';
import { CreateUserDialog } from './CreateUserDialog';

const SORTS: { value: AdminUserListQuery['sort']; label: string }[] = [
  { value: '-createdAt', label: 'Сначала новые' },
  { value: 'createdAt', label: 'Сначала старые' },
  { value: 'email', label: 'Email А→Я' },
  { value: '-email', label: 'Email Я→А' },
  { value: '-lastLoginAt', label: 'Недавно входили' },
];

export default function UsersPage(): ReactNode {
  const [filters, setFilters] = useState<UserFilters>(EMPTY_USER_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sort, setSort] = useState<AdminUserListQuery['sort']>('-createdAt');
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const { data, isLoading, isFetching } = useAdminUsers(usersQuery(filters, page, pageSize, sort));
  // Filters apply at once; any change returns to the first page.
  const update = (patch: Partial<UserFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const block = useSetBlocked();

  const toggleBlock = (u: AdminUser) =>
    block.mutate(
      { id: u.id, blocked: u.status === 'active' },
      {
        onSuccess: () => toast.success(u.status === 'active' ? 'Пользователь заблокирован' : 'Пользователь разблокирован'),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );

  const columns: Column<AdminUser>[] = [
    {
      key: 'email',
      header: 'Email',
      cell: (u) => (
        <Link to={`/admin/users/${u.id}`} className="hover:text-cta font-medium" onClick={(e) => e.stopPropagation()}>
          {u.email}
        </Link>
      ),
    },
    { key: 'name', header: 'Имя', cell: (u) => u.name },
    { key: 'role', header: 'Роль', type: 'badge', cell: (u) => <RoleBadge role={u.role} /> },
    { key: 'status', header: 'Статус', type: 'badge', cell: (u) => <StatusBadge status={u.status} /> },
    { key: 'sub', header: 'Подписка', type: 'badge', cell: (u) => (u.role === 'admin' ? '—' : <SubscriptionBadge sub={u.subscription} />) },
    { key: 'created', header: 'Создан', type: 'date', cell: (u) => fmtDate(u.createdAt) },
    { key: 'login', header: 'Последний вход', type: 'datetime', cell: (u) => fmtDateTime(u.lastLoginAt) },
    {
      key: 'actions',
      header: '',
      type: 'actions',
      cell: (u) => (
        <span className="flex justify-end gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Открыть карточку" onClick={() => navigate(`/admin/users/${u.id}`)}>
            <Eye className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={u.status === 'active' ? 'Заблокировать' : 'Разблокировать'}
            onClick={() => toggleBlock(u)}
          >
            {u.status === 'active' ? <Lock className="size-4" /> : <LockOpen className="size-4" />}
          </Button>
        </span>
      ),
    },
  ];

  const total = data?.total ?? 0;
  return (
    <AdminPage>
      <PageHeader
        title="Пользователи"
        breadcrumbs={[ADMIN_CRUMB]}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden /> Создать пользователя
          </Button>
        }
      />
      <section className="flex flex-col gap-3">
        <SearchField
          value={filters.q}
          onChange={(q) => update({ q })}
          label="Поиск пользователей"
          placeholder="Email или имя"
          maxLength={200}
          className="sm:max-w-none"
        />
        <FilterBar>
          <FilterPill
            label="Роль"
            value={filters.role}
            options={[
              { value: 'user', label: 'Психологи' },
              { value: 'admin', label: 'Администраторы' },
            ]}
            onChange={(role) => update({ role })}
            allLabel="Все роли"
          />
          <FilterPill
            label="Статус"
            value={filters.status}
            options={[
              { value: 'active', label: 'Активные' },
              { value: 'blocked', label: 'Заблокированные' },
            ]}
            onChange={(status) => update({ status })}
            allLabel="Любой статус"
          />
          <FilterPill
            label="Подписка"
            value={filters.subscription}
            options={[
              { value: 'trial', label: 'Пробный период' },
              { value: 'active', label: 'Подписка активна' },
              { value: 'expiring', label: 'Заканчивается' },
              { value: 'expired', label: 'Истекла' },
            ]}
            onChange={(subscription) => update({ subscription })}
            allLabel="Любая подписка"
          />
          <span className="sm:ml-auto">
            <FilterPill label="Сортировка" value={sort} options={SORTS} onChange={(v) => v && setSort(v)} neutral />
          </span>
        </FilterBar>
        <FilterSummary
          total={data?.total}
          loading={isFetching}
          activeCount={activeFilterCount(filters)}
          noun={['пользователь', 'пользователя', 'пользователей']}
          onReset={() => {
            setFilters(EMPTY_USER_FILTERS);
            setPage(1);
          }}
        />
      </section>
      <DataTable
        columns={columns}
        rows={data?.items}
        rowKey={(u) => u.id}
        loading={isLoading}
        onRowClick={(u) => navigate(`/admin/users/${u.id}`)}
        cardTitle={(u) => u.email}
        caption="Пользователи"
      />
      <Pagination
        page={page}
        pageSize={pageSize}
        totalCount={total}
        pageCount={Math.max(1, Math.ceil(total / pageSize))}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
      />
      <CreateUserDialog open={creating} onOpenChange={setCreating} />
    </AdminPage>
  );
}
