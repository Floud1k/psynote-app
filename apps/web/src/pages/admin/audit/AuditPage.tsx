import { useState, type ReactNode } from 'react';
import { Input, DateField } from '@/shared/ui';
import {
  FilterActions,
  FilterField,
  FilterGrid,
  FilterPanel,
  PageHeader,
  Pagination,
} from '@/shared/data-ui';
import { useAudit } from '@/entities/admin/api';
import { AuditTable } from '@/widgets/admin/AuditTable';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';
import { tx } from '@/shared/i18n';

export interface AuditFilters {
  action: string;
  targetType: string;
  targetId: string;
  from: string;
  to: string;
}

const EMPTY: AuditFilters = { action: '', targetType: '', targetId: '', from: '', to: '' };

export function auditQuery(f: AuditFilters, page: number, pageSize: number): Record<string, string | number> {
  const out: Record<string, string | number> = { page, pageSize };
  for (const [k, v] of Object.entries(f)) if (v.trim()) out[k] = v.trim();
  return out;
}

export default function AuditPage(): ReactNode {
  const [draft, setDraft] = useState<AuditFilters>(EMPTY);
  const [filters, setFilters] = useState<AuditFilters>(EMPTY);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const { data, isLoading } = useAudit(auditQuery(filters, page, pageSize));
  const total = data?.total ?? 0;
  const field = (k: keyof AuditFilters) => ({
    value: draft[k],
    onChange: (e: { target: { value: string } }) => setDraft({ ...draft, [k]: e.target.value }),
  });
  return (
    <AdminPage>
      <PageHeader
        title={tx('Аудит')}
        breadcrumbs={[ADMIN_CRUMB]}
        meta={data ? tx('Записей: {{v0}}', { v0: total }) : undefined}
        description={tx(
          'Действия администраторов и события безопасности. Тексты пользователей сюда не попадают.',
        )}
      />
      <FilterPanel
        onSubmit={() => {
          setFilters(draft);
          setPage(1);
        }}
      >
        <FilterGrid>
          <FilterField label={tx('Действие (начало)')}>
            {(p) => <Input {...p} placeholder="admin.user" {...field('action')} />}
          </FilterField>
          <FilterField label={tx('Тип объекта')}>
            {(p) => <Input {...p} placeholder="user, plan, technique" {...field('targetType')} />}
          </FilterField>
          <FilterField label={tx('ID объекта')}>{(p) => <Input {...p} {...field('targetId')} />}</FilterField>
          <FilterField label={tx('С даты')}>
            {(p) => (
              <DateField
                {...p}
                clearable
                value={draft.from}
                onChange={(v) => setDraft({ ...draft, from: v })}
              />
            )}
          </FilterField>
          <FilterField label={tx('По дату')}>
            {(p) => (
              <DateField {...p} clearable value={draft.to} onChange={(v) => setDraft({ ...draft, to: v })} />
            )}
          </FilterField>
        </FilterGrid>
        <FilterActions
          submitIcon="search"
          resetDisabled={Object.values(draft).every((v) => !v)}
          onReset={() => {
            setDraft(EMPTY);
            setFilters(EMPTY);
            setPage(1);
          }}
        />
      </FilterPanel>
      <AuditTable rows={data?.items} loading={isLoading} />
      <Pagination
        page={page}
        pageSize={pageSize}
        totalCount={total}
        pageCount={Math.max(1, Math.ceil(total / pageSize))}
        pageSizeOptions={[50, 100, 200]}
        onPageChange={setPage}
        onPageSizeChange={(s) => {
          setPageSize(s);
          setPage(1);
        }}
      />
    </AdminPage>
  );
}
