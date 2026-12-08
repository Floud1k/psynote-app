import { type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { BookOpen, NotebookPen, Star, Trash2 } from 'lucide-react';
import { EmptyState, Skeleton } from '@/shared/ui';
import { ConfirmButton, Page, Section } from '@/shared/ui-ext';
import { PageHeader } from '@/shared/data-ui';
import { dayMonth } from '@/shared/lib/dates';
import {
  useCatalogMeta,
  useLibraryMutations,
  useModalities,
  useModality,
  useTechniqueNotes,
  useTechniques,
} from '@/entities/catalog/api';
import { TechniqueList, TechniquesNav } from './parts';
import { usePick } from './usePick';
import { tx } from '@/shared/i18n';

export function FavoritesPage(): ReactNode {
  return (
    <SourcePage
      source="favorites"
      title={tx('Избранное')}
      empty={tx('Отмечайте техники звёздочкой — они появятся здесь')}
      icon={<Star className="size-6" />}
    />
  );
}

export function MinePage(): ReactNode {
  return (
    <SourcePage
      source="mine"
      title={tx('Мои техники')}
      empty={tx('Здесь будут ваши авторские техники и изменённые версии базовых')}
      icon={<BookOpen className="size-6" />}
    />
  );
}

function SourcePage({
  source,
  title,
  empty,
  icon,
}: {
  source: 'favorites' | 'mine';
  title: string;
  empty: string;
  icon: ReactNode;
}): ReactNode {
  const { pickFor, onPick, picking } = usePick();
  const meta = useCatalogMeta();
  const list = useTechniques({ source });
  return (
    <Page>
      <PageHeader title={title} />
      <TechniquesNav pickFor={pickFor} />
      {list.isLoading ? (
        <Skeleton className="rounded-card h-60" />
      ) : list.data?.length ? (
        <TechniqueList
          items={list.data}
          meta={meta.data}
          pickFor={pickFor}
          onPick={onPick}
          picking={picking}
        />
      ) : (
        <EmptyState icon={icon} title={tx('Пока пусто')} description={empty} />
      )}
    </Page>
  );
}

export function NotesPage(): ReactNode {
  const notes = useTechniqueNotes();
  const all = useTechniques({});
  const mut = useLibraryMutations();
  const groups = new Map<string, NonNullable<typeof notes.data>>();
  for (const n of notes.data ?? []) groups.set(n.slug, [...(groups.get(n.slug) ?? []), n]);
  const titleOf = (slug: string) => all.data?.find((t) => t.slug === slug)?.title ?? slug;
  return (
    <Page>
      <PageHeader title={tx('Заметки к техникам')} />
      <TechniquesNav />
      {notes.isLoading ? (
        <Skeleton className="rounded-card h-60" />
      ) : groups.size ? (
        [...groups.entries()].map(([slug, list]) => (
          <Section
            key={slug}
            title={
              <Link to={`/techniques/${slug}`} className="hover:text-cta">
                {titleOf(slug)}
              </Link>
            }
          >
            <ul className="flex flex-col gap-2">
              {list.map((n) => (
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
          </Section>
        ))
      ) : (
        <EmptyState
          icon={<NotebookPen className="size-6" />}
          title={tx('Заметок пока нет')}
          description={tx('Записывайте в карточке техники, как она сработала на практике')}
        />
      )}
    </Page>
  );
}

export function ModalitiesPage(): ReactNode {
  const list = useModalities();
  return (
    <Page>
      <PageHeader
        title={tx('Направления')}
        description={tx('Суть подходов, ключевые идеи и техники каждого')}
      />
      <TechniquesNav />
      {list.isLoading ? (
        <Skeleton className="rounded-card h-60" />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {list.data?.map((m) => (
            <li key={m.key}>
              <Link
                to={`/techniques/modalities/${m.key}`}
                className="bg-paper rounded-card shadow-paper hover:bg-paper-sunk/60 flex h-full flex-col gap-1 p-4 transition-colors"
              >
                <span className="text-item font-semibold">{m.name}</span>
                <span className="text-meta text-muted-foreground line-clamp-2">{m.essence}</span>
                <span className="text-caption text-cta font-semibold">
                  {m.techniqueCount} {tx('техн.')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

export function ModalityPage(): ReactNode {
  const { key = '' } = useParams();
  const m = useModality(key);
  const meta = useCatalogMeta();
  const list = useTechniques({ modality: key });
  if (m.isLoading) return <Skeleton className="rounded-card h-[40rem]" />;
  if (!m.data)
    return (
      <Page>
        <PageHeader
          title={tx('Направление не найдено')}
          back={{ to: '/techniques/modalities', label: tx('Направления') }}
        />
      </Page>
    );
  const block = (title: string, items: string[]) =>
    items.length ? (
      <Section title={title}>
        <ul className="text-body list-disc space-y-1 pl-5">
          {items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Section>
    ) : null;
  return (
    <Page>
      <PageHeader title={m.data.name} back={{ to: '/techniques/modalities', label: tx('Направления') }} />
      <Section>
        <p className="text-lead">{m.data.essence}</p>
        {m.data.people ? (
          <p className="text-meta text-muted-foreground">
            {tx('Ключевые имена:')} {m.data.people}
          </p>
        ) : null}
      </Section>
      <div className="grid gap-4 lg:grid-cols-2">
        {block(tx('Ключевые идеи'), m.data.theses)}
        {block(tx('Когда подходит'), m.data.bestFor)}
        {block(tx('Ограничения'), m.data.limits)}
      </div>
      <h2 className="text-section font-semibold">
        {tx('Техники ·')} {m.data.techniqueCount}
      </h2>
      {list.data ? (
        <TechniqueList items={list.data} meta={meta.data} />
      ) : (
        <Skeleton className="rounded-card h-40" />
      )}
    </Page>
  );
}
