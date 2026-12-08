import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Check, Clock, Pencil, Plus, RotateCcw, Send, Trash2, Users } from 'lucide-react';
import type { TechniqueView } from '@psynote/contracts';
import { Button, ShareSheet, Skeleton, Textarea, cn, toast } from '@/shared/ui';
import { ConfirmButton, Page, Pill, Section } from '@/shared/ui-ext';
import { PageHeader } from '@/shared/data-ui';
import { dayMonth } from '@/shared/lib/dates';
import { errorMessage } from '@/shared/api/errors';
import {
  useCatalogMeta,
  useLibraryMutations,
  useSimilar,
  useTechnique,
  useTechniqueNotes,
  useTouchRecent,
} from '@/entities/catalog/api';
import { clientText, sourceBadge } from '@/entities/catalog/lib';
import { FavoriteStar, modalityName } from './parts';
import { usePick } from './usePick';
import { tx } from '@/shared/i18n';

export default function TechniquePage(): ReactNode {
  const { slug = '' } = useParams();
  const q = useTechnique(slug);
  const touch = useTouchRecent();
  const touchRecent = touch.mutate;
  useEffect(() => {
    if (slug) touchRecent(slug);
  }, [slug, touchRecent]);

  if (q.isLoading) return <Skeleton className="rounded-card h-[40rem]" />;
  if (!q.data)
    return (
      <Page>
        <PageHeader title={tx('Техника не найдена')} back={{ to: '/techniques', label: tx('Техники') }} />
      </Page>
    );
  // Remount per technique: checked steps are per card.
  return <TechniqueCard key={slug} t={q.data} />;
}

