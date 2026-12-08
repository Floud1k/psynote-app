import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Card, SearchField, Skeleton } from '@/shared/ui';
import { PageHeader } from '@/shared/data-ui';
import { useSearchLab, useVocabulary } from '@/entities/admin/api';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';
import { CatalogTabs } from './CatalogTabs';
import { tx } from '@/shared/i18n';

const EXAMPLES = [
  tx('Клиентка в остром стрессе, плачет'),
  tx('Подросток 14 лет, гнев'),
  tx('Пара, ссоры из-за денег'),
  tx('паника 5 минут без материалов'),
];

function Chips({ items, tone = 'bg-cta/12 text-cta' }: { items: string[]; tone?: string }): ReactNode {
  if (!items.length) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((x) => (
        <span key={x} className={`text-label rounded-full px-2 py-0.5 font-medium ${tone}`}>
          {x}
        </span>
      ))}
    </span>
  );
}

export default function SearchLabPage(): ReactNode {
  const [q, setQ] = useState('');
  const { data, isFetching } = useSearchLab(q);
  const vocab = useVocabulary();
  const label = (id: string) => vocab.data?.concepts.find((c) => c.id === id)?.label ?? id;
  const p = data?.parsed;
  return (
    <AdminPage>
      <PageHeader
        title={tx('Лаборатория поиска')}
        breadcrumbs={[ADMIN_CRUMB, { label: tx('Каталог техник'), to: '/admin/catalog/techniques' }]}
        description={tx(
          'Как поиск разбирает запрос и почему техники стоят в таком порядке. Учитывает текущие словари каталога.',
        )}
      />
      <CatalogTabs />
      <Card className="flex flex-col gap-3 p-4">
        <SearchField
          value={q}
          onChange={setQ}
          label={tx('Запрос')}
          maxLength={500}
          placeholder={tx('Опишите ситуацию клиента')}
        />
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLES.map((e) => (
            <button
              key={e}
              type="button"
              className="bg-paper-sunk hover:bg-glass-fill text-label rounded-full px-3 py-1"
              onClick={() => setQ(e)}
            >
              {e}
            </button>
          ))}
        </div>
      </Card>
      {!q.trim() ? null : !data ? (
        <Skeleton className="rounded-card h-64" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]" aria-busy={isFetching}>
          <Card className="flex flex-col gap-3 p-5">
            <h2 className="text-item font-semibold">{tx('Разбор запроса')}</h2>
            <dl className="text-meta grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-2.5">
              <dt className="text-muted-foreground">{tx('Концепты')}</dt>
              <dd>
                <Chips items={p!.concepts.map(label)} />
              </dd>
              <dt className="text-muted-foreground">{tx('Форматы')}</dt>
              <dd>
                <Chips items={p!.formats} tone="bg-info-wash text-info" />
              </dd>
              <dt className="text-muted-foreground">{tx('Направления')}</dt>
              <dd>
                <Chips items={p!.modalities} tone="bg-good-wash text-good" />
              </dd>
              <dt className="text-muted-foreground">{tx('Слова')}</dt>
              <dd>
                <Chips items={p!.words} tone="bg-paper-sunk text-ink" />
              </dd>
              <dt className="text-muted-foreground">{tx('До минут')}</dt>
              <dd>{p!.maxMinutes ?? '—'}</dd>
              <dt className="text-muted-foreground">{tx('Возраст ребёнка')}</dt>
              <dd>{p!.childAge ?? '—'}</dd>
              <dt className="text-muted-foreground">{tx('Без материалов')}</dt>
              <dd>{p!.noMaterials ? tx('да') : tx('нет')}</dd>
            </dl>
            <details>
              <summary className="text-label text-muted-foreground cursor-pointer">JSON</summary>
              <pre className="bg-paper-sunk rounded-well font-code text-caption mt-2 overflow-x-auto p-3">
                {JSON.stringify(p, null, 2)}
              </pre>
            </details>
          </Card>
          <Card className="flex flex-col gap-2 p-5">
            <h2 className="text-item font-semibold">
              {tx('Выдача ·')} {data.hits.length}
            </h2>
            {data.hits.length === 0 ? (
              <p className="text-meta text-muted-foreground">{tx('Ничего не найдено.')}</p>
            ) : null}
            <ol className="flex flex-col gap-1.5">
              {data.hits.map((h, i) => (
                <li
                  key={h.slug}
                  className="bg-paper-sunk rounded-well flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
                >
                  <span className="text-muted-foreground text-meta w-6 tabular-nums">{i + 1}</span>
                  <Link
                    to={`/admin/catalog/techniques?q=${encodeURIComponent(h.slug)}`}
                    className="text-control hover:text-cta min-w-0 flex-1 font-medium"
                  >
                    {h.title}
                  </Link>
                  <Chips items={h.reasons} />
                  <span className="font-code text-label tabular-nums">{h.score.toFixed(2)}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      )}
    </AdminPage>
  );
}
