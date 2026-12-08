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

export function filterTechniques(list: AdminTechnique[], q: string, modality: string, status: string): AdminTechnique[] {
  const s = q.trim().toLowerCase();
  return list.filter(
    (t) =>
      (!s || t.title.toLowerCase().includes(s) || t.slug.includes(s) || t.keywords.toLowerCase().includes(s)) &&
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
  const rows = useMemo(() => (data ? filterTechniques(data, q, modality, status) : undefined), [data, q, modality, status]);
  const modName = (k: string | null) => (k ? (vocab.data?.modalities.find((m) => m.key === k)?.name ?? k) : 'Авторская');

  const columns: Column<AdminTechnique>[] = [
    { key: 'title', header: 'Название', sortValue: (t) => t.title, cell: (t) => <span className="font-medium">{t.title}</span> },
    { key: 'modality', header: 'Направление', sortValue: (t) => modName(t.modality), cell: (t) => modName(t.modality) },
    { key: 'duration', header: 'Мин', type: 'number', sortValue: (t) => t.durationMin, cell: (t) => t.durationMin },
    { key: 'tags', header: 'Концептов', type: 'number', cell: (t) => Object.keys(t.tags).length },
    { key: 'status', header: 'Статус', type: 'badge', sortValue: (t) => t.status, cell: (t) => <TechniqueStatusBadge status={t.status} /> },
    { key: 'updated', header: 'Изменена', type: 'date', sortValue: (t) => t.updatedAt, cell: (t) => fmtDate(t.updatedAt) },
  ];

  return (
    <AdminPage>
      <PageHeader
        title="Каталог техник"
        breadcrumbs={[ADMIN_CRUMB]}
        actions={
          <Button onClick={() => navigate('/admin/catalog/techniques/new')}>
            <Plus className="size-4" aria-hidden /> Новая техника
          </Button>
        }
      />
      <CatalogTabs />
      <section className="flex flex-col gap-3">
        <SearchField value={q} onChange={setQ} label="Поиск техник" maxLength={200} placeholder="Название или ключевые слова" className="sm:max-w-none" />
        <FilterBar>
          <FilterPill
            label="Направление"
            value={modality}
            options={(vocab.data?.modalities ?? []).map((m) => ({ value: m.key, label: m.name }))}
            onChange={setModality}
            allLabel="Все направления"
          />
          <FilterPill
            label="Статус"
            value={status}
            options={[
              { value: 'published', label: 'Опубликованные' },
              { value: 'draft', label: 'Черновики' },
              { value: 'archived', label: 'В архиве' },
            ]}
            onChange={setStatus}
            allLabel="Все статусы"
          />
        </FilterBar>
        <FilterSummary
          total={rows?.length}
          activeCount={[q, modality, status].filter(Boolean).length}
          noun={['техника', 'техники', 'техник']}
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
        caption="Техники"
      />
    </AdminPage>
  );
}
