import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { Eye, Lock, LockOpen, Plus } from 'lucide-react';
import type { AdminUser, AdminUserListQuery } from '@psynote/contracts';
import { Button, Input, Select, toast } from '@/shared/ui';
import { DataTable, FilterActions, FilterField, FilterGrid, FilterPanel, PageHeader, Pagination, type Column } from '@/shared/data-ui';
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
  const [draft, setDraft] = useState<UserFilters>(EMPTY_USER_FILTERS);
  const [filters, setFilters] = useState<UserFilters>(EMPTY_USER_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [sort, setSort] = useState<AdminUserListQuery['sort']>('-createdAt');
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const { data, isLoading } = useAdminUsers(usersQuery(filters, page, pageSize, sort));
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
        meta={data ? `Всего: ${total}` : undefined}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden /> Создать пользователя
          </Button>
        }
      />
      <FilterPanel
        onSubmit={() => {
          setFilters(draft);
          setPage(1);
        }}
      >
        <FilterGrid>
          <FilterField label="Поиск" span={2}>
            {(p) => <Input {...p} placeholder="Email или имя" value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} />}
          </FilterField>
          <FilterField label="Роль">
            <Select
              title="Роль"
              placeholder="Все"
              options={[
                { value: '', label: 'Все' },
                { value: 'user', label: 'Психологи' },
                { value: 'admin', label: 'Администраторы' },
              ]}
              value={draft.role}
              onValueChange={(role) => setDraft({ ...draft, role })}
            />
          </FilterField>
          <FilterField label="Статус">
            <Select
              title="Статус"
              options={[
                { value: '', label: 'Все' },
                { value: 'active', label: 'Активные' },
                { value: 'blocked', label: 'Заблокированные' },
              ]}
              value={draft.status}
              onValueChange={(status) => setDraft({ ...draft, status })}
            />
          </FilterField>
          <FilterField label="Подписка">
            <Select
              title="Подписка"
              options={[
                { value: '', label: 'Все' },
                { value: 'trial', label: 'Пробный период' },
                { value: 'active', label: 'Активна' },
                { value: 'expiring', label: 'Заканчивается' },
                { value: 'expired', label: 'Истекла' },
              ]}
              value={draft.subscription}
              onValueChange={(subscription) => setDraft({ ...draft, subscription })}
            />
          </FilterField>
          <FilterField label="Сортировка">
            <Select title="Сортировка" options={SORTS} value={sort} onValueChange={(v) => setSort(v)} />
          </FilterField>
        </FilterGrid>
        <FilterActions
          submitIcon="search"
          resetDisabled={activeFilterCount(draft) === 0}
          onReset={() => {
            setDraft(EMPTY_USER_FILTERS);
            setFilters(EMPTY_USER_FILTERS);
            setPage(1);
          }}
        />
      </FilterPanel>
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
