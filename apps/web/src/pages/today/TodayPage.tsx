import type { ReactNode } from 'react';
import { ClientLocalTime } from '@/widgets/practice/client-time';
import { Link, useNavigate } from 'react-router';
import { CalendarPlus, Check, Clock, Plus, Sun } from 'lucide-react';
import { useMarkPaid, useToday } from '@/entities/practice/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { dayMonth, relativeDay, WEEKDAYS_FULL, WEEKDAYS_SHORT, weekday } from '@/shared/lib/dates';
import { plural } from '@/shared/lib/plural';
import { formatMoney } from '@/shared/lib/money';
import { Button, EmptyState, Notice, Skeleton, cn } from '@/shared/ui';
import { Page, Section } from '@/shared/ui-ext';
import { SessionRow } from '@/widgets/practice/session-status';
import { formatDuration, minutesUntil } from './countdown';
import { tx } from '@/shared/i18n';

export default function TodayPage(): ReactNode {
  const { data, isLoading, error } = useToday();
  const markPaid = useMarkPaid();
  const navigate = useNavigate();

  if (isLoading || !data)
    return (
      <Page>
        <PageHeader title={tx('Сегодня')} />
        {error ? (
          <Notice tone="error">{tx('Не удалось загрузить день')}</Notice>
        ) : (
          <Skeleton className="rounded-card h-96" />
        )}
      </Page>
    );

  const next = data.next;
  const until = next ? minutesUntil(next.date, next.time, data.date, data.now) : 0;
  const unpaidTotal = data.unpaid.reduce((a, s) => a + s.priceMinor, 0);

  return (
    <Page>
      <PageHeader
        title={tx('Сегодня')}
        description={
          <span className="text-lead text-muted-foreground">
            {WEEKDAYS_FULL[weekday(data.date)]}, {dayMonth(data.date)}
          </span>
        }
        actions={
          <Button asChild>
            <Link to="/sessions/new">
              <Plus className="size-4" /> {tx('Записать')}
            </Link>
          </Button>
        }
      />

      {/* Hero: next client */}
      <section className="bg-paper rounded-card shadow-paper relative overflow-hidden p-5 sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-[color-mix(in_oklab,var(--section)_18%,transparent)] blur-2xl"
        />
        {next ? (
          <div className="relative flex flex-wrap items-end gap-4">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-label text-muted-foreground font-medium">
                {next.timing === 'now' ? tx('Сейчас идёт сессия') : tx('Следующий клиент через')}
              </span>
              <span className="text-hero font-bold tracking-tight tabular-nums">
                {next.timing === 'now'
                  ? tx('до {{v0}}', { v0: endTime(next.time, next.durationMin) })
                  : formatDuration(until)}
              </span>
              <Link
                to={`/clients/${next.clientId}`}
                className="text-lead hover:text-cta truncate font-semibold"
              >
                {next.clientName}
              </Link>
              <span className="text-meta text-muted-foreground">
                {relativeDay(next.date, data.date)} {tx('в')} {next.time} · {next.durationMin} {tx('мин ·')}{' '}
                {formatMoney(next.priceMinor)}
                <ClientLocalTime
                  date={next.date}
                  time={next.time}
                  clientTz={next.clientTimezone}
                  className="ml-1.5"
                />
              </span>
            </div>
            <Button variant="outline" className="ml-auto" asChild>
              <Link to={`/sessions/${next.id}`}>{tx('Открыть запись')}</Link>
            </Button>
          </div>
        ) : (
          <div className="relative flex items-center gap-3">
            <Sun className="text-cta size-8" aria-hidden />
            <div>
              <p className="text-lead font-semibold">{tx('Впереди свободно')}</p>
              <p className="text-meta text-muted-foreground">{tx('Добавьте запись кнопкой «Записать»')}</p>
            </div>
          </div>
        )}
      </section>

      {/* Week strip */}
      <nav
        aria-label={tx('Неделя')}
        className="scrollbar-none -mx-2 -my-1 flex gap-2 overflow-x-auto px-2 pt-1 pb-3"
      >
        {data.week.map((d) => {
          const today = d.date === data.date;
          return (
            <Link
              key={d.date}
              to={`/calendar?date=${d.date}`}
              aria-current={today ? 'date' : undefined}
              className={cn(
                'rounded-well flex min-w-14 flex-1 shrink-0 flex-col items-center gap-0.5 py-2.5 transition-colors',
                today
                  ? 'bg-cta text-on-cta shadow-cta'
                  : 'no-glass bg-paper/80 shadow-seg hover:bg-paper-sunk',
                d.dayOff && !today && 'opacity-55',
              )}
            >
              <span className={cn('text-caption', today ? 'text-on-cta/80' : 'text-muted-foreground')}>
                {WEEKDAYS_SHORT[weekday(d.date)]}
              </span>
              <span className="text-section font-semibold tabular-nums">{+d.date.slice(8, 10)}</span>
              <span
                className={cn(
                  'text-caption h-4 font-semibold tabular-nums',
                  today ? 'text-on-cta/90' : d.count ? 'text-cta' : 'text-muted-foreground/60',
                )}
              >
                {d.dayOff
                  ? tx('вых.')
                  : d.count
                    ? `${d.count} ${plural(d.count, ['запись', 'записи', 'записей'])}`
                    : '·'}
              </span>
            </Link>
          );
        })}
      </nav>

      {data.dayOff ? (
        <Notice surface="well">
          {data.dayOff} {tx('— свободное время не показываем.')}
        </Notice>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Section title={tx('Записи на сегодня')}>
          {data.sessions.length ? (
            <ul className="flex flex-col">
              {data.sessions.map((s) => (
                <SessionRow key={s.id} s={s} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={<CalendarPlus className="size-6" />} title={tx('Сегодня записей нет')} />
          )}
        </Section>

        <div className="flex flex-col gap-4">
          <Section title={tx('Свободные окна')}>
            {data.freeSlots.length ? (
              <div className="flex flex-wrap gap-2">
                {data.freeSlots.map((t) => (
                  <Button
                    key={t}
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/sessions/new?date=${data.date}&time=${t}`)}
                  >
                    <Clock className="size-3.5" /> {t}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-meta text-muted-foreground">{tx('Свободных окон на сегодня нет.')}</p>
            )}
          </Section>

          <Section
            title={tx('Ждём оплаты')}
            actions={
              data.unpaid.length ? (
                <span className="text-meta text-warn font-semibold">{formatMoney(unpaidTotal)}</span>
              ) : null
            }
          >
            {data.unpaid.length ? (
              <ul className="flex flex-col">
                {data.unpaid.slice(0, 20).map((s) => (
                  <SessionRow
                    key={s.id}
                    s={s}
                    showDate={relativeDay(s.date, data.date)}
                    action={
                      <Button
                        size="icon-sm"
                        variant="outline"
                        aria-label={tx('Отметить оплату: {{v0}}', { v0: s.clientName })}
                        disabled={markPaid.isPending}
                        onClick={() => markPaid.mutate({ id: s.id, paid: true })}
                      >
                        <Check className="size-4" />
                      </Button>
                    }
                  />
                ))}
              </ul>
            ) : (
              <p className="text-meta text-muted-foreground">{tx('Все проведённые встречи оплачены.')}</p>
            )}
          </Section>
        </div>
      </div>
    </Page>
  );
}

function endTime(time: string, dur: number): string {
  const m = +time.slice(0, 2) * 60 + +time.slice(3, 5) + dur;
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
