import { Hatted } from '@/shared/fx/SantaHat';
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/shared/ui';
import { tx } from '@/shared/i18n';

export interface Crumb {
  label: ReactNode;
  /** Нет — просто текст (раздел меню без своего экрана). */
  to?: string;
  /** Вместо ссылки — действие (переход в старый интерфейс и т. п.). */
  onClick?: () => void;
}

interface Props {
  title: ReactNode;
  /** Счётчик / подзаголовок в строке заголовка («Найдено: 12»). */
  meta?: ReactNode;
  /** Хлебные крошки над заголовком. */
  breadcrumbs?: Crumb[];
  /** Ссылка «назад» над заголовком (экраны просмотра/редактирования). */
  back?: { to: string; label: ReactNode };
  /** Кнопки справа, по центру строки заголовка: второстепенные — слева, главная — последней. */
  actions?: ReactNode;
  /** Строка под заголовком (описание экрана). */
  description?: ReactNode;
  className?: string;
}

/**
 * Заголовок экрана: крошки / «назад» (строка фиксированной высоты, есть всегда — заголовки разных экранов
 * стоят на одной высоте), заголовок + счётчик, справа — действия, выровненные по центру строки заголовка.
 * Пришли на экран с другого экрана SPA — перед крошками стрелка «Назад» (история вкладки: прежний экран
 * с его фильтрами, например статистика до перехода по ячейке).
 */
export function PageHeader({
  title,
  meta,
  breadcrumbs,
  back,
  actions,
  description,
  className,
}: Props): ReactNode {
  const showBack = false;
  const goBack = () => window.history.back();

  return (
    <header className={cn('flex min-w-0 flex-col gap-1', className)}>
      {!back && !showBack && !breadcrumbs?.length ? null : (
        <nav
          aria-label={tx('Навигация')}
          className="text-meta text-muted-foreground flex min-h-5 flex-wrap items-center gap-1"
        >
          {showBack ? (
            <>
              <button
                type="button"
                onClick={() => goBack()}
                className="hover:text-ink hover:bg-glass-fill -ml-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-medium transition-colors"
              >
                <ArrowLeft className="size-4" aria-hidden />
                {tx('Назад')}
              </button>
              {breadcrumbs?.length ? <span aria-hidden className="bg-line mx-1 h-3.5 w-px" /> : null}
            </>
          ) : null}
          {back ? (
            <Link to={back.to} className="hover:text-ink inline-flex items-center gap-1">
              <ChevronLeft className="size-4" aria-hidden />
              {back.label}
            </Link>
          ) : (
            breadcrumbs?.map((crumb, index) => (
              <Fragment key={index}>
                {index > 0 ? <ChevronRight className="size-3.5 opacity-60" aria-hidden /> : null}
                {crumb.to ? (
                  <Link to={crumb.to} className="hover:text-ink">
                    {crumb.label}
                  </Link>
                ) : crumb.onClick ? (
                  <button type="button" className="hover:text-ink" onClick={crumb.onClick}>
                    {crumb.label}
                  </button>
                ) : (
                  <span>{crumb.label}</span>
                )}
              </Fragment>
            ))
          )}
        </nav>
      )}
      {/* От md заголовок и действия — всегда одна строка: длинный заголовок переносится внутри своей колонки,
          а не сталкивает кнопки на следующую строку. */}
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 md:flex-nowrap">
        <div className="mr-auto flex min-w-0 flex-auto flex-wrap items-baseline gap-x-3 gap-y-1">
          {/* В избранное — прямо у заголовка (экран меню), по центру строки заголовка. */}
          <span className="flex min-w-0 items-center gap-1.5">
            <h1 className="text-hero font-bold tracking-tight break-words">
              <Hatted>{title}</Hatted>
            </h1>
          </span>
          {meta ? <span className="text-meta text-muted-foreground animate-reveal">{meta}</span> : null}
        </div>
        {actions ? (
          <div className="crm-actions ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2 md:max-w-[70%]">
            {actions}
          </div>
        ) : null}
      </div>
      {description ? <p className="text-meta text-muted-foreground">{description}</p> : null}
    </header>
  );
}
