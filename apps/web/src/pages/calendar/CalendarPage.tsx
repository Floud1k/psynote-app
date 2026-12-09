import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CalendarPlus, Plus, StickyNote, Trash2 } from 'lucide-react';
import { useCalendar, useSessions } from '@/entities/practice/api';
import { useDayNotes, useJournalMutations } from '@/entities/journal/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { localToday, relativeDay } from '@/shared/lib/dates';
import { Button, EmptyState, Input, Notice, Skeleton, cn } from '@/shared/ui';
import { ConfirmButton, MonthNav, Page, Section } from '@/shared/ui-ext';
import { SessionRow } from '@/widgets/practice/session-status';
import { HEAT_MIN_PEAK, heatLevel, monthGrid, WEEK_HEAD } from './grid';
import { tx } from '@/shared/i18n';

/** From this level the cell is dark enough to need light text. */
const HEAT_STRONG = 3;
const HEAT_MIX = [0, 16, 30, 46, 62];

const heatBg = (level: number) =>
  `color-mix(in oklab, var(--color-cta) ${HEAT_MIX[level]}%, var(--color-paper-sunk))`;

export default function CalendarPage(): ReactNode {
  const today = localToday();
  const [params, setParams] = useSearchParams();
  const selected = params.get('date') ?? today;
  const [month, setMonth] = useState(selected.slice(0, 7));
  const { data: cal } = useCalendar(month);
  const byDate = new Map(cal?.days.map((d) => [d.date, d]));
  // Load heat: the busier the day compared with the busiest day of the month, the stronger the colour.
  const peak = Math.max(HEAT_MIN_PEAK, ...(cal?.days.map((d) => d.sessions) ?? [0]));

  const select = (d: string) => setParams({ date: d }, { replace: true });

  return (
    <Page>
      <PageHeader
        title={tx('Календарь')}
        actions={
          <>
            <MonthNav month={month} onChange={setMonth} />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setMonth(today.slice(0, 7));
                select(today);
              }}
            >
              {tx('Сегодня')}
            </Button>
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <section className="bg-paper rounded-card shadow-paper p-3 sm:p-4" aria-label={tx('Месяц')}>
          <div className="text-caption text-muted-foreground mb-2 grid grid-cols-7 gap-2 text-center font-semibold sm:gap-2.5">
            {WEEK_HEAD.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          {!cal ? (
            <Skeleton className="h-80" />
          ) : (
            <div className="grid gap-2 sm:gap-2.5">
              {monthGrid(month).map((week, i) => (
                <div key={i} className="grid grid-cols-7 gap-2 sm:gap-2.5">
                  {week.map((d, j) => {
                    if (!d) return <span key={j} />;
                    const info = byDate.get(d);
                    const level = d === selected ? 0 : heatLevel(info?.sessions ?? 0, peak);
                    const strong = level >= HEAT_STRONG;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => select(d)}
                        aria-pressed={d === selected}
                        aria-label={tx('{{v0}}: {{v1}} записей', {
                          v0: relativeDay(d, today),
                          v1: info?.sessions ?? 0,
                        })}
                        style={level ? { background: heatBg(level) } : undefined}
                        className={cn(
                          'rounded-well flex aspect-square min-h-11 flex-col items-center justify-center gap-0.5 transition-colors sm:aspect-[1.15]',
                          d === selected
                            ? 'bg-cta text-on-cta'
                            : info?.dayOff
                              ? 'bg-paper-sunk/60 text-muted-foreground'
                              : 'bg-paper-sunk hover:bg-glass-fill',
                          strong && 'text-on-cta',
                          d === today && d !== selected && 'ring-cta ring-2 ring-inset',
                          d === today && d !== selected && !strong && 'text-cta',
                        )}
                      >
                        <span className="text-item font-semibold tabular-nums">{+d.slice(8, 10)}</span>
                        <span className="flex h-2 items-center gap-0.5">
                          {info?.sessions ? (
                            <span
                              className={cn(
                                'text-caption font-semibold',
                                d === selected || strong ? '' : 'text-cta',
                              )}
                            >
                              {info.sessions}
                            </span>
                          ) : null}
                          {info?.hasNote ? (
                            <span
                              className={cn(
                                'size-1.5 rounded-full',
                                d === selected || strong ? 'bg-on-cta' : 'bg-warn',
                              )}
                            />
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          <div
            className="text-caption text-muted-foreground mt-3 flex items-center justify-end gap-1.5"
            aria-hidden="true"
          >
            <span>{tx('Меньше')}</span>
            {[1, 2, 3, 4].map((l) => (
              <span key={l} className="size-3 rounded-[4px]" style={{ background: heatBg(l) }} />
            ))}
            <span>{tx('Больше')}</span>
          </div>
        </section>
        <DayPanel date={selected} today={today} dayOff={byDate.get(selected)?.dayOff ?? null} />
      </div>
    </Page>
  );
}

function DayPanel({
  date,
  today,
  dayOff,
}: {
  date: string;
  today: string;
  dayOff: string | null;
}): ReactNode {
  const { data: sessions, isLoading } = useSessions({ from: date, to: date, includeCancelled: true });
  const { data: notes } = useDayNotes(date.slice(0, 7));
  const mut = useJournalMutations();
  const [text, setText] = useState('');
  const dayNotes = (notes ?? []).filter((n) => n.date === date);

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    mut.addDayNote.mutate({ date, text }, { onSuccess: () => setText('') });
  };

  return (
    <div className="flex flex-col gap-4">
      <Section
        title={relativeDay(date, today)}
        actions={
          date >= today ? (
            <Button size="sm" asChild>
              <Link to={`/sessions/new?date=${date}`}>
                <Plus className="size-4" /> {tx('Записать')}
              </Link>
            </Button>
          ) : null
        }
      >
        {dayOff ? <Notice surface="well">{dayOff}</Notice> : null}
        {isLoading ? (
          <Skeleton className="h-24" />
        ) : sessions?.length ? (
          <ul className="flex flex-col">
            {sessions.map((s) => (
              <SessionRow key={s.id} s={s} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<CalendarPlus className="size-6" />}
            title={tx('Записей нет')}
            description={tx('День свободен.')}
            action={
              <Button asChild size="sm" variant="secondary">
                <Link to={`/sessions/new?date=${date}`}>
                  <Plus className="size-4" /> {tx('Записать')}
                </Link>
              </Button>
            }
          />
        )}
      </Section>
      <Section
        title={
          <span className="flex items-center gap-2">
            <StickyNote className="size-4" /> {tx('Заметки дня')}
          </span>
        }
      >
        {dayNotes.map((n) => (
          <div key={n.id} className="bg-warn-wash rounded-well flex items-start gap-2 px-3 py-2">
            <p className="text-body min-w-0 flex-1 whitespace-pre-line">{n.text}</p>
            <ConfirmButton
              size="icon-sm"
              confirmLabel={tx('Удалить?')}
              onConfirm={() => mut.removeDayNote.mutate(n.id)}
            >
              <Trash2 className="size-3.5" />
            </ConfirmButton>
          </div>
        ))}
        <form onSubmit={add} className="flex gap-2">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={tx('Напоминание на этот день')}
            aria-label={tx('Заметка дня')}
          />
          <Button type="submit" variant="secondary" disabled={!text.trim()}>
            {tx('Добавить')}
          </Button>
        </form>
      </Section>
    </div>
  );
}
