import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { TechniqueFields, type TechniqueView } from '@psynote/contracts';
import { Button, FormField, Input, Skeleton, Textarea, ToggleChip, toast } from '@/shared/ui';
import { Page, Section } from '@/shared/ui-ext';
import { PageHeader } from '@/shared/data-ui';
import { errorMessage } from '@/shared/api/errors';
import { useCatalogMeta, useLibraryMutations, useTechnique } from '@/entities/catalog/api';
import { EMPTY_FIELDS, fieldsOf, toLines } from '@/entities/catalog/lib';
import { tx } from '@/shared/i18n';

interface Draft {
  title: string;
  modality: string;
  formats: string[];
  duration: string;
  goal: string;
  materials: string;
  steps: string;
  reflection: string;
  limits: string;
  keywords: string;
}

const draftOf = (f: TechniqueFields): Draft => ({
  title: f.title,
  modality: f.modality ?? '',
  formats: f.formats,
  duration: String(f.durationMin),
  goal: f.goal,
  materials: f.materials.join('\n'),
  steps: f.steps.join('\n'),
  reflection: f.reflection.join('\n'),
  limits: f.limits.join('\n'),
  keywords: f.keywords,
});

/** Draft → API fields (one list item per line). */
export function fieldsFromDraft(d: Draft): unknown {
  return {
    title: d.title,
    modality: d.modality || null,
    formats: d.formats,
    durationMin: Number(d.duration),
    goal: d.goal,
    materials: toLines(d.materials),
    steps: toLines(d.steps),
    reflection: toLines(d.reflection),
    limits: toLines(d.limits),
    keywords: d.keywords,
  };
}

export function NewTechniquePage(): ReactNode {
  return <TechniqueForm base={null} />;
}

export function EditTechniquePage(): ReactNode {
  const { slug = '' } = useParams();
  const q = useTechnique(slug);
  if (q.isLoading) return <Skeleton className="rounded-card h-[40rem]" />;
  if (!q.data)
    return (
      <Page>
        <PageHeader title={tx('Техника не найдена')} back={{ to: '/techniques', label: tx('Техники') }} />
      </Page>
    );
  return <TechniqueForm key={slug} base={q.data} />;
}

function TechniqueForm({ base }: { base: TechniqueView | null }): ReactNode {
  const meta = useCatalogMeta();
  const mut = useLibraryMutations();
  const navigate = useNavigate();
  const [d, setD] = useState<Draft>(() => draftOf(base ? fieldsOf(base) : EMPTY_FIELDS));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const pending = mut.createCustom.isPending || mut.updateCustom.isPending || mut.setOverride.isPending;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = TechniqueFields.safeParse(fieldsFromDraft(d));
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    const done = (t: TechniqueView) => {
      toast.success(tx('Сохранено'));
      navigate(`/techniques/${t.slug}`);
    };
    const fail = (x: unknown) => toast.error(errorMessage(x));
    if (!base) mut.createCustom.mutate(r.data, { onSuccess: done, onError: fail });
    else if (base.source === 'custom')
      mut.updateCustom.mutate({ slug: base.slug, fields: r.data }, { onSuccess: done, onError: fail });
    else mut.setOverride.mutate({ slug: base.slug, fields: r.data }, { onSuccess: done, onError: fail });
  };

  const area = (k: 'materials' | 'steps' | 'reflection' | 'limits', label: string, rows = 3) => (
    <FormField label={label} hint={tx('Каждый пункт с новой строки')}>
      {(p) => <Textarea {...p} rows={rows} value={d[k]} onChange={(e) => set(k, e.target.value)} />}
    </FormField>
  );

  return (
    <Page>
      <PageHeader
        title={base ? tx('Изменить: {{v0}}', { v0: base.title }) : tx('Своя техника')}
        back={
          base
            ? { to: `/techniques/${base.slug}`, label: base.title }
            : { to: '/techniques', label: tx('Техники') }
        }
        {...(base && base.source === 'base'
          ? {
              description: tx(
                'Изменения увидите только вы; исходную версию можно вернуть в карточке техники',
              ),
            }
          : {})}
      />
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Section>
          <FormField label={tx('Название')} required {...(errors.title ? { error: errors.title } : {})}>
            {(p) => (
              <Input
                {...p}
                value={d.title}
                onChange={(e) => set('title', e.target.value)}
                autoFocus={!base}
              />
            )}
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={tx('Направление')}>
              {(p) => (
                <select
                  {...p}
                  value={d.modality}
                  onChange={(e) => set('modality', e.target.value)}
                  className="bg-paper-sunk text-ink rounded-field text-control h-10 px-3"
                >
                  <option value="">{tx('Авторская')}</option>
                  {meta.data?.modalities.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.name}
                    </option>
                  ))}
                </select>
              )}
            </FormField>
            <FormField
              label={tx('Длительность, мин')}
              {...(errors.durationMin ? { error: errors.durationMin } : {})}
            >
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  value={d.duration}
                  onChange={(e) => set('duration', e.target.value.replace(/\D/g, ''))}
                />
              )}
            </FormField>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-label font-medium">{tx('Формат')}</span>
            <div className="flex flex-wrap gap-1.5">
              {meta.data?.formats.map((f) => (
                <ToggleChip
                  key={f.key}
                  on={d.formats.includes(f.key)}
                  onClick={() =>
                    set(
                      'formats',
                      d.formats.includes(f.key)
                        ? d.formats.filter((x) => x !== f.key)
                        : [...d.formats, f.key],
                    )
                  }
                >
                  {f.label}
                </ToggleChip>
              ))}
            </div>
          </div>
          <FormField label={tx('Цель')}>
            {(p) => <Textarea {...p} rows={2} value={d.goal} onChange={(e) => set('goal', e.target.value)} />}
          </FormField>
        </Section>
        <Section>
          {area('materials', tx('Материалы'), 2)}
          {area('steps', tx('Шаги'), 6)}
          {area('reflection', tx('Вопросы для рефлексии'))}
          {area('limits', tx('Ограничения'))}
          <FormField
            label={tx('С какими запросами работает')}
            hint={tx('Слова, по которым поиск найдёт технику')}
          >
            {(p) => (
              <Input
                {...p}
                value={d.keywords}
                onChange={(e) => set('keywords', e.target.value)}
                placeholder={tx('тревога, панические атаки')}
              />
            )}
          </FormField>
        </Section>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
            {tx('Отмена')}
          </Button>
          <Button type="submit" disabled={pending}>
            {tx('Сохранить')}
          </Button>
        </div>
      </form>
    </Page>
  );
}
