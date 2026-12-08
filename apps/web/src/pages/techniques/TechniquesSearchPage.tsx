import { type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Plus, SearchX, X } from 'lucide-react';
import { Button, EmptyState, SearchField, Skeleton, ToggleChip } from '@/shared/ui';
import { Page, Section } from '@/shared/ui-ext';
import { PageHeader } from '@/shared/data-ui';
import { useCatalogMeta, useLibrary, useTechniques } from '@/entities/catalog/api';
import { activeFilterCount, EXAMPLES, type TechniqueFilters } from '@/entities/catalog/lib';
import { TechniqueList, TechniquesNav } from './parts';
import { usePick } from './usePick';

export default function TechniquesSearchPage(): ReactNode {
  const [params, setParams] = useSearchParams();
  const { pickFor, onPick, picking } = usePick();
  const filters: TechniqueFilters = {
    q: params.get('q') ?? '',
    modality: params.get('modality'),
    format: params.get('format'),
    time: params.get('time'),
  };
  const setParam = (key: string, value: string | null) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  const toggle = (key: 'modality' | 'format' | 'time', value: string) => setParam(key, filters[key] === value ? null : value);

  const meta = useCatalogMeta();
  const library = useLibrary();
  const browsing = !!filters.q || activeFilterCount(filters) > 0;
  const results = useTechniques(filters, browsing);
  const all = useTechniques({}, !browsing && !!library.data?.recents.length);
  const recents = (library.data?.recents ?? [])
    .map((slug) => all.data?.find((t) => t.slug === slug))
    .filter((t): t is NonNullable<typeof t> => !!t);

  return (
    <Page>
      <PageHeader
        title={pickFor ? 'Подобрать технику к сессии' : 'Техники'}
        description={pickFor ? 'Найдите технику и нажмите «К сессии»' : 'Опишите ситуацию своими словами — поиск поймёт запрос и подберёт техники'}
        {...(pickFor ? { back: { to: `/sessions/${pickFor}`, label: 'Сессия' } } : {})}
        actions={
          <Button asChild variant="secondary">
            <Link to="/techniques/new">
              <Plus className="size-4" /> Своя техника
            </Link>
          </Button>
        }
      />
      <TechniquesNav pickFor={pickFor} />
      <Section>
        <SearchField
          value={filters.q ?? ''}
          onChange={(v) => setParam('q', v || null)}
          label="Поиск техник"
          placeholder="Например: подросток, гнев, 10 минут"
          maxLength={500}
          className="sm:max-w-none"
        />
        {!filters.q ? (
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.map((e) => (
              <ToggleChip key={e} on={false} onClick={() => setParam('q', e)}>
                {e}
              </ToggleChip>
            ))}
          </div>
        ) : null}
        <FilterGroup label="Направление">
          {meta.data?.modalities
            .filter((m) => m.count > 0)
            .map((m) => (
              <ToggleChip key={m.key} on={filters.modality === m.key} onClick={() => toggle('modality', m.key)}>
                {m.name}
              </ToggleChip>
            ))}
        </FilterGroup>
        <FilterGroup label="Формат">
          {meta.data?.formats.map((f) => (
            <ToggleChip key={f.key} on={filters.format === f.key} onClick={() => toggle('format', f.key)}>
              {f.label}
            </ToggleChip>
          ))}
        </FilterGroup>
        <FilterGroup label="Время">
          {meta.data?.timeBuckets.map((b) => (
            <ToggleChip key={b.id} on={filters.time === b.id} onClick={() => toggle('time', b.id)}>
              {b.label}
            </ToggleChip>
          ))}
        </FilterGroup>
        {activeFilterCount(filters) ? (
          <Button
            variant="ghost"
            size="sm"
            className="self-start"
            onClick={() =>
              setParams((p) => {
                const next = new URLSearchParams(p);
                ['modality', 'format', 'time'].forEach((k) => next.delete(k));
                return next;
              })
            }
          >
            <X className="size-4" /> Сбросить фильтры
          </Button>
        ) : null}
      </Section>

      {browsing ? (
        results.isLoading ? (
          <Skeleton className="rounded-card h-60" />
        ) : results.data?.length ? (
          <>
            <p className="text-meta text-muted-foreground" aria-live="polite">
              Найдено: {results.data.length}
            </p>
            <TechniqueList items={results.data} meta={meta.data} pickFor={pickFor} onPick={onPick} picking={picking} />
          </>
        ) : (
          <EmptyState icon={<SearchX className="size-6" />} title="Ничего не нашлось" description="Попробуйте описать запрос иначе или убрать фильтры" />
        )
      ) : recents.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-title font-semibold">Недавние</h2>
          <TechniqueList items={recents} meta={meta.data} pickFor={pickFor} onPick={onPick} picking={picking} />
        </section>
      ) : null}
    </Page>
  );
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }): ReactNode {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-label text-muted-foreground font-medium">{label}</span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
