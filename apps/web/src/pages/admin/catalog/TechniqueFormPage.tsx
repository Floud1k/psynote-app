import { useState, type FormEvent, type ReactNode } from 'react';
import { useResettableState } from '@/shared/lib/useSyncedState';
import { useNavigate, useParams } from 'react-router';
import { Archive } from 'lucide-react';
import { AdminTechniqueRequest, type AdminTechnique } from '@psynote/contracts';
import {
  Button,
  Card,
  FormField,
  Input,
  Notice,
  Segmented,
  Select,
  Skeleton,
  StatTile,
  Textarea,
  toast,
} from '@/shared/ui';
import { PageHeader } from '@/shared/data-ui';
import {
  useAdminTechnique,
  useArchiveTechnique,
  useCreateTechnique,
  useUpdateTechnique,
  useVocabulary,
} from '@/entities/admin/api';
import { slugify } from '@/entities/admin/helpers';

/** Internal identifier derived from the title (never shown in the form). */
const autoSlug = (title: string) => slugify(title).slice(0, 80).replace(/-+$/, '') || 'technique';
import { errorMessage, toApiError } from '@/shared/api/errors';
import { ChipToggleGroup, LinesEditor, TagsEditor } from '@/widgets/admin/editors';
import { TechniqueStatusBadge } from '@/widgets/admin/badges';
import { ConfirmDialog } from '@/widgets/admin/ConfirmDialog';
import { AdminPage } from '../AdminPage';
import { tx } from '@/shared/i18n';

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
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [archiveOpen, setArchiveOpen] = useState(false);

  if (!isNew && existing.isLoading) return <Skeleton className="rounded-card h-[40rem]" />;
  if (!isNew && !existing.data)
    return (
      <AdminPage>
        <PageHeader
          title={tx('Техника не найдена')}
          back={{ to: '/admin/catalog/techniques', label: tx('Каталог техник') }}
        />
      </AdminPage>
    );

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((prev) => ({ ...prev, [k]: v }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = AdminTechniqueRequest.safeParse(cleanDraft(d));
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      toast.error(tx('Проверьте поля формы'));
      return;
    }
    setErrors({});
    const onError = (err: unknown) => toast.error(errorMessage(err));
    if (isNew) {
      const done = (t: { id: string }) => {
        toast.success(tx('Техника создана'));
        navigate(`/admin/catalog/techniques/${t.id}`, { replace: true });
      };
      // The identifier is internal: on a clash with an existing one, retry with a short suffix.
      create.mutate(r.data, {
        onSuccess: done,
        onError: (err) =>
          toApiError(err)?.code === 'CONFLICT'
            ? create.mutate(
                { ...r.data, slug: `${r.data.slug}-${Math.random().toString(36).slice(2, 6)}` },
                { onSuccess: done, onError },
              )
            : onError(err),
      });
    } else {
      const { slug: _slug, ...patch } = r.data;
      update.mutate(patch, { onSuccess: () => toast.success(tx('Изменения сохранены')), onError });
    }
  };

  const modalities = vocab.data?.modalities ?? [];
  const formats = vocab.data?.formats ?? [];
  const concepts = (vocab.data?.concepts ?? [])
    .filter((c) => !c.aliasOf)
    .map((c) => ({ id: c.id, label: c.label }));

  return (
    <AdminPage>
      <PageHeader
        title={isNew ? tx('Новая техника') : d.title || tx('Техника')}
        meta={!isNew && existing.data ? <TechniqueStatusBadge status={existing.data.status} /> : undefined}
        back={{ to: '/admin/catalog/techniques', label: tx('Каталог техник') }}
        actions={
          !isNew && existing.data?.status !== 'archived' ? (
            <Button variant="outline" onClick={() => setArchiveOpen(true)}>
              <Archive className="size-4" aria-hidden /> {tx('В архив')}
            </Button>
          ) : undefined
        }
      />
      {!isNew && existing.data?.usage ? (
        <div className="grid grid-cols-2 gap-2 sm:max-w-md">
          <StatTile label={tx('Использована в сессиях')} value={existing.data.usage.sessions} />
          <StatTile label={tx('В избранном')} value={existing.data.usage.favorites} />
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
          <h2 className="text-item font-semibold">{tx('Основное')}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label={tx('Название')} required error={errors.title}>
              {(p) => (
                <Input
                  {...p}
                  value={d.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    setD((prev) => ({ ...prev, title, ...(isNew ? { slug: autoSlug(title) } : {}) }));
                  }}
                />
              )}
            </FormField>
            <FormField label={tx('Направление')} error={errors.modality}>
              {(p) => (
                <Select
                  {...p}
                  title={tx('Направление')}
                  options={[
                    { value: '', label: tx('Без направления') },
                    ...modalities.map((m) => ({ value: m.key, label: m.name })),
                  ]}
                  value={d.modality ?? ''}
                  search={{ placeholder: tx('Найти направление'), empty: tx('Ничего не найдено') }}
                  onValueChange={(v) => set('modality', v || null)}
                />
              )}
            </FormField>
            <FormField label={tx('Длительность, мин')} required error={errors.durationMin}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  value={d.durationMin}
                  onChange={(e) => set('durationMin', e.target.value)}
                />
              )}
            </FormField>
          </div>
          <ChipToggleGroup
            label={tx('Форматы работы')}
            options={formats.map((f) => ({ value: f.key, label: f.label }))}
            value={d.formats}
            onChange={(v) => set('formats', v)}
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-label text-ink font-medium">{tx('Статус')}</span>
            <Segmented
              label={tx('Статус')}
              kind="radio"
              options={[
                { value: 'draft', label: tx('Черновик') },
                { value: 'published', label: tx('Опубликована') },
                { value: 'archived', label: tx('В архиве') },
              ]}
              value={d.status}
              onChange={(v) => set('status', v)}
            />
          </div>
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <h2 className="text-item font-semibold">{tx('Содержание')}</h2>
          <FormField label={tx('Цель')} error={errors.goal}>
            {(p) => <Textarea {...p} rows={3} value={d.goal} onChange={(e) => set('goal', e.target.value)} />}
          </FormField>
          <LinesEditor
            label={tx('Материалы')}
            value={d.materials}
            onChange={(v) => set('materials', v)}
            placeholder={tx('Например, листы бумаги')}
          />
          <LinesEditor label={tx('Шаги')} numbered value={d.steps} onChange={(v) => set('steps', v)} />
          <LinesEditor
            label={tx('Вопросы для рефлексии')}
            value={d.reflection}
            onChange={(v) => set('reflection', v)}
          />
          <LinesEditor
            label={tx('Ограничения и предосторожности')}
            value={d.limits}
            onChange={(v) => set('limits', v)}
          />
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <h2 className="text-item font-semibold">{tx('Поиск')}</h2>
          <FormField
            label={tx('Ключевые слова')}
            hint={tx('Через пробел или запятую; участвуют в поиске сильнее текста')}
            error={errors.keywords}
          >
            {(p) => <Input {...p} value={d.keywords} onChange={(e) => set('keywords', e.target.value)} />}
          </FormField>
          <TagsEditor value={d.tags} onChange={(v) => set('tags', v)} concepts={concepts} />
        </Card>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={create.isPending || update.isPending}>
            {isNew ? tx('Создать технику') : tx('Сохранить')}
          </Button>
          <Button type="button" variant="secondary" onClick={() => navigate('/admin/catalog/techniques')}>
            {tx('Отмена')}
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title={tx('Отправить технику в архив?')}
        description={tx(
          'Она исчезнет из каталога у пользователей. Сессии, где она использовалась, сохранят название.',
        )}
        confirmLabel={tx('В архив')}
        loading={archive.isPending}
        onConfirm={() =>
          archive.mutate(id!, {
            onSuccess: () => {
              toast.success(tx('Техника в архиве'));
              setArchiveOpen(false);
            },
            onError: (err) => toast.error(errorMessage(err)),
          })
        }
      />
    </AdminPage>
  );
}
