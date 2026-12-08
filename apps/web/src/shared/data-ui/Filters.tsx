import { useId, useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { ChevronDown, RotateCcw, Search } from 'lucide-react';
import { Button, Checkbox, cn } from '@/shared/ui';
import { tx } from '@/shared/i18n';

/*
 * Единый вид фильтров списков (плотность и порядок — как у форм старой CRM: 6 колонок на 1440, поля сразу видны).
 *
 *  <FilterPanel onSubmit={apply} title="Фильтр">  — карточка (p-4, gap-3); с onSubmit это <form>: Enter применяет;
 *                                              с title — заголовок «Фильтр», по клику панель сворачивается
 *    <FilterGrid>                            — сетка колонок по ≥9.5rem (не «прыгает» от содержимого)
 *      <FilterField label="…">…</FilterField>  — подпись в одну строку фиксированной высоты, контрол h-9
 *      <FilterField label="Период" span={2}><DateRangeField …/></FilterField>
 *      <FilterCheck label="…" … />            — галочка на уровне полей
 *    </FilterGrid>
 *    <FilterSection title="…">…</FilterSection>  — сворачиваемая группа полей (если она была в старом экране)
 *    <FilterActions onReset={…} start={…} end={…} />  — всегда последняя строка, кнопки справа (как в старой CRM):
 *        слева start («Открыть фильтр»), справа end (экспорт) → «Применить» → «Сбросить» → доп. кнопки
 *  </FilterPanel>
 */

interface PanelProps {
  children: ReactNode;
  /** Есть — панель становится формой: «Применить» и Enter в любом поле вызывают его. */
  onSubmit?: () => void;
  /** Заголовок панели («Фильтр»). С ним панель сворачивается по клику на заголовок (как панель фильтра старой CRM). */
  title?: string;
  /** Свёрнута ли панель с заголовком изначально (по умолчанию — развёрнута, как в старой CRM). */
  defaultCollapsed?: boolean;
  /** Подпись для скринридера (по умолчанию — title или «Фильтры»). */
  label?: string;
  className?: string;
}

/** Контролы кита высотой h-10 внутри панели фильтра — компактные h-9 (как кнопки), плотность как у старой формы. */
const COMPACT = '[&_.h-10]:h-9';

export function FilterPanel({
  children,
  onSubmit,
  title,
  defaultCollapsed,
  label,
  className,
}: PanelProps): ReactNode {
  const [collapsed, setCollapsed] = useState(Boolean(defaultCollapsed));
  const bodyId = useId();
  const classes = cn(
    'bg-paper rounded-card shadow-paper flex min-w-0 flex-col gap-3 p-4',
    COMPACT,
    className,
  );
  const content = title ? (
    <>
      <button
        type="button"
        aria-expanded={!collapsed}
        aria-controls={bodyId}
        onClick={() => setCollapsed(!collapsed)}
        className="text-title hover:text-cta -my-1 flex w-full items-center gap-2 py-1 text-left font-semibold"
      >
        {title}
        <span className="flex-1" />
        <ChevronDown
          className={cn('text-muted-foreground size-4 transition-transform', !collapsed && 'rotate-180')}
          aria-hidden
        />
      </button>
      {/* Свёрнутая форма остаётся в DOM: значения не теряются, «Применить» отправляет их как раньше. */}
      <div id={bodyId} className={cn('flex min-w-0 flex-col gap-3', collapsed && 'hidden')}>
        {children}
      </div>
    </>
  ) : (
    children
  );

  if (!onSubmit) {
    return (
      <section className={classes} aria-label={label ?? title ?? tx('Фильтры')}>
        {content}
      </section>
    );
  }

  return (
    <form
      className={classes}
      aria-label={label ?? title ?? tx('Фильтры')}
      noValidate
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {content}
    </form>
  );
}

/**
 * Сетка полей: столько колонок по ≥9.5rem, сколько помещается (6 на 1440, как col-md-2 старой формы); ширина колонок
 * одинакова и не зависит от значений. Поля с span={2} занимают две колонки, если их хотя бы две (контейнерный запрос —
 * без переполнения на телефоне). dense — заполнять дыры, оставленные широкими полями (меняет порядок полей).
 */
export function FilterGrid({
  children,
  className,
  dense,
}: {
  children: ReactNode;
  className?: string;
  dense?: boolean;
}): ReactNode {
  return (
    <div className="@container min-w-0">
      <div
        className={cn(
          'grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] items-start gap-x-3 gap-y-3',
          dense && 'grid-flow-row-dense',
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

const SPAN = {
  1: '',
  2: '@min-[19.75rem]:col-span-2',
  3: '@min-[19.75rem]:col-span-2 @min-[30rem]:col-span-3',
  full: 'col-span-full',
} as const;

export type FilterSpan = keyof typeof SPAN;

export interface FilterControlProps {
  id: string;
  invalid: boolean;
  'aria-describedby': string | undefined;
}

interface FieldProps {
  /** Подпись поля. Без неё оставляется пустая строка той же высоты — контрол стоит на одной линии с соседями. */
  label?: ReactNode;
  hint?: ReactNode;
  /** Ошибка поля (показывать только после первой отправки формы). */
  error?: string | null;
  span?: FilterSpan;
  /** Контрол — не поле ввода (галочки, кнопки-чипы): выравнивается по высоте поля ввода. */
  inline?: boolean;
  required?: boolean;
  className?: string;
  /** Узел или функция, получающая id/aria для контрола (как FormField кита). */
  children: ReactNode | ((props: FilterControlProps) => ReactNode);
  /** data-field — имя параметра фильтра (для тестов и сверки). */
  name?: string;
  /** id контрола, если он передан узлом (а не функцией) — чтобы подпись была связана с полем. */
  htmlFor?: string;
}

export function FilterField({
  label,
  hint,
  error,
  span = 1,
  inline,
  required,
  className,
  children,
  name,
  htmlFor,
}: FieldProps): ReactNode {
  const id = useId();
  const describedId = `${id}-note`;
  const note = error || hint;
  const control =
    typeof children === 'function'
      ? (children as (props: FilterControlProps) => ReactNode)({
          id,
          invalid: Boolean(error),
          'aria-describedby': note ? describedId : undefined,
        })
      : children;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1', SPAN[span], className)} data-field={name}>
      {label ? (
        <label
          htmlFor={typeof children === 'function' ? id : htmlFor}
          className="text-label text-ink flex h-4 min-w-0 items-center gap-0.5 font-medium"
          title={typeof label === 'string' ? label : undefined}
        >
          <span className="truncate">{label}</span>
          {required ? (
            <span className="text-destructive" aria-hidden>
              *
            </span>
          ) : null}
        </label>
      ) : (
        <span className="h-4" aria-hidden />
      )}
      {inline ? (
        <div className="flex min-h-9 min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">{control}</div>
      ) : (
        control
      )}
      {note ? (
        <p
          id={describedId}
          role={error ? 'alert' : undefined}
          className={cn('text-caption', error ? 'text-destructive' : 'text-muted-foreground')}
        >
          {note}
        </p>
      ) : null}
    </div>
  );
}

/** Галочка в сетке фильтров — на одной линии с полями ввода. */
export function FilterCheck({
  label,
  checked,
  onCheckedChange,
  hint,
  span,
  name,
  disabled,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  hint?: ReactNode;
  span?: FilterSpan;
  name?: string;
  disabled?: boolean;
}): ReactNode {
  return (
    <FilterField inline hint={hint} span={span} name={name}>
      <Checkbox label={label} checked={checked} disabled={disabled} onCheckedChange={onCheckedChange} />
    </FilterField>
  );
}

interface ActionsProps {
  /** Подпись основной кнопки; false — без неё (фильтры применяются сразу, как строка фильтров грида). */
  submit?: string | false;
  /** Иконка основной кнопки (у экранов поиска — лупа). */
  submitIcon?: 'search' | null;
  submitting?: boolean;
  /** «Сбросить»: что именно сбрасывается — решает экран (очистить отбор / вернуть применённые значения). */
  onReset?: () => void;
  resetLabel?: string;
  /** Нечего сбрасывать — кнопка видна, но неактивна (строка не меняет вид). */
  resetDisabled?: boolean;
  /** Доп. кнопки после «Сбросить» (напр. «Очистить всё»). */
  children?: ReactNode;
  /** Слева в строке: «Открыть фильтр» (FilterToggle), пояснения. */
  start?: ReactNode;
  /** Справа перед «Применить»: экспорт и прочие действия над отбором. */
  end?: ReactNode;
  className?: string;
}

/**
 * Строка действий фильтра — всегда последняя строка панели. Кнопки справа, как в панели фильтра старой CRM:
 * [start] … [end] [Применить] [Сбросить] [children].
 */
export function FilterActions({
  submit,
  submitIcon,
  submitting,
  onReset,
  resetLabel,
  resetDisabled,
  children,
  start,
  end,
  className,
}: ActionsProps): ReactNode {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      {start ? <div className="flex flex-wrap items-center gap-2">{start}</div> : null}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
        {end}
        {submit !== false ? (
          <Button type="submit" loading={submitting}>
            {submitIcon === 'search' ? <Search className="size-4" aria-hidden /> : null}
            {submit ?? tx('Применить')}
          </Button>
        ) : null}
        {onReset ? (
          <Button type="button" variant="secondary" disabled={resetDisabled} onClick={onReset}>
            <RotateCcw className="size-4" aria-hidden />
            {resetLabel ?? tx('Сбросить')}
          </Button>
        ) : null}
        {children}
      </div>
    </div>
  );
}

interface SectionProps {
  title: string;
  /** Сколько полей раздела заполнено — бейдж у заголовка. */
  count?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

/** Сворачиваемая группа полей (разделы фильтра заказов, расширенный отбор). */
export function FilterSection({
  title,
  count,
  open,
  defaultOpen,
  onOpenChange,
  children,
}: SectionProps): ReactNode {
  const [own, setOwn] = useState(Boolean(defaultOpen));
  const expanded = open ?? own;
  const contentId = useId();

  return (
    <section className="border-line border-t pt-3">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => {
          setOwn(!expanded);
          onOpenChange?.(!expanded);
        }}
        className="text-title hover:text-cta flex w-full items-center gap-2 text-left font-semibold"
      >
        {title}
        {count ? (
          <span className="bg-cta text-on-cta text-caption grid size-5 place-items-center rounded-full">
            {count}
          </span>
        ) : null}
        <span className="flex-1" />
        <ChevronDown
          className={cn('text-muted-foreground size-4 transition-transform', expanded && 'rotate-180')}
          aria-hidden
        />
      </button>
      {expanded ? (
        <div id={contentId} className="animate-fade-in mt-3">
          {children}
        </div>
      ) : null}
    </section>
  );
}

/** «Открыть фильтр» / «Скрыть фильтр» — для экранов, где поля фильтра свёрнуты (статистика). Ставится в start. */
export function FilterToggle({
  open,
  onToggle,
  count,
}: {
  open: boolean;
  onToggle: () => void;
  count?: number;
}): ReactElement {
  return (
    <Button type="button" variant="ghost" aria-expanded={open} onClick={onToggle}>
      {open ? tx('Скрыть фильтр') : tx('Открыть фильтр')}
      {count ? (
        <span className="bg-cta text-on-cta text-caption grid size-5 place-items-center rounded-full">
          {count}
        </span>
      ) : null}
      <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
    </Button>
  );
}
