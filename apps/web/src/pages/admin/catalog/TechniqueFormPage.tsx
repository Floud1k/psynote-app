import { useState, type FormEvent, type ReactNode } from 'react';
import { useResettableState } from '@/shared/lib/useSyncedState';
import { useNavigate, useParams } from 'react-router';
import { Archive } from 'lucide-react';
import { AdminTechniqueRequest, type AdminTechnique } from '@psynote/contracts';
import { Button, Card, FormField, Input, Notice, Segmented, Select, Skeleton, StatTile, Textarea, toast } from '@/shared/ui';
import { PageHeader } from '@/shared/data-ui';
import { useAdminTechnique, useArchiveTechnique, useCreateTechnique, useUpdateTechnique, useVocabulary } from '@/entities/admin/api';
import { slugify, SLUG_RE } from '@/entities/admin/helpers';
import { errorMessage } from '@/shared/api/errors';
import { ChipToggleGroup, LinesEditor, TagsEditor } from '@/widgets/admin/editors';
import { TechniqueStatusBadge } from '@/widgets/admin/badges';
import { ConfirmDialog } from '@/widgets/admin/ConfirmDialog';
import { AdminPage } from '../AdminPage';

type Draft = Omit<AdminTechniqueRequest, 'durationMin'> & { durationMin: string };

const EMPTY: Draft = {
  slug: '',
  title: '',
  modality: null,
  formats: ['individual'],
  durationMin: '15',
  goal: '',
  materials: [],
  steps: [''],
  reflection: [],
  limits: [],
  keywords: '',
  status: 'draft',
  tags: {},
};

const toDraft = (t: AdminTechnique): Draft => ({
  slug: t.slug,
  title: t.title,
  modality: t.modality,
  formats: t.formats,
  durationMin: String(t.durationMin),
  goal: t.goal,
  materials: t.materials,
  steps: t.steps,
  reflection: t.reflection,
  limits: t.limits,
  keywords: t.keywords,
  status: t.status,
  tags: t.tags,
});

/** Empty lines are dropped before sending. */
export function cleanDraft(d: Draft): unknown {
  const lines = (a: string[]) => a.map((s) => s.trim()).filter(Boolean);
  return {
    ...d,
    durationMin: Number(d.durationMin),
    materials: lines(d.materials),
    steps: lines(d.steps),
    reflection: lines(d.reflection),
    limits: lines(d.limits),
  };
}

