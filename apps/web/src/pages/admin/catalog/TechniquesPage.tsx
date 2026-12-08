import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Plus } from 'lucide-react';
import type { AdminTechnique } from '@psynote/contracts';
import { Button, SearchField } from '@/shared/ui';
import { DataTable, FilterBar, FilterPill, FilterSummary, PageHeader, type Column } from '@/shared/data-ui';
import { useAdminTechniques, useVocabulary } from '@/entities/admin/api';
import { fmtDate } from '@/entities/admin/helpers';
import { TechniqueStatusBadge } from '@/widgets/admin/badges';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';
import { CatalogTabs } from './CatalogTabs';
import { tx } from '@/shared/i18n';

export function filterTechniques(
  list: AdminTechnique[],
  q: string,
  modality: string,
  status: string,
): AdminTechnique[] {
  const s = q.trim().toLowerCase();
  return list.filter(
    (t) =>
      (!s ||
        t.title.toLowerCase().includes(s) ||
        t.slug.includes(s) ||
        t.keywords.toLowerCase().includes(s)) &&
      (!modality || t.modality === modality) &&
      (!status || t.status === status),
  );
}

export default function TechniquesPage(): ReactNode {
  const { data, isLoading } = useAdminTechniques();
  const vocab = useVocabulary();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [modality, setModality] = useState('');
  const [status, setStatus] = useState('');
  const rows = useMemo(
    () => (data ? filterTechniques(data, q, modality, status) : undefined),
    [data, q, modality, status],
  );
  const modName = (k: string | null) =>
    k ? (vocab.data?.modalities.find((m) => m.key === k)?.name ?? k) : tx('Авторская');

  const columns: Column<AdminTechnique>[] = [
    {
      key: 'title',
      header: tx('Название'),
      sortValue: (t) => t.title,
      cell: (t) => <span className="font-medium">{t.title}</span>,
    },
    {
      key: 'modality',
      header: tx('Направление'),
      sortValue: (t) => modName(t.modality),
      cell: (t) => modName(t.modality),
    },
    {
      key: 'duration',
      header: tx('Мин'),
      type: 'number',
      sortValue: (t) => t.durationMin,
      cell: (t) => t.durationMin,
    },
    { key: 'tags', header: tx('Концептов'), type: 'number', cell: (t) => Object.keys(t.tags).length },
    {
      key: 'status',
      header: tx('Статус'),
      type: 'badge',
      sortValue: (t) => t.status,
      cell: (t) => <TechniqueStatusBadge status={t.status} />,
    },
    {
      key: 'updated',
      header: tx('Изменена'),
      type: 'date',
      sortValue: (t) => t.updatedAt,
      cell: (t) => fmtDate(t.updatedAt),
    },
  ];

  return (
    <AdminPage>
      <PageHeader
        title={tx('Каталог техник')}
        breadcrumbs={[ADMIN_CRUMB]}
        actions={
          <Button onClick={() => navigate('/admin/catalog/techniques/new')}>
            <Plus className="size-4" aria-hidden /> {tx('Новая техника')}
          </Button>
        }
      />
      <CatalogTabs />
      <section className="flex flex-col gap-3">
        <SearchField
          value={q}
          onChange={setQ}
          label={tx('Поиск техник')}
          maxLength={200}
          placeholder={tx('Название или ключевые слова')}
          className="sm:max-w-none"
        />
        <FilterBar activeCount={[modality, status].filter(Boolean).length}>
          <FilterPill
            label={tx('Направление')}
            value={modality}
            options={(vocab.data?.modalities ?? []).map((m) => ({ value: m.key, label: m.name }))}
            onChange={setModality}
            allLabel={tx('Все направления')}
          />
          <FilterPill
            label={tx('Статус')}
            value={status}
            options={[
              { value: 'published', label: tx('Опубликованные') },
              { value: 'draft', label: tx('Черновики') },
              { value: 'archived', label: tx('В архиве') },
            ]}
            onChange={setStatus}
            allLabel={tx('Все статусы')}
          />
        </FilterBar>
        <FilterSummary
          total={rows?.length}
          activeCount={[q, modality, status].filter(Boolean).length}
          noun={[tx('техника'), tx('техники'), tx('техник')]}
          onReset={() => {
            setQ('');
            setModality('');
            setStatus('');
          }}
        />
      </section>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(t) => t.id}
        loading={isLoading}
        onRowClick={(t) => navigate(`/admin/catalog/techniques/${t.id}`)}
        caption={tx('Техники')}
      />
    </AdminPage>
  );
}
