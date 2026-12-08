import { useState, type FormEvent, type ReactNode } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { AdminConcept, AdminFormat, AdminModality } from '@psynote/contracts';
import { Button, Checkbox, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, FormField, Input, Segmented, Select, Switch, Textarea, toast } from '@/shared/ui';
import { DataTable, PageHeader, type Column } from '@/shared/data-ui';
import { useDeleteVocab, useSaveVocab, useVocabulary, type VocabKind } from '@/entities/admin/api';
import { errorMessage } from '@/shared/api/errors';
import { ToneBadge } from '@/widgets/admin/badges';
import { ChipsInput, LinesEditor, NumberInput } from '@/widgets/admin/editors';
import { ConfirmDialog } from '@/widgets/admin/ConfirmDialog';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';
import { CatalogTabs } from './CatalogTabs';

type Modality = AdminModality;
type Concept = AdminConcept;
type Format = AdminFormat;

const issuesToErrors = (issues: { path: PropertyKey[]; message: string }[]) =>
  Object.fromEntries(issues.map((i) => [String(i.path[0]), i.message]));

export default function VocabularyPage(): ReactNode {
  const [tab, setTab] = useState<VocabKind>('modalities');
  const { data, isLoading } = useVocabulary();
  const [edit, setEdit] = useState<{ kind: VocabKind; item: Modality | Concept | Format | null } | null>(null);
  const [del, setDel] = useState<{ kind: VocabKind; id: string; label: string } | null>(null);
  const remove = useDeleteVocab(del?.kind ?? 'modalities');

  const actions = (kind: VocabKind, id: string, label: string, item: Modality | Concept | Format) => (
    <span className="flex justify-end gap-1">
      <Button variant="ghost" size="icon-sm" aria-label="Изменить" onClick={() => setEdit({ kind, item })}>
        <Pencil className="size-4" />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label="Удалить" onClick={() => setDel({ kind, id, label })}>
        <Trash2 className="size-4" />
      </Button>
    </span>
  );

  const modCols: Column<Modality>[] = [
    { key: 'name', header: 'Название', sortValue: (m) => m.name, cell: (m) => <span className="font-medium">{m.name}</span> },
    { key: 'key', header: 'Ключ', type: 'code', cell: (m) => m.key },
    { key: 'aliases', header: 'Псевдонимы в запросах', cell: (m) => <span className="text-caption text-muted-foreground">{m.aliases.map((a) => a.trim()).join(', ')}</span>, hideOnCards: true },
    { key: 'active', header: 'Статус', type: 'badge', cell: (m) => <ToneBadge tone={m.active ? 'success' : 'neutral'}>{m.active ? 'Активно' : 'Скрыто'}</ToneBadge> },
    { key: 'sort', header: 'Порядок', type: 'number', sortValue: (m) => m.sort, cell: (m) => m.sort },
    { key: 'a', header: '', type: 'actions', cell: (m) => actions('modalities', m.key, m.name, m) },
  ];
  const conceptCols: Column<Concept>[] = [
    { key: 'label', header: 'Название', sortValue: (c) => c.label, cell: (c) => <span className="font-medium">{c.label}</span> },
    { key: 'id', header: 'ID', type: 'code', cell: (c) => c.id },
    { key: 'stems', header: 'Основ', type: 'number', sortValue: (c) => c.stems.length, cell: (c) => c.stems.length },
    {
      key: 'kind',
      header: 'Особенности',
      cell: (c) => (
        <span className="flex flex-wrap gap-1">
          {c.formatKey ? <ToneBadge tone="info">формат: {c.formatKey}</ToneBadge> : null}
          {c.aliasOf ? <ToneBadge tone="neutral">→ {c.aliasOf} ×{c.factor ?? 1}</ToneBadge> : null}
          {c.strict ? <ToneBadge tone="warning">строгий</ToneBadge> : null}
        </span>
      ),
    },
    { key: 'a', header: '', type: 'actions', cell: (c) => actions('concepts', c.id, c.label, c) },
  ];
  const formatCols: Column<Format>[] = [
    { key: 'label', header: 'Название', cell: (f) => <span className="font-medium">{f.label}</span> },
    { key: 'key', header: 'Ключ', type: 'code', cell: (f) => f.key },
    { key: 'sort', header: 'Порядок', type: 'number', cell: (f) => f.sort },
    { key: 'a', header: '', type: 'actions', cell: (f) => actions('formats', f.key, f.label, f) },
  ];

  const addLabel = { modalities: 'Новое направление', concepts: 'Новый концепт', formats: 'Новый формат' }[tab];

  return (
    <AdminPage>
      <PageHeader
        title="Словари каталога"
        breadcrumbs={[ADMIN_CRUMB, { label: 'Каталог техник', to: '/admin/catalog/techniques' }]}
        description="Направления, концепты поиска и форматы. Изменения сразу влияют на поиск у всех пользователей."
        actions={
          <Button onClick={() => setEdit({ kind: tab, item: null })}>
            <Plus className="size-4" aria-hidden /> {addLabel}
          </Button>
        }
      />
      <CatalogTabs />
      <Segmented
        label="Словарь"
        options={[
          { value: 'modalities', label: 'Направления', count: data?.modalities.length },
          { value: 'concepts', label: 'Концепты', count: data?.concepts.length },
          { value: 'formats', label: 'Форматы', count: data?.formats.length },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'modalities' ? <DataTable columns={modCols} rows={data?.modalities} rowKey={(m) => m.key} loading={isLoading} /> : null}
      {tab === 'concepts' ? <DataTable columns={conceptCols} rows={data?.concepts} rowKey={(c) => c.id} loading={isLoading} dense /> : null}
      {tab === 'formats' ? <DataTable columns={formatCols} rows={data?.formats} rowKey={(f) => f.key} loading={isLoading} /> : null}

      {edit?.kind === 'modalities' ? <ModalityDialog item={edit.item as Modality | null} onClose={() => setEdit(null)} /> : null}
      {edit?.kind === 'concepts' ? (
        <ConceptDialog item={edit.item as Concept | null} concepts={data?.concepts ?? []} formats={data?.formats ?? []} onClose={() => setEdit(null)} />
      ) : null}
      {edit?.kind === 'formats' ? <FormatDialog item={edit.item as Format | null} onClose={() => setEdit(null)} /> : null}

      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={`Удалить «${del?.label ?? ''}»?`}
        description="Если запись используется в техниках, сервер откажет — тогда отключите её."
        confirmLabel="Удалить"
        loading={remove.isPending}
        onConfirm={() =>
          del &&
          remove.mutate(del.id, {
            onSuccess: () => {
              toast.success('Удалено');
              setDel(null);
            },
            onError: (err) => toast.error(errorMessage(err)),
          })
        }
      />
    </AdminPage>
  );
}

function DialogShell({ title, onClose, onSubmit, loading, children }: { title: string; onClose: () => void; onSubmit: (e: FormEvent) => void; loading: boolean; children: ReactNode }): ReactNode {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          {children}
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose}>
              Отмена
            </Button>
            <Button type="submit" loading={loading}>
              Сохранить
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ModalityDialog({ item, onClose }: { item: Modality | null; onClose: () => void }): ReactNode {
  const [m, setM] = useState<Modality>(
    item ?? { key: '', name: '', essence: '', theses: [], bestFor: [], limits: [], people: '', aliases: [], sort: 0, active: true },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSaveVocab<Modality>('modalities', 'key');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = { ...m, theses: m.theses.filter((s) => s.trim()), bestFor: m.bestFor.filter((s) => s.trim()), limits: m.limits.filter((s) => s.trim()) };
    const r = AdminModality.safeParse(clean);
    if (!r.success) return setErrors(issuesToErrors(r.error.issues));
    save.mutate({ item: r.data, isNew: !item }, { onSuccess: () => (toast.success('Сохранено'), onClose()), onError: (err) => setErrors({ key: errorMessage(err) }) });
  };
  return (
    <DialogShell title={item ? m.name : 'Новое направление'} onClose={onClose} onSubmit={submit} loading={save.isPending}>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Ключ" required error={errors.key}>
          {(p) => <Input {...p} className="font-code" disabled={!!item} value={m.key} onChange={(e) => setM({ ...m, key: e.target.value })} />}
        </FormField>
        <FormField label="Название" required error={errors.name} className="sm:col-span-2">
          {(p) => <Input {...p} value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />}
        </FormField>
      </div>
      <FormField label="Суть подхода">{(p) => <Textarea {...p} rows={3} value={m.essence} onChange={(e) => setM({ ...m, essence: e.target.value })} />}</FormField>
      <LinesEditor label="Ключевые тезисы" value={m.theses} onChange={(theses) => setM({ ...m, theses })} />
      <LinesEditor label="Когда подходит" value={m.bestFor} onChange={(bestFor) => setM({ ...m, bestFor })} />
      <LinesEditor label="Ограничения" value={m.limits} onChange={(limits) => setM({ ...m, limits })} />
      <FormField label="Ключевые имена">{(p) => <Input {...p} value={m.people} onChange={(e) => setM({ ...m, people: e.target.value })} />}</FormField>
      <ChipsInput
        label="Псевдонимы в запросах"
        value={m.aliases}
        onChange={(aliases) => setM({ ...m, aliases })}
        placeholder="кпт, когнитивн"
        hint="Части слов в нижнем регистре. Пробелы по краям («␣кпт␣») означают целое слово."
      />
      <div className="flex flex-wrap items-end gap-4">
        <FormField label="Порядок" className="w-32">{(p) => <NumberInput {...p} value={m.sort} onChange={(v) => setM({ ...m, sort: v ?? 0 })} />}</FormField>
        <Switch label="Показывать пользователям" checked={m.active} onCheckedChange={(active) => setM({ ...m, active })} />
      </div>
    </DialogShell>
  );
}

function ConceptDialog({ item, concepts, formats, onClose }: { item: Concept | null; concepts: Concept[]; formats: Format[]; onClose: () => void }): ReactNode {
  const [c, setC] = useState<Concept>(item ?? { id: '', label: '', stems: [], formatKey: null, aliasOf: null, factor: null, strict: false, sort: 0 });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSaveVocab<Concept>('concepts', 'id');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = AdminConcept.safeParse(c);
    if (!r.success) return setErrors(issuesToErrors(r.error.issues));
    save.mutate({ item: r.data, isNew: !item }, { onSuccess: () => (toast.success('Сохранено'), onClose()), onError: (err) => setErrors({ id: errorMessage(err) }) });
  };
  return (
    <DialogShell title={item ? c.label : 'Новый концепт'} onClose={onClose} onSubmit={submit} loading={save.isPending}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="ID" required error={errors.id} hint="латиница и _">
          {(p) => <Input {...p} className="font-code" disabled={!!item} value={c.id} onChange={(e) => setC({ ...c, id: e.target.value })} />}
        </FormField>
        <FormField label="Название" required error={errors.label}>
          {(p) => <Input {...p} value={c.label} onChange={(e) => setC({ ...c, label: e.target.value })} />}
        </FormField>
      </div>
      <ChipsInput
        label="Основы слов и фразы"
        value={c.stems}
        onChange={(stems) => setC({ ...c, stems })}
        placeholder="тревог, беспоко, не может уснуть"
        hint={errors.stems ?? 'Короткие основы (≤3 букв) совпадают только целым словом; длинные прощают одну опечатку.'}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Формат работы">
          {(p) => (
            <Select
              {...p}
              title="Формат работы"
              options={[{ value: '', label: 'Нет' }, ...formats.map((f) => ({ value: f.key, label: f.label }))]}
              value={c.formatKey ?? ''}
              onValueChange={(v) => setC({ ...c, formatKey: v || null })}
            />
          )}
        </FormField>
        <FormField label="Псевдоним концепта">
          {(p) => (
            <Select
              {...p}
              title="Псевдоним концепта"
              options={[{ value: '', label: 'Нет' }, ...concepts.filter((x) => x.id !== c.id && !x.aliasOf).map((x) => ({ value: x.id, label: x.label }))]}
              value={c.aliasOf ?? ''}
              search={{ placeholder: 'Найти', empty: 'Ничего не найдено' }}
              onValueChange={(v) => setC({ ...c, aliasOf: v || null })}
            />
          )}
        </FormField>
        <FormField label="Множитель" hint="для псевдонима, напр. 0.4">
          {(p) => <NumberInput {...p} value={c.factor} onChange={(factor) => setC({ ...c, factor })} />}
        </FormField>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <FormField label="Порядок" className="w-32">{(p) => <NumberInput {...p} value={c.sort} onChange={(v) => setC({ ...c, sort: v ?? 0 })} />}</FormField>
        <Checkbox label="Строгое совпадение (без опечаток)" checked={c.strict} onCheckedChange={(strict) => setC({ ...c, strict })} />
      </div>
    </DialogShell>
  );
}

function FormatDialog({ item, onClose }: { item: Format | null; onClose: () => void }): ReactNode {
  const [f, setF] = useState<Format>(item ?? { key: '', label: '', sort: 0 });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSaveVocab<Format>('formats', 'key');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = AdminFormat.safeParse(f);
    if (!r.success) return setErrors(issuesToErrors(r.error.issues));
    save.mutate({ item: r.data, isNew: !item }, { onSuccess: () => (toast.success('Сохранено'), onClose()), onError: (err) => setErrors({ key: errorMessage(err) }) });
  };
  return (
    <DialogShell title={item ? f.label : 'Новый формат'} onClose={onClose} onSubmit={submit} loading={save.isPending}>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Ключ" required error={errors.key}>
          {(p) => <Input {...p} className="font-code" disabled={!!item} value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} />}
        </FormField>
        <FormField label="Название" required error={errors.label}>
          {(p) => <Input {...p} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} />}
        </FormField>
        <FormField label="Порядок">{(p) => <NumberInput {...p} value={f.sort} onChange={(v) => setF({ ...f, sort: v ?? 0 })} />}</FormField>
      </div>
    </DialogShell>
  );
}
