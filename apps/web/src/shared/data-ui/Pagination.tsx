import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Select } from '@/shared/ui';
import { pageWindow } from './helpers';
import { tx } from '@/shared/i18n';

interface Props {
  /** Номер страницы с 1. */
  page: number;
  pageCount: number;
  totalCount: number;
  pageSize: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export function Pagination({
  page,
  pageCount,
  totalCount,
  pageSize,
  pageSizeOptions = [20, 50, 100, 200],
  onPageChange,
  onPageSizeChange,
}: Props): ReactNode {
  const from = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalCount);

  return (
    <div className="text-meta flex flex-wrap items-center gap-3">
      <span className="text-muted-foreground">
        {tx('Показаны')} {from}–{to} {tx('из')} {totalCount}
      </span>
      <span className="flex-1" />
      {onPageSizeChange ? (
        <Select
          title={tx('Строк на странице')}
          className="w-28"
          options={pageSizeOptions.map((size) => ({ value: String(size), label: String(size) }))}
          value={String(pageSize)}
          onValueChange={(value) => onPageSizeChange(Number(value))}
        />
      ) : null}
      {pageCount > 1 ? (
        <nav aria-label={tx('Страницы')} className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label={tx('Предыдущая')}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          {pageWindow(page, pageCount).map((item, index) =>
            item === 'gap' ? (
              <span key={`gap-${index}`} className="text-muted-foreground px-1">
                …
              </span>
            ) : (
              <Button
                key={item}
                variant={item === page ? 'default' : 'ghost'}
                size="sm"
                className="min-w-7.5 px-2"
                aria-current={item === page ? 'page' : undefined}
                onClick={() => onPageChange(item)}
              >
                {item}
              </Button>
            ),
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
            aria-label={tx('Следующая')}
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
