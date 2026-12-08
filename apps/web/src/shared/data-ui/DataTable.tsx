import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { cn, Skeleton, useCompact } from '@/shared/ui';
import {
  alignClass,
  cellClass,
  cellPad,
  emptyClass,
  headClass,
  rowClass,
  tableClass,
  tableFrame,
  typeAlign,
  typeCellClass,
  type ColumnType,
} from './table-theme';
import { tx } from '@/shared/i18n';

export interface Column<T> {
  key: string;
  header: string;
  type?: ColumnType;
  cell: (row: T) => ReactNode;
  /** Value to sort by; without it the column is not sortable. */
  sortValue?: (row: T) => string | number | null;
  /** Hidden in the phone card view. */
  hideOnCards?: boolean;
  className?: string;
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string;
  loading?: boolean;
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
  dense?: boolean;
  /** Card title on phones (defaults to the first column). */
  cardTitle?: (row: T) => ReactNode;
  caption?: string;
}

type Sort = { key: string; dir: 1 | -1 } | null;

/**
 * Plain, typed table in the kit's look (TABLES.md rules): numbers right-aligned, no zebra, hover rows.
 * On phones the rows turn into cards so nothing scrolls sideways.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  empty = tx('Ничего не найдено'),
  onRowClick,
  dense,
  cardTitle,
  caption,
}: Props<T>): ReactNode {
  const compact = useCompact();
  const [sort, setSort] = useState<Sort>(null);
  const sorted = useMemo(() => {
    if (!rows || !sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const get = col.sortValue;
    return [...rows].sort((a, b) => {
      const x = get(a);
      const y = get(b);
      if (x === y) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (
        (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ru')) *
        sort.dir
      );
    });
  }, [rows, sort, columns]);

  if (loading && !rows)
    return (
      <div className={cn(tableFrame, 'flex flex-col gap-2 p-4')} aria-busy>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );

  if (!sorted?.length)
    return <div className={cn(tableFrame, emptyClass, 'p-6 text-center text-meta')}>{empty}</div>;

  if (compact)
    return (
      <ul className="flex flex-col gap-2" aria-label={caption}>
        {sorted.map((row) => (
          <li
            key={rowKey(row)}
            className={cn(tableFrame, 'p-4', onRowClick && 'cursor-pointer active:opacity-80')}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            <div className="text-item mb-2 font-semibold">{(cardTitle ?? columns[0]!.cell)(row)}</div>
            <dl className="text-meta grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {columns
                .slice(cardTitle ? 0 : 1)
                .filter((c) => !c.hideOnCards && c.type !== 'actions')
                .map((c) => (
                  <div key={c.key} className="contents">
                    <dt className="text-muted-foreground">{c.header}</dt>
                    <dd className="min-w-0 text-right">{c.cell(row)}</dd>
                  </div>
                ))}
            </dl>
            {columns
              .filter((c) => c.type === 'actions')
              .map((c) => (
                <div key={c.key} className="mt-2 flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                  {c.cell(row)}
                </div>
              ))}
          </li>
        ))}
      </ul>
    );

  const pad = dense ? cellPad.dense : cellPad.comfortable;
  return (
    <div className={tableFrame}>
      <div className="overflow-x-auto">
        <table className={tableClass}>
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead>
            <tr>
              {columns.map((c) => {
                const type = c.type ?? 'text';
                const active = sort?.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    className={cn(headClass, pad, alignClass[typeAlign[type]], c.className)}
                    aria-sort={active ? (sort!.dir === 1 ? 'ascending' : 'descending') : undefined}
                  >
                    {c.sortValue ? (
                      <button
                        type="button"
                        className="hover:text-ink inline-flex items-center gap-1"
                        onClick={() =>
                          setSort(
                            active
                              ? sort!.dir === 1
                                ? { key: c.key, dir: -1 }
                                : null
                              : { key: c.key, dir: 1 },
                          )
                        }
                      >
                        {c.header}
                        {active ? (
                          sort!.dir === 1 ? (
                            <ArrowUp className="size-3.5" />
                          ) : (
                            <ArrowDown className="size-3.5" />
                          )
                        ) : null}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr
                key={rowKey(row)}
                className={cn(rowClass, onRowClick && 'cursor-pointer')}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
              >
                {columns.map((c) => {
                  const type = c.type ?? 'text';
                  return (
                    <td
                      key={c.key}
                      className={cn(
                        cellClass,
                        pad,
                        alignClass[typeAlign[type]],
                        typeCellClass[type],
                        c.className,
                      )}
                      onClick={type === 'actions' ? (e) => e.stopPropagation() : undefined}
                    >
                      {c.cell(row)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
