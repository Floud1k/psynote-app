import { CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { dayMonth, monthTitle, WEEKDAYS_SHORT } from '@/shared/lib/dates';

import { cn } from './cn.js';
import { ResponsivePopover } from './responsive-popover.js';
import { tx } from '@/shared/i18n';

/* ───────────── pure helpers (wall-clock strings, no time zones) ───────────── */

const pad = (n: number) => String(n).padStart(2, '0');
const key = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

export function todayKey(now = new Date()): string {
  return key(now.getFullYear(), now.getMonth(), now.getDate());
}

/** 6×7 grid of dates for a month, weeks starting on Monday. */
export function monthGrid(year: number, month: number): { date: string; inMonth: boolean }[] {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + 6) % 7; // Monday = 0
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(Date.UTC(year, month, 1 - offset + i));
    return {
      date: key(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
      inMonth: d.getUTCMonth() === month,
    };
  });
}

export function formatDateLabel(value: string): string {
  return dayMonth(value, todayKey());
}

/** Monday-first short weekday names in the UI language. */
const WEEK = [1, 2, 3, 4, 5, 6, 0].map((d) => WEEKDAYS_SHORT[d]!);

const TRIGGER =
  'bg-paper-sunk text-ink rounded-field text-control flex h-10 w-full min-w-0 items-center gap-2 px-3 text-left transition-shadow ' +
  'hover:bg-glass-fill focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50';

interface FieldProps {
  id?: string;
  className?: string;
  disabled?: boolean;
  invalid?: boolean;
  placeholder?: string;
  'aria-label'?: string;
  'aria-describedby'?: string | undefined;
  /** Sheet title on phones (defaults to the aria-label). */
  title?: string;
}

/* ───────────── DateField ───────────── */

export interface DateFieldProps extends FieldProps {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  /** Offer "Очистить" (for optional dates). */
  clearable?: boolean;
}

export function DateField({
  value,
  onChange,
  min,
  max,
  clearable,
  placeholder = tx('Выберите дату'),
  title,
  className,
  invalid,
  ...field
}: DateFieldProps): ReactNode {
  const [open, setOpen] = useState(false);
  const today = todayKey();
  const base = value || today;
  const [view, setView] = useState({ y: +base.slice(0, 4), m: +base.slice(5, 7) - 1 });
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    if (value) setView({ y: +value.slice(0, 4), m: +value.slice(5, 7) - 1 });
  }
  const shift = (n: number) =>
    setView((v) => {
      const d = new Date(Date.UTC(v.y, v.m + n, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });
  const allowed = (d: string) => (!min || d >= min) && (!max || d <= max);
  const pick = (d: string) => {
    if (!allowed(d)) return;
    onChange(d);
    setOpen(false);
  };
  const tomorrow = (() => {
    const t = new Date();
    t.setDate(t.getDate() + 1);
    return todayKey(t);
  })();

  return (
    <ResponsivePopover
      open={open}
      onOpenChange={setOpen}
      title={title ?? field['aria-label'] ?? tx('Дата')}
      align="start"
      className="w-[19.5rem] p-3"
      trigger={
        <button
          type="button"
          {...field}
          aria-invalid={invalid ?? undefined}
          className={cn(TRIGGER, invalid && 'bg-bad-wash', className)}
        >
          <CalendarDays className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <span className={cn('min-w-0 flex-1 truncate', !value && 'text-muted-foreground')}>
            {value ? formatDateLabel(value) : placeholder}
          </span>
        </button>
      }
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            aria-label={tx('Предыдущий месяц')}
            onClick={() => shift(-1)}
            className="hover:bg-glass-fill grid size-8 place-items-center rounded-full"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="text-title font-semibold capitalize" aria-live="polite">
            {monthTitle(`${view.y}-${String(view.m + 1).padStart(2, '0')}`)}
          </span>
          <button
            type="button"
            aria-label={tx('Следующий месяц')}
            onClick={() => shift(1)}
            className="hover:bg-glass-fill grid size-8 place-items-center rounded-full"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
        <div
          className="grid grid-cols-7 gap-0.5"
          role="grid"
          aria-label={monthTitle(`${view.y}-${String(view.m + 1).padStart(2, '0')}`)}
        >
          {WEEK.map((w, i) => (
            <span
              key={w}
              className={cn(
                'text-caption py-1 text-center font-medium',
                i > 4 ? 'text-bad/70' : 'text-muted-foreground',
              )}
            >
              {w}
            </span>
          ))}
          {monthGrid(view.y, view.m).map(({ date, inMonth }) => {
            const selected = date === value;
            const isToday = date === today;
            const ok = allowed(date);
            return (
              <button
                key={date}
                type="button"
                disabled={!ok}
                aria-pressed={selected}
                aria-current={isToday ? 'date' : undefined}
                aria-label={formatDateLabel(date)}
                onClick={() => pick(date)}
                className={cn(
                  'text-control relative grid aspect-square place-items-center rounded-full tabular-nums transition-colors',
                  selected
                    ? 'bg-cta text-on-cta shadow-cta font-semibold'
                    : isToday
                      ? 'text-cta bg-cta/10 font-semibold'
                      : inMonth
                        ? 'text-ink hover:bg-glass-fill'
                        : 'text-muted-foreground/50 hover:bg-glass-fill',
                  !ok && 'pointer-events-none opacity-30',
                )}
              >
                {+date.slice(8, 10)}
              </button>
            );
          })}
        </div>
        <div className="border-line flex items-center gap-1 border-t pt-2">
          {allowed(today) ? <QuickButton onClick={() => pick(today)}>{tx('Сегодня')}</QuickButton> : null}
          {allowed(tomorrow) ? (
            <QuickButton onClick={() => pick(tomorrow)}>{tx('Завтра')}</QuickButton>
          ) : null}
          {clearable && value ? (
            <QuickButton
              className="text-muted-foreground ml-auto"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              {tx('Очистить')}
            </QuickButton>
          ) : null}
        </div>
      </div>
    </ResponsivePopover>
  );
}

function QuickButton({
  children,
  onClick,
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  className?: string;
}): ReactNode {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('text-label text-cta hover:bg-cta/10 rounded-full px-3 py-1.5 font-semibold', className)}
    >
      {children}
    </button>
  );
}

