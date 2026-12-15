import { useTrackSearch } from '@/shared/analytics/useTrackSearch';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Plus, SearchX } from 'lucide-react';
import { Button, EmptyState, SearchField, Skeleton, ToggleChip } from '@/shared/ui';
import { Page } from '@/shared/ui-ext';
import { FilterBar, FilterPill, FilterSummary, PageHeader } from '@/shared/data-ui';
import { useCatalogMeta, useLibrary, useTechniques } from '@/entities/catalog/api';
import { activeFilterCount, EXAMPLES, techniqueFacets, type TechniqueFilters } from '@/entities/catalog/lib';
import { TechniqueList, TechniquesNav } from './parts';
import { usePick } from './usePick';
import { tx } from '@/shared/i18n';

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

  const meta = useCatalogMeta();
  const library = useLibrary();
  const browsing = !!filters.q || activeFilterCount(filters) > 0;
  const results = useTechniques(filters, browsing);
  // Everything the query finds, filters aside: recents come from it, and so do the options worth offering.
  const found = useTechniques({ q: filters.q ?? '' });
  const facets = found.data ? techniqueFacets(found.data, filters) : undefined;
  useTrackSearch(
    'techniques',
    { query: filters.q ?? '', filters: activeFilterCount(filters) },
    browsing ? results.data?.length : undefined,
  );
  const recents = (library.data?.recents ?? [])
    .map((slug) => found.data?.find((t) => t.slug === slug))
    .filter((t): t is NonNullable<typeof t> => !!t);

  return (
    <Page>
      <PageHeader
        title={pickFor ? tx('Подобрать технику к сессии') : tx('Техники')}
        description={
          pickFor
            ? tx('Найдите технику и нажмите «К сессии»')
            : tx('Опишите ситуацию своими словами — поиск поймёт запрос и подберёт техники')
        }
        {...(pickFor ? { back: { to: `/sessions/${pickFor}`, label: tx('Сессия') } } : {})}
        actions={
          <Button asChild variant="secondary">
            <Link to="/techniques/new">
              <Plus className="size-4" /> {tx('Своя техника')}
            </Link>
          </Button>
        }
      />
      <TechniquesNav pickFor={pickFor} />
      <section className="flex flex-col gap-3">
        <SearchField
          value={filters.q ?? ''}
          onChange={(v) => setParam('q', v || null)}
          label={tx('Поиск техник')}
          placeholder={tx('Например: подросток, гнев, 10 минут')}
          maxLength={500}
          className="sm:max-w-none"
        />
        <FilterBar activeCount={activeFilterCount(filters)}>
          <FilterPill
            label={tx('Направление')}
            value={filters.modality ?? ''}
            options={(meta.data?.modalities ?? [])
              .filter((m) => (facets ? facets.modality(m.key) : m.count > 0))
              .map((m) => ({ value: m.key, label: m.name }))}
            onChange={(v) => setParam('modality', v || null)}
            allLabel={tx('Все направления')}
          />
          <FilterPill
            label={tx('Формат')}
            value={filters.format ?? ''}
            options={(meta.data?.formats ?? [])
              .filter((f) => facets?.format(f.key) ?? true)
              .map((f) => ({ value: f.key, label: f.label }))}
            onChange={(v) => setParam('format', v || null)}
            allLabel={tx('Любой формат')}
          />
          <FilterPill
            label={tx('Время')}
            value={filters.time ?? ''}
            options={(meta.data?.timeBuckets ?? [])
              .filter((b) => facets?.time(b.id) ?? true)
              .map((b) => ({ value: b.id, label: b.label }))}
            onChange={(v) => setParam('time', v || null)}
            allLabel={tx('Любое время')}
          />
        </FilterBar>
        {!browsing ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-label text-muted-foreground font-medium">{tx('Например')}</span>
            <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap">
              {EXAMPLES.map((e) => (
                <ToggleChip key={e} on={false} onClick={() => setParam('q', e)} className="shrink-0">
                  {e}
                </ToggleChip>
              ))}
            </div>
          </div>
        ) : (
          <FilterSummary
            total={results.data?.length}
            loading={results.isFetching}
            activeCount={activeFilterCount(filters) + (filters.q ? 1 : 0)}
            noun={[tx('техника'), tx('техники'), tx('техник')]}
            onReset={() => setParams(new URLSearchParams(pickFor ? { pickFor } : {}), { replace: true })}
          />
        )}
      </section>

      {browsing ? (
        results.isLoading ? (
          <Skeleton className="rounded-card h-60" />
        ) : results.data?.length ? (
          <TechniqueList
            items={results.data}
            meta={meta.data}
            pickFor={pickFor}
            onPick={onPick}
            picking={picking}
          />
        ) : (
          <EmptyState
            icon={<SearchX className="size-6" />}
            title={tx('Ничего не нашлось')}
            description={tx('Попробуйте описать запрос иначе или убрать фильтры')}
          />
        )
      ) : recents.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-title font-semibold">{tx('Недавние')}</h2>
          <TechniqueList
            items={recents}
            meta={meta.data}
            pickFor={pickFor}
            onPick={onPick}
            picking={picking}
          />
        </section>
      ) : null}
    </Page>
  );
}