export default function TechniqueFormPage(): ReactNode {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const existing = useAdminTechnique(isNew ? undefined : id);
  const vocab = useVocabulary();
  const create = useCreateTechnique();
  const update = useUpdateTechnique(id ?? '');
  const archive = useArchiveTechnique();
  const navigate = useNavigate();
  const [d, setD] = useResettableState(existing.data, (t) => (t ? toDraft(t) : EMPTY));
  const [slugTouched, setSlugTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [archiveOpen, setArchiveOpen] = useState(false);

  if (!isNew && existing.isLoading) return <Skeleton className="rounded-card h-[40rem]" />;
  if (!isNew && !existing.data)
    return (
      <AdminPage>
        <PageHeader title="Техника не найдена" back={{ to: '/admin/catalog/techniques', label: 'Каталог техник' }} />
      </AdminPage>
    );

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((prev) => ({ ...prev, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = AdminTechniqueRequest.safeParse(cleanDraft(d));
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      toast.error('Проверьте поля формы');
      return;
    }
    setErrors({});
    const onError = (err: unknown) => toast.error(errorMessage(err));
    if (isNew)
      create.mutate(r.data, {
        onSuccess: (t) => {
          toast.success('Техника создана');
          navigate(`/admin/catalog/techniques/${t.id}`, { replace: true });
        },
        onError,
      });
    else {
      const { slug: _slug, ...patch } = r.data;
      update.mutate(patch, { onSuccess: () => toast.success('Изменения сохранены'), onError });
    }
  };

  const modalities = vocab.data?.modalities ?? [];
  const formats = vocab.data?.formats ?? [];
  const concepts = (vocab.data?.concepts ?? []).filter((c) => !c.aliasOf).map((c) => ({ id: c.id, label: c.label }));

  return (
    <AdminPage>
      <PageHeader
        title={isNew ? 'Новая техника' : d.title || 'Техника'}
        meta={!isNew && existing.data ? <TechniqueStatusBadge status={existing.data.status} /> : undefined}
        back={{ to: '/admin/catalog/techniques', label: 'Каталог техник' }}
        actions={
          !isNew && existing.data?.status !== 'archived' ? (
            <Button variant="outline" onClick={() => setArchiveOpen(true)}>
              <Archive className="size-4" aria-hidden /> В архив
            </Button>
          ) : undefined
        }
      />
      {!isNew && existing.data?.usage ? (
        <div className="grid grid-cols-2 gap-2 sm:max-w-md">
          <StatTile label="Использована в сессиях" value={existing.data.usage.sessions} />
          <StatTile label="В избранном" value={existing.data.usage.favorites} />
        </div>
      ) : null}
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        {Object.keys(errors).length ? (
          <Notice tone="error">
            <ul className="list-disc pl-5">
              {Object.entries(errors).map(([k, m]) => (
                <li key={k}>{m}</li>
              ))}
            </ul>
          </Notice>
        ) : null}
        <Card className="flex flex-col gap-4 p-6">
          <h2 className="text-item font-semibold">Основное</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Название" required error={errors.title}>
              {(p) => (
                <Input
                  {...p}
                  value={d.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    setD((prev) => ({ ...prev, title, ...(isNew && !slugTouched ? { slug: slugify(title) } : {}) }));
                  }}
                />
              )}
            </FormField>
            <FormField
              label="Идентификатор (slug)"
              required
              error={errors.slug ?? (d.slug && !SLUG_RE.test(d.slug) ? 'Только латиница, цифры и дефисы' : undefined)}
              hint={isNew ? 'Нельзя изменить после создания: на него ссылаются сессии' : 'Не меняется'}
            >
              {(p) => (
                <Input
                  {...p}
                  className="font-code"
                  disabled={!isNew}
                  value={d.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set('slug', e.target.value);
                  }}
                />
              )}
            </FormField>
            <FormField label="Направление" error={errors.modality}>
              {(p) => (
                <Select
                  {...p}
                  title="Направление"
                  options={[{ value: '', label: 'Без направления' }, ...modalities.map((m) => ({ value: m.key, label: m.name }))]}
                  value={d.modality ?? ''}
                  search={{ placeholder: 'Найти направление', empty: 'Ничего не найдено' }}
                  onValueChange={(v) => set('modality', v || null)}
                />
              )}
            </FormField>
            <FormField label="Длительность, мин" required error={errors.durationMin}>
              {(p) => <Input {...p} inputMode="numeric" value={d.durationMin} onChange={(e) => set('durationMin', e.target.value)} />}
            </FormField>
          </div>
          <ChipToggleGroup label="Форматы работы" options={formats.map((f) => ({ value: f.key, label: f.label }))} value={d.formats} onChange={(v) => set('formats', v)} />
          <div className="flex flex-col gap-1.5">
            <span className="text-label text-ink font-medium">Статус</span>
            <Segmented
              label="Статус"
              kind="radio"
              options={[
                { value: 'draft', label: 'Черновик' },
                { value: 'published', label: 'Опубликована' },
                { value: 'archived', label: 'В архиве' },
              ]}
              value={d.status}
              onChange={(v) => set('status', v)}
            />
          </div>
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <h2 className="text-item font-semibold">Содержание</h2>
          <FormField label="Цель" error={errors.goal}>
            {(p) => <Textarea {...p} rows={3} value={d.goal} onChange={(e) => set('goal', e.target.value)} />}
          </FormField>
          <LinesEditor label="Материалы" value={d.materials} onChange={(v) => set('materials', v)} placeholder="Например, листы бумаги" />
          <LinesEditor label="Шаги" numbered value={d.steps} onChange={(v) => set('steps', v)} />
          <LinesEditor label="Вопросы для рефлексии" value={d.reflection} onChange={(v) => set('reflection', v)} />
          <LinesEditor label="Ограничения и предосторожности" value={d.limits} onChange={(v) => set('limits', v)} />
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <h2 className="text-item font-semibold">Поиск</h2>
          <FormField label="Ключевые слова" hint="Через пробел или запятую; участвуют в поиске сильнее текста" error={errors.keywords}>
            {(p) => <Input {...p} value={d.keywords} onChange={(e) => set('keywords', e.target.value)} />}
          </FormField>
          <TagsEditor value={d.tags} onChange={(v) => set('tags', v)} concepts={concepts} />
        </Card>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={create.isPending || update.isPending}>
            {isNew ? 'Создать технику' : 'Сохранить'}
          </Button>
          <Button type="button" variant="secondary" onClick={() => navigate('/admin/catalog/techniques')}>
            Отмена
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title="Отправить технику в архив?"
        description="Она исчезнет из каталога у пользователей. Сессии, где она использовалась, сохранят название."
        confirmLabel="В архив"
        loading={archive.isPending}
        onConfirm={() =>
          archive.mutate(id!, {
            onSuccess: () => {
              toast.success('Техника в архиве');
              setArchiveOpen(false);
            },
            onError: (err) => toast.error(errorMessage(err)),
          })
        }
      />
    </AdminPage>
  );
}