/* ───────────── TimeField ───────────── */

export interface TimeFieldProps extends FieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Minute step of the list (default 5). */
  step?: number;
}

const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));

export function TimeField({
  value,
  onChange,
  step = 5,
  placeholder = tx('Время'),
  title,
  className,
  invalid,
  ...field
}: TimeFieldProps): ReactNode {
  const [open, setOpen] = useState(false);
  const [h, m] = value ? (value.split(':') as [string, string]) : ['', ''];
  const grid = Array.from({ length: Math.ceil(60 / step) }, (_, i) => pad(i * step));
  // A value off the step (e.g. 10:07) stays visible and selected.
  const minutes = m && !grid.includes(m) ? [...grid, m].sort() : grid;
  const set = (hh: string, mm: string, close: boolean) => {
    onChange(`${hh}:${mm}`);
    if (close) setOpen(false);
  };

  return (
    <ResponsivePopover
      open={open}
      onOpenChange={setOpen}
      title={title ?? field['aria-label'] ?? tx('Время')}
      align="start"
      className="w-56 p-2"
      trigger={
        <button
          type="button"
          {...field}
          aria-invalid={invalid ?? undefined}
          className={cn(TRIGGER, invalid && 'bg-bad-wash', className)}
        >
          <Clock className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <span className={cn('min-w-0 flex-1 truncate tabular-nums', !value && 'text-muted-foreground')}>
            {value || placeholder}
          </span>
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <Column
          label={tx('Часы')}
          items={HOURS}
          selected={h}
          open={open}
          onPick={(hh) => set(hh, m || '00', false)}
        />
        <Column
          label={tx('Минуты')}
          items={minutes}
          selected={m}
          open={open}
          onPick={(mm) => set(h || '09', mm, true)}
        />
      </div>
    </ResponsivePopover>
  );
}

function Column({
  label,
  items,
  selected,
  open,
  onPick,
}: {
  label: string;
  items: string[];
  selected: string;
  open: boolean;
  onPick: (v: string) => void;
}): ReactNode {
  const list = useRef<HTMLDivElement>(null);
  // Bring the picked value into view when the picker opens.
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      list.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: 'center' });
    }, 30);
    return () => window.clearTimeout(t);
  }, [open]);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-caption text-muted-foreground text-center font-medium">{label}</span>
      <div
        ref={list}
        className="flex max-h-60 flex-col gap-0.5 overflow-y-auto overscroll-contain"
        role="listbox"
        aria-label={label}
      >
        {items.map((v) => (
          <button
            key={v}
            type="button"
            role="option"
            aria-selected={v === selected}
            aria-pressed={v === selected}
            onClick={() => onPick(v)}
            className={cn(
              'text-control shrink-0 rounded-well py-2 text-center tabular-nums transition-colors',
              v === selected ? 'bg-cta text-on-cta font-semibold' : 'hover:bg-glass-fill',
            )}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
