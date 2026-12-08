import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, Lock, LockOpen, Plus } from 'lucide-react';
import type { AdminUser, AdminUserListQuery } from '@psynote/contracts';
import { Button, SearchField, toast } from '@/shared/ui';
import {
  DataTable,
  FilterBar,
  FilterPill,
  FilterSummary,
  PageHeader,
  Pagination,
  type Column,
} from '@/shared/data-ui';
import { useAdminUsers, useSetBlocked } from '@/entities/admin/api';
import {
  activeFilterCount,
  EMPTY_USER_FILTERS,
  fmtDate,
  fmtDateTime,
  usersQuery,
  type UserFilters,
} from '@/entities/admin/helpers';
import { RoleBadge, StatusBadge, SubscriptionBadge } from '@/widgets/admin/badges';
import { errorMessage } from '@/shared/api/errors';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';
import { CreateUserDialog } from './CreateUserDialog';
import { tx } from '@/shared/i18n';

const SORTS: { value: AdminUserListQuery['sort']; label: string }[] = [
  { value: '-createdAt', label: tx('Сначала новые') },
  { value: 'createdAt', label: tx('Сначала старые') },
  { value: 'email', label: tx('Email А→Я') },
  { value: '-email', label: tx('Email Я→А') },
  { value: '-lastLoginAt', label: tx('Недавно входили') },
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
        onSuccess: () =>
          toast.success(
            u.status === 'active' ? tx('Пользователь заблокирован') : tx('Пользователь разблокирован'),
          ),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );

  const columns: Column<AdminUser>[] = [
    {
      key: 'email',
      header: 'Email',
      cell: (u) => (
        <Link
          to={`/admin/users/${u.id}`}
          className="hover:text-cta font-medium"
          onClick={(e) => e.stopPropagation()}
        >
          {u.email}
        </Link>
      ),
    },
    { key: 'name', header: tx('Имя'), cell: (u) => u.name },
    { key: 'role', header: tx('Роль'), type: 'badge', cell: (u) => <RoleBadge role={u.role} /> },
    { key: 'status', header: tx('Статус'), type: 'badge', cell: (u) => <StatusBadge status={u.status} /> },
    {
      key: 'sub',
      header: tx('Подписка'),
      type: 'badge',
      cell: (u) => (u.role === 'admin' ? '—' : <SubscriptionBadge sub={u.subscription} />),
    },
    { key: 'created', header: tx('Создан'), type: 'date', cell: (u) => fmtDate(u.createdAt) },
    { key: 'login', header: tx('Последний вход'), type: 'datetime', cell: (u) => fmtDateTime(u.lastLoginAt) },
    {
      key: 'actions',
      header: '',
      type: 'actions',
      cell: (u) => (
        <span className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={tx('Открыть карточку')}
            onClick={() => navigate(`/admin/users/${u.id}`)}
          >
            <Eye className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={u.status === 'active' ? tx('Заблокировать') : tx('Разблокировать')}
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
        title={tx('Пользователи')}
        breadcrumbs={[ADMIN_CRUMB]}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden /> {tx('Создать пользователя')}
          </Button>
        }
      />
      <section className="flex flex-col gap-3">
        <SearchField
          value={filters.q}
          onChange={(q) => update({ q })}
          label={tx('Поиск пользователей')}
          placeholder={tx('Email или имя')}
          maxLength={200}
          className="sm:max-w-none"
        />
        <FilterBar activeCount={[filters.role, filters.status, filters.subscription].filter(Boolean).length}>
          <FilterPill
            label={tx('Роль')}
            value={filters.role}
            options={[
              { value: 'user', label: tx('Психологи') },
              { value: 'admin', label: tx('Администраторы') },
            ]}
            onChange={(role) => update({ role })}
            allLabel={tx('Все роли')}
          />
          <FilterPill
            label={tx('Статус')}
            value={filters.status}
            options={[
              { value: 'active', label: tx('Активные') },
              { value: 'blocked', label: tx('Заблокированные') },
            ]}
            onChange={(status) => update({ status })}
            allLabel={tx('Любой статус')}
          />
          <FilterPill
            label={tx('Подписка')}
            value={filters.subscription}
            options={[
              { value: 'trial', label: tx('Пробный период') },
              { value: 'active', label: tx('Подписка активна') },
              { value: 'expiring', label: tx('Заканчивается') },
              { value: 'expired', label: tx('Истекла') },
            ]}
            onChange={(subscription) => update({ subscription })}
            allLabel={tx('Любая подписка')}
          />
          <span className="sm:ml-auto">
            <FilterPill
              label={tx('Сортировка')}
              value={sort}
              options={SORTS}
              onChange={(v) => v && setSort(v)}
              neutral
            />
          </span>
        </FilterBar>
        <FilterSummary
          total={data?.total}
          loading={isFetching}
          activeCount={activeFilterCount(filters)}
          noun={[tx('пользователь'), tx('пользователя'), tx('пользователей')]}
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
        caption={tx('Пользователи')}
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
