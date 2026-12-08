import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Plus } from 'lucide-react';
import type { AdminTechnique } from '@psynote/contracts';
import { Button, SearchField, Select } from '@/shared/ui';
import { DataTable, PageHeader, type Column } from '@/shared/data-ui';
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
    { key: 'slug', header: 'Идентификатор', type: 'code', cell: (t) => t.slug, hideOnCards: true },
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
        meta={data ? `Показано ${rows?.length ?? 0} из ${data.length}` : undefined}
        actions={
          <Button onClick={() => navigate('/admin/catalog/techniques/new')}>
            <Plus className="size-4" aria-hidden /> Новая техника
          </Button>
        }
      />
      <CatalogTabs />
      <div className="bg-paper rounded-card shadow-paper grid gap-3 p-4 md:grid-cols-[2fr_1fr_1fr]">
        <SearchField value={q} onChange={setQ} label="Поиск техник" maxLength={200} placeholder="Название, идентификатор, ключевые слова" />
        <Select
          title="Направление"
          options={[{ value: '', label: 'Все направления' }, ...(vocab.data?.modalities ?? []).map((m) => ({ value: m.key, label: m.name }))]}
          value={modality}
          onValueChange={setModality}
        />
        <Select
          title="Статус"
          options={[
            { value: '', label: 'Все статусы' },
            { value: 'published', label: 'Опубликованные' },
            { value: 'draft', label: 'Черновики' },
            { value: 'archived', label: 'В архиве' },
          ]}
          value={status}
          onValueChange={setStatus}
        />
      </div>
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
