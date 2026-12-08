import { useState, type ReactNode } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Button, ResponsivePopover, Select, Spinner, cn, useMediaQuery } from '@/shared/ui';
import { plural } from '@/shared/lib/plural';
import { tx } from '@/shared/i18n';

/**
 * Compact filtering: one row of a search box and "pill" pickers that apply at once.
 * A picked pill is tinted and shows its value, so the active filters are visible at a glance;
 * the summary line below says how many results there are and offers a reset.
 */
export function FilterBar({
  children,
  className,
  activeCount = 0,
}: {
  children: ReactNode;
  className?: string;
  /** Active filters, shown as a badge on the phone "Фильтры" button. */
  activeCount?: number;
}): ReactNode {
  const compact = useMediaQuery('(max-width: 639.98px)');
  const [open, setOpen] = useState(false);

  if (compact)
    // Phones: one "Фильтры" button; the pickers live in a bottom sheet, full width, thumb-sized.
    return (
      <ResponsivePopover
        open={open}
        onOpenChange={setOpen}
        title={tx('Фильтры')}
        trigger={
          <button
            type="button"
            className={cn(
              'text-control inline-flex h-10 items-center gap-2 self-start rounded-full px-4 font-medium',
              activeCount ? 'bg-cta/12 text-cta' : 'bg-paper shadow-paper text-ink',
              className,
            )}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            {tx('Фильтры')}
            {activeCount ? (
              <span className="bg-cta text-on-cta text-caption grid size-5 place-items-center rounded-full font-semibold tabular-nums">
                {activeCount}
              </span>
            ) : null}
          </button>
        }
      >
        <div className="flex flex-col gap-2.5 pb-2 [&_[role=combobox]]:h-12 [&_[role=combobox]]:w-full [&_[role=combobox]]:max-w-none [&_[role=combobox]]:rounded-field [&>*]:w-full">
          {children}
        </div>
        <Button className="mt-2 w-full" onClick={() => setOpen(false)}>
          {tx('Показать')}
        </Button>
      </ResponsivePopover>
    );

  return <div className={cn('flex flex-wrap items-center gap-2', className)}>{children}</div>;
}

export interface FilterPillProps<T extends string> {
  /** What the pill filters by; shown while nothing is picked. */
  label: string;
  value: T | '';
  options: readonly { value: T; label: string }[];
  onChange: (value: T | '') => void;
  /** Label of the "no filter" option (default «Все»). */
  allLabel?: string;
  /** A pill that always has a value (sorting): never tinted as a filter. */
  neutral?: boolean;
}

export function FilterPill<T extends string>({
  label,
  value,
  options,
  onChange,
  allLabel = tx('Все'),
  neutral,
}: FilterPillProps<T>): ReactNode {
  const active = !neutral && value !== '';
  const all = neutral ? options : [{ value: '' as T, label: allLabel }, ...options];
  return (
    <Select<T>
      title={label}
      placeholder={label}
      options={all.map((o) => ({ value: o.value, label: o.label }))}
      // Nothing picked → the pill shows its own label instead of «Все».
      value={value === '' ? undefined : value}
      onValueChange={(v) => onChange(v)}
      className={cn(
        'h-9 w-auto max-w-64 rounded-full pr-2.5 pl-3.5 font-medium',
        active
          ? 'bg-cta/12 text-cta hover:bg-cta/18 [&_svg]:text-cta'
          : 'bg-paper shadow-paper [&>span]:text-ink/85',
      )}
    />
  );
}

/** "Найдено 12" + reset; announces changes to screen readers. */
export function FilterSummary({
  total,
  loading,
  activeCount,
  onReset,
  noun = [tx('результат'), tx('результата'), tx('результатов')],
}: {
  total: number | undefined;
  loading?: boolean;
  activeCount: number;
  onReset: () => void;
  noun?: readonly [string, string, string];
}): ReactNode {
  return (
    <div
      className="text-meta text-muted-foreground flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1"
      aria-live="polite"
    >
      {total !== undefined ? (
        <span className="inline-flex items-center gap-2">
          <span>
            {tx('Найдено')} <span className="text-ink font-semibold tabular-nums">{total}</span>{' '}
            {plural(total, noun)}
          </span>
          {/* The count stays put while a new result loads; only a small spinner fades in. */}
          <Spinner className={cn('size-3.5 transition-opacity duration-200', loading ? 'opacity-100' : 'opacity-0')} />
        </span>
      ) : loading ? (
        <span className="inline-flex items-center gap-2">
          <Spinner className="size-3.5" /> {tx('Ищем…')}
        </span>
      ) : null}
      {activeCount > 0 ? (
        <Button variant="ghost" size="sm" onClick={onReset} className="-ml-1">
          <RotateCcw className="size-3.5" aria-hidden /> {tx('Сбросить')}{' '}
          {activeCount > 1 ? tx('фильтры ({{v0}})', { v0: activeCount }) : tx('фильтр')}
        </Button>
      ) : null}
    </div>
  );
}