function TechniqueCard({ t }: { t: TechniqueView }): ReactNode {
  const meta = useCatalogMeta();
  const mut = useLibraryMutations();
  const navigate = useNavigate();
  const { pickFor, onPick, picking } = usePick();
  const [done, setDone] = useState<Set<number>>(new Set());
  const badge = sourceBadge(t);
  const formats = t.formats.map((f) => meta.data?.formats.find((x) => x.key === f)?.label ?? f).join(', ');

  const fail = (e: unknown) => toast.error(errorMessage(e));

  const list = (title: string, items: string[]) =>
    items.length ? (
      <Section title={title}>
        <ul className="text-body list-disc space-y-1 pl-5">
          {items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </Section>
    ) : null;

  return (
    <Page>
      <PageHeader
        title={t.title}
        back={
          pickFor
            ? { to: `/techniques?pickFor=${pickFor}`, label: tx('Подбор техники') }
            : { to: '/techniques', label: tx('Техники') }
        }
        meta={badge ? <Pill tone={t.source === 'custom' ? 'primary' : 'info'}>{badge}</Pill> : undefined}
        actions={
          <>
            <FavoriteStar slug={t.slug} on={t.favorite} title={t.title} />
            <ShareSheet
              title={tx('Отправить клиенту')}
              subject={t.title}
              text={clientText(t)}
              trigger={
                <Button variant="ghost" size="sm">
                  <Send className="size-4" /> {tx('Отправить клиенту')}
                </Button>
              }
            />
            <Button asChild variant="ghost" size="sm">
              <Link to={`/techniques/${t.slug}/edit`}>
                <Pencil className="size-4" /> {tx('Изменить')}
              </Link>
            </Button>
            {pickFor ? (
              <Button onClick={() => onPick(t)} disabled={picking}>
                <Plus className="size-4" /> {tx('Добавить к сессии')}
              </Button>
            ) : null}
          </>
        }
      />
      <Section>
        <div className="text-meta text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-ink font-semibold">{modalityName(meta.data, t.modality)}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden /> {t.durationMin} {tx('мин')}
          </span>
          {formats ? (
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden /> {formats}
            </span>
          ) : null}
        </div>
        {t.goal ? <p className="text-lead">{t.goal}</p> : null}
        {t.overridden ? (
          <div className="bg-info-wash text-info rounded-well text-meta flex flex-wrap items-center gap-2 px-3 py-2">
            {tx('Это ваша версия базовой техники.')}
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              onClick={() =>
                mut.resetOverride.mutate(t.slug, {
                  onSuccess: () => toast.success(tx('Вернули исходную версию')),
                  onError: fail,
                })
              }
            >
              <RotateCcw className="size-4" /> {tx('Вернуть исходную')}
            </Button>
          </div>
        ) : null}
      </Section>
      {list(tx('Материалы'), t.materials)}
      {t.steps.length ? (
        <Section title={tx('Шаги')}>
          <ol className="flex flex-col gap-1.5">
            {t.steps.map((s, i) => {
              const on = done.has(i);
              return (
                <li key={i}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setDone((prev) => {
                        const next = new Set(prev);
                        if (on) next.delete(i);
                        else next.add(i);
                        return next;
                      })
                    }
                    className={cn(
                      'rounded-well flex w-full items-start gap-3 p-2.5 text-left transition-colors',
                      on ? 'bg-good-wash' : 'hover:bg-glass-fill',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        'text-label grid size-7 shrink-0 place-items-center rounded-full font-semibold tabular-nums transition-colors',
                        on ? 'bg-good text-white' : 'bg-paper-sunk text-muted-foreground',
                      )}
                    >
                      {on ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className={cn('text-body pt-0.5 transition-colors', on && 'text-muted-foreground')}>
                      {s}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </Section>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {list(tx('Вопросы для рефлексии'), t.reflection)}
        {list(tx('Ограничения и предостережения'), t.limits)}
      </div>
      {t.keywords ? (
        <p className="text-meta text-muted-foreground">
          {tx('С какими запросами работает:')} {t.keywords}
        </p>
      ) : null}
      <Notes slug={t.slug} />
      <Similar slug={t.slug} pickFor={pickFor} />
      {t.source === 'custom' ? (
        <div className="flex justify-end">
          <ConfirmButton
            variant="outline"
            confirmLabel={tx('Удалить технику?')}
            onConfirm={() =>
              mut.removeCustom.mutate(t.slug, {
                onSuccess: () => {
                  toast.success(tx('Техника удалена'));
                  navigate('/techniques/mine');
                },
                onError: fail,
              })
            }
          >
            <Trash2 className="size-4" /> {tx('Удалить')}
          </ConfirmButton>
        </div>
      ) : null}
    </Page>
  );
}

function Notes({ slug }: { slug: string }): ReactNode {
  const notes = useTechniqueNotes(slug);
  const mut = useLibraryMutations();
  const [text, setText] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    mut.addNote.mutate(
      { slug, text },
      { onSuccess: () => setText(''), onError: (x) => toast.error(errorMessage(x)) },
    );
  };
  return (
    <Section title={tx('Заметки о практике')}>
      <form onSubmit={submit} className="flex flex-col gap-2">
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={tx('Как сработало, что учесть в следующий раз')}
          aria-label={tx('Новая заметка')}
          rows={2}
        />
        <Button type="submit" size="sm" className="self-end" disabled={!text.trim() || mut.addNote.isPending}>
          {tx('Сохранить заметку')}
        </Button>
      </form>
      {notes.data?.length ? (
        <ul className="flex flex-col gap-2">
          {notes.data.map((n) => (
            <li key={n.id} className="bg-paper-sunk rounded-well flex items-start gap-2 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-caption text-muted-foreground">{dayMonth(n.date.slice(0, 10))}</p>
                <p className="text-body whitespace-pre-line">{n.text}</p>
              </div>
              <ConfirmButton
                size="icon-sm"
                confirmLabel={tx('Удалить?')}
                onConfirm={() => mut.removeNote.mutate(n.id)}
              >
                <Trash2 className="size-3.5" />
              </ConfirmButton>
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  );
}

function Similar({ slug, pickFor }: { slug: string; pickFor: string | null }): ReactNode {
  const { data } = useSimilar(slug);
  if (!data?.length) return null;
  return (
    <Section title={tx('Похожие техники')}>
      <ul className="flex flex-col gap-1">
        {data.map((s) => (
          <li key={s.slug}>
            <Link
              to={`/techniques/${s.slug}${pickFor ? `?pickFor=${pickFor}` : ''}`}
              className="text-cta text-item hover:underline"
            >
              {s.title}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
