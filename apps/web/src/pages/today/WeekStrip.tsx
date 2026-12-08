import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, WEEKDAYS_SHORT, weekday } from '@/shared/lib/dates';
import { plural } from '@/shared/lib/plural';
import { currentLocale, tx } from '@/shared/i18n';
import { Button, cn } from '@/shared/ui';
import { firstWeek, HORIZON, lastWeek, PAST, weekLabel, weekOf, weekRange } from './week';

/** Horizontal travel that turns the week (a light flick on a phone is enough). */
const SWIPE_MIN_DX = 40;

export interface StripDay {
  date: string;
  count: number | null;
  dayOff: string | null;
}

/**
 * Legacy home-screen week strip: ‹ 8–14 декабря · эта неделя › over seven day chips.
 * Weeks are 7-day blocks from today, PAST days back and up to the booking horizon; tapping a chip only selects
 * the day (the lists below follow), a horizontal swipe over the strip flips the week,
 * ←/→ on a chip moves the selection by a day.
 */
export function WeekStrip({
  today,
  offset,
  days,
  onSelect,
  onWeek,
}: {
  today: string;
  offset: number;
  days: StripDay[];
  onSelect: (offset: number) => void;
  onWeek: (week: number) => void;
}): ReactNode {
  const week = weekOf(offset);
  const { from, to } = weekRange(today, week);
  const label = weekLabel(from, to, currentLocale()) + (week === 0 ? ` · ${tx('эта неделя')}` : '');
  const selected = addDays(today, offset);
  const ref = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const swiped = useRef(false);
  const focusNext = useRef(false);

  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    ref.current?.querySelector<HTMLButtonElement>(`[data-date="${selected}"]`)?.focus();
  }, [selected, days]);

  const prev = () => week > firstWeek() && onWeek(week - 1);
  const next = () => week < lastWeek() && onWeek(week + 1);

  const begin = (x: number, y: number, id: number) => {
    swiped.current = false;
    swipe.current = { x, y, id };
  };
  const finish = (x: number, y: number, id: number) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== id) return;
    const dx = x - s.x;
    const dy = y - s.y;
    if (Math.abs(dx) < SWIPE_MIN_DX || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    swiped.current = true;
    if (dx < 0) next();
    else prev();
  };
  // Mouse: drag over the strip. Touch goes through touch events, which phones never cancel
  // half-way (pointer events on a button can be taken over by the browser's own gestures).
  const onDown = (e: PointerEvent) => e.pointerType === 'mouse' && begin(e.clientX, e.clientY, e.pointerId);
  const onUp = (e: PointerEvent) => e.pointerType === 'mouse' && finish(e.clientX, e.clientY, e.pointerId);
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0];
    if (e.touches.length === 1 && t) begin(t.clientX, t.clientY, t.identifier);
    else swipe.current = null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const t = e.changedTouches[0];
    if (t) finish(t.clientX, t.clientY, t.identifier);
  };

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const to = offset + step;
    if (to < -PAST || to > HORIZON) return;
    e.preventDefault();
    focusNext.current = true;
    onSelect(to);
  };

  return (
    <div
      data-no-swipe
      className="flex touch-pan-y flex-col gap-2"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => (swipe.current = null)}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={() => (swipe.current = null)}
      onClickCapture={(e) => {
        // A swipe that ends on a chip or an arrow must not also press it.
        if (swiped.current) {
          swiped.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="icon-sm"
          aria-label={tx('Предыдущая неделя')}
          disabled={week <= firstWeek()}
          onClick={prev}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <span className="text-control min-w-0 flex-1 truncate text-center font-semibold" aria-live="polite">
          {label}
        </span>
        <Button
          variant="secondary"
          size="icon-sm"
          aria-label={tx('Следующая неделя')}
          disabled={week >= lastWeek()}
          onClick={next}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div
        ref={ref}
        role="group"
        aria-label={tx('Неделя')}
        className="flex gap-1.5 select-none sm:gap-2"
        onKeyDown={onKey}
      >
        {days.map((d, i) => {
          const on = d.date === selected;
          const isToday = d.date === today;
          const n = d.count ?? 0;
          return (
            <button
              key={d.date}
              type="button"
              data-date={d.date}
              aria-pressed={on}
              aria-current={isToday ? 'date' : undefined}
              aria-label={[
                `${WEEKDAYS_SHORT[weekday(d.date)]} ${+d.date.slice(8, 10)}`,
                d.dayOff ?? (n ? `${n} ${plural(n, ['запись', 'записи', 'записей'])}` : null),
              ]
                .filter(Boolean)
                .join(', ')}
              tabIndex={on ? 0 : -1}
              onClick={() => onSelect(week * 7 + i)}
              className={cn(
                'rounded-well flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 transition-colors duration-150',
                'focus-visible:ring-cta focus-visible:ring-2 focus-visible:outline-none',
                on
                  ? 'bg-cta text-on-cta shadow-cta'
                  : cn(
                      'no-glass bg-paper/80 shadow-seg hover:bg-paper-sunk',
                      isToday && 'text-cta ring-cta/60 ring-1 ring-inset',
                    ),
                d.dayOff && (on ? 'opacity-80' : 'opacity-50'),
              )}
            >
              <span className={cn('text-caption', on ? 'text-on-cta/80' : 'text-muted-foreground')}>
                {WEEKDAYS_SHORT[weekday(d.date)]}
              </span>
              <span className="text-section leading-none font-semibold tabular-nums">
                {+d.date.slice(8, 10)}
              </span>
              <span aria-hidden className="flex h-3 items-center justify-center">
                {n ? (
                  <span
                    className={cn(
                      'text-caption leading-none font-semibold tabular-nums',
                      on ? 'text-on-cta/90' : 'text-cta',
                    )}
                  >
                    {n}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
