/**
 * Единая типографика и раскладка таблиц CRM (правила — shared/crm-ui/TABLES.md).
 * DataTable собирает классы отсюда; таблицы, которые пока не на DataTable (статистика, DetailView,
 * вложенные таблицы диалогов), берут те же классы, чтобы выглядеть одинаково.
 */

export type ColumnType =
  | 'text'
  | 'id'
  | 'number'
  | 'money'
  | 'percent'
  | 'date'
  | 'datetime'
  | 'bool'
  | 'badge'
  | 'link'
  | 'code'
  | 'list'
  | 'actions';

export type ColumnAlign = 'left' | 'right' | 'center';

/** Ширина колонки: минимум (а у `truncate` — и предел строки). */
export type ColumnWidth = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export const alignClass: Record<ColumnAlign, string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

/** Выравнивание по типу: числа — вправо, флаги — по центру, действия — вправо. */
export const typeAlign: Record<ColumnType, ColumnAlign> = {
  text: 'left',
  id: 'left',
  number: 'right',
  money: 'right',
  percent: 'right',
  date: 'left',
  datetime: 'left',
  bool: 'center',
  badge: 'left',
  link: 'left',
  code: 'left',
  list: 'left',
  actions: 'right',
};

/** Классы ячейки (и заголовка) по типу. */
export const typeCellClass: Record<ColumnType, string> = {
  text: 'min-w-32 break-words',
  id: 'whitespace-nowrap tabular-nums',
  number: 'min-w-20 whitespace-nowrap tabular-nums',
  money: 'min-w-24 whitespace-nowrap tabular-nums',
  percent: 'min-w-20 whitespace-nowrap tabular-nums',
  date: 'whitespace-nowrap tabular-nums',
  datetime: 'whitespace-nowrap tabular-nums',
  bool: 'min-w-24 whitespace-nowrap [&>svg]:inline [&>svg]:align-[-3px]',
  badge: 'whitespace-nowrap',
  link: 'min-w-12 break-words',
  code: 'font-code text-label leading-[18px] whitespace-nowrap',
  list: 'min-w-32',
  actions: 'w-px whitespace-nowrap',
};

export const widthClass: Record<ColumnWidth, string> = {
  xs: 'min-w-16',
  sm: 'min-w-28',
  md: 'min-w-48',
  lg: 'min-w-64',
  xl: 'min-w-80',
};

/** Предел строки для `truncate` (дальше — «…» и подсказка с полным текстом). */
export const truncateClass: Record<ColumnWidth, string> = {
  xs: 'max-w-24',
  sm: 'max-w-48',
  md: 'max-w-64',
  lg: 'max-w-80',
  xl: 'max-w-md',
};

/** Рамка таблицы: карточка кита. */
export const tableFrame = 'bg-paper rounded-card shadow-paper relative overflow-hidden';

/** Сама таблица: размер текста строк — `text-meta` (13/18), цифры моноширинные там, где это числа. */
export const tableClass = 'text-meta w-full border-separate border-spacing-0';

/**
 * Заголовок: один стиль на весь SPA — 12.5px, полужирный, приглушённый, без капса;
 * длинные подписи переносятся (сбалансированно), а не растягивают таблицу на 4000px.
 */
export const headClass =
  'bg-paper-sunk text-muted-foreground border-line text-label border-b px-3 py-2 text-left align-bottom font-semibold text-balance';

/** Плотность строк: обычная — для списков операторов, плотная — для больших отчётов (статистика). */
export const cellPad = {
  comfortable: 'px-3 py-2.5',
  dense: 'px-2 py-1.5',
} as const;
export type TableDensity = keyof typeof cellPad;

/** Ячейка строки. Выравнивание по верху: многострочные ячейки не «плавают» по центру соседей. */
export const cellClass = 'border-line border-b align-top';

/** Строка: без «зебры», подсветка под курсором и выбранной строки. */
export const rowClass = 'hover:bg-paper-sunk/70 transition-colors';
export const selectedRowClass = 'bg-cta/8 hover:bg-cta/12';

/** Строка итогов (tfoot / «Итого:»). */
export const footClass = 'bg-paper-sunk border-line text-ink border-t align-top font-semibold';

/** Приглушённое пустое значение. */
export const emptyClass = 'text-muted-foreground';

/** Закреплённая колонка: непрозрачный фон и линия справа (под ней уезжают прокрученные колонки). */
export const stickyCellClass =
  'bg-paper shadow-[inset_-1px_0_0_var(--color-line)] group-hover/row:bg-[color-mix(in_srgb,var(--color-paper-sunk)_70%,var(--color-paper))]';

/** Тон строки из смысла данных (гарантия, набор, проблема…) — фон строки. */
export type RowTone = 'good' | 'bad' | 'warn';
export const rowToneClass: Record<RowTone, string> = {
  good: 'bg-good-wash',
  bad: 'bg-bad-wash',
  warn: 'bg-warn-wash',
};

/**
 * Закреплённая ячейка тонированной строки: тот же оттенок поверх непрозрачной бумаги (под ячейкой
 * прокручиваются колонки, поэтому прозрачный фон строки ей не подходит). Линия справа — как у stickyCellClass.
 */
export const stickyToneClass: Record<RowTone, string> = {
  good: 'shadow-[inset_-1px_0_0_var(--color-line)] [background:linear-gradient(var(--color-good-wash),var(--color-good-wash)),var(--color-paper)]',
  bad: 'shadow-[inset_-1px_0_0_var(--color-line)] [background:linear-gradient(var(--color-bad-wash),var(--color-bad-wash)),var(--color-paper)]',
  warn: 'shadow-[inset_-1px_0_0_var(--color-line)] [background:linear-gradient(var(--color-warn-wash),var(--color-warn-wash)),var(--color-paper)]',
};

/** Классы закреплённой ячейки: обычная или с тоном строки. */
export function stickyCell(tone?: RowTone | null): string {
  return tone ? stickyToneClass[tone] : stickyCellClass;
}

/**
 * Цвет строки из справочника (rowStyle → backgroundColor, напр. цвет статуса заказа) в закреплённой ячейке:
 * тот же цвет слоем поверх её непрозрачного фона.
 */
export function stickyTintStyle(backgroundColor: unknown): { backgroundImage: string } | undefined {
  return typeof backgroundColor === 'string' && backgroundColor !== ''
    ? { backgroundImage: `linear-gradient(${backgroundColor}, ${backgroundColor})` }
    : undefined;
}

/** Классы без `min-w-*` — когда у колонки задан `width`, минимум типа не нужен. */
export function withoutMinWidth(classes: string): string {
  return classes
    .split(/\s+/)
    .filter((name) => !/^min-w-/.test(name))
    .join(' ');
}
