import { useEffect, useRef, type ReactNode } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { CalendarView, SessionView, TodayView } from '@psynote/contracts';
import { ClientLocalTime } from '@/widgets/practice/client-time';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CalendarDays, CalendarPlus, Check, Clock, Plus, Sun } from 'lucide-react';
import {
  pk,
  useCalendar,
  useMarkPaid,
  useSessions,
  useToday,
  useWorkSettings,
} from '@/entities/practice/api';
import { api } from '@/shared/api/client';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { addDays, dayMonth, relativeDay, WEEKDAYS_FULL, weekday } from '@/shared/lib/dates';
import { plural } from '@/shared/lib/plural';
import { formatMoney } from '@/shared/lib/money';
import { Button, EmptyState, Notice, Skeleton, StatTile } from '@/shared/ui';
import { Page, Section } from '@/shared/ui-ext';
import { SessionRow } from '@/widgets/practice/session-status';
import { CommunityCard } from './CommunityCard';
import { formatDuration, minutesUntil } from './countdown';
import { WeekStrip, type StripDay } from './WeekStrip';
import { dayOffset, dayStats, firstWeek, freeSlotsOf, lastWeek, weekOf, weekRange } from './week';
import { currentLocale, tx } from '@/shared/i18n';

export default function TodayPage(): ReactNode {
  const { data, isLoading, error } = useToday();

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

  return <Home data={data} />;
}

/* The week's sessions and the months under it, as the strip needs them (same keys as the entity hooks). */
const weekQuery = (r: { from: string; to: string }) => ({
  queryKey: pk.sessions(r),
  queryFn: () => api.get<SessionView[]>('/sessions', r),
});
const calendarQuery = (month: string) => ({
  queryKey: pk.calendar(month),
  queryFn: () => api.get<CalendarView>('/calendar', { month }),
});

function loadWeek(qc: QueryClient, today: string, week: number): Promise<unknown> {
  const r = weekRange(today, week);
  return Promise.all([
    qc.ensureQueryData(weekQuery(r)),
    qc.ensureQueryData(calendarQuery(r.from.slice(0, 7))),
    qc.ensureQueryData(calendarQuery(r.to.slice(0, 7))),
  ]);
}

function Home({ data }: { data: TodayView }): ReactNode {
  const markPaid = useMarkPaid();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();

  const today = data.date;
  const offset = dayOffset(params.get('day'), today);
  const selected = addDays(today, offset);
  const week = weekOf(offset);
  const range = weekRange(today, week);

  // Whole week in one request: switching days inside it never waits for the network.
  const weekQ = useSessions(range);
  const weekSessions = weekQ.data && !weekQ.isPlaceholderData ? weekQ.data : undefined;
  const { data: calFrom } = useCalendar(range.from.slice(0, 7));
  const { data: calTo } = useCalendar(range.to.slice(0, 7));
  const { data: work } = useWorkSettings();

  const select = (off: number) => setParams(off ? { day: addDays(today, off) } : {}, { replace: true });

  // A new week is fetched before the strip moves to it, so the lists never blank out mid-switch.
  const latest = useRef(0);
  const goTo = (off: number) => {
    const w = weekOf(off);
    if (w === week || w === 0 || qc.getQueryData(weekQuery(weekRange(today, w)).queryKey)) {
      latest.current++;
      select(off);
      return;
    }
    const token = ++latest.current;
    void loadWeek(qc, today, w)
      .catch(() => undefined)
      .then(() => {
        if (token === latest.current) select(off);
      });
  };

  // Neighbouring weeks are prefetched, so ‹ › and swipes are instant.
  useEffect(() => {
    for (const w of [week - 1, week + 1])
      if (w !== 0 && w >= firstWeek() && w <= lastWeek()) void loadWeek(qc, today, w).catch(() => undefined);
  }, [qc, today, week]);

  const dayOffOf = new Map(
    [...(calFrom?.days ?? []), ...(calTo?.days ?? [])].map((d) => [d.date, d.dayOff] as const),
  );
  const days: StripDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(range.from, i);
    if (week === 0) {
      const d = data.week.find((x) => x.date === date);
      return { date, count: d?.count ?? 0, dayOff: d?.dayOff ?? null };
    }
    return {
      date,
      count: weekSessions
        ? weekSessions.filter((s) => s.date === date && s.status === 'scheduled').length
        : null,
      dayOff: dayOffOf.get(date) ?? null,
    };
  });

  const dayOff = days.find((d) => d.date === selected)?.dayOff ?? null;
  // Today comes from /today (refreshed every minute: "идёт сейчас", free slots after now).
  const daySessions = offset === 0 ? data.sessions : weekSessions?.filter((s) => s.date === selected);
  const free =
    offset === 0
      ? data.freeSlots
      : offset < 0 || dayOff
        ? []
        : work && daySessions
          ? freeSlotsOf(work.slots, work.defaultDurationMin, daySessions)
          : undefined;
  const stats = daySessions ? dayStats(daySessions) : null;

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
          <>
            <Button variant="outline" size="icon" aria-label={tx('Календарь')} asChild>
              <Link to={`/calendar?date=${selected}`}>
                <CalendarDays className="size-4" />
              </Link>
            </Button>
            <Button asChild>
              <Link to={offset ? `/sessions/new?date=${selected}` : '/sessions/new'}>
                <Plus className="size-4" /> {tx('Записать')}
              </Link>
            </Button>
          </>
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

      <WeekStrip today={today} offset={offset} days={days} onSelect={goTo} onWeek={(w) => goTo(w * 7)} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Section
          title={relativeDay(selected, today)}
          actions={
            offset ? (
              <Button variant="ghost" size="sm" onClick={() => goTo(0)}>
                {tx('К сегодня')}
              </Button>
            ) : null
          }
        >
          {stats ? (
            <div className="grid grid-cols-3 gap-2">
              <StatTile value={stats.count} label={plural(stats.count, ['сессия', 'сессии', 'сессий'])} />
              <StatTile
                value={tx('{{v0}} ч', {
                  v0: stats.hours.toLocaleString(currentLocale(), { maximumFractionDigits: 1 }),
                })}
                label={tx('работы')}
              />
              <StatTile value={formatMoney(stats.receivedMinor)} label={tx('получено')} />
            </div>
          ) : null}
          {dayOff ? (
            <Notice surface="well">
              {dayOff} {tx('— свободное время не показываем.')}
            </Notice>
          ) : null}
          {!daySessions ? (
            <Skeleton className="rounded-well h-24" />
          ) : daySessions.length ? (
            <ul className="flex flex-col">
              {daySessions.map((s) => (
                <SessionRow key={s.id} s={s} />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={<CalendarPlus className="size-6" />}
              title={tx('На этот день записей нет')}
              description={tx('Добавьте запись кнопкой «Записать» или выберите свободное время.')}
            />
          )}
        </Section>

        <div className="flex flex-col gap-4">
          <Section title={tx('Свободные окна')}>
            {!free ? (
              <Skeleton className="rounded-well h-9" />
            ) : free.length ? (
              <div className="flex flex-wrap gap-2">
                {free.map((t) => (
                  <Button
                    key={t}
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/sessions/new?date=${selected}&time=${t}`)}
                  >
                    <Clock className="size-3.5" /> {t}
                  </Button>
                ))}
              </div>
            ) : (
              <p className="text-meta text-muted-foreground">
                {offset < 0
                  ? tx('Этот день уже прошёл.')
                  : dayOff
                    ? tx('В выходной окна не показываем.')
                    : tx('Свободных окон на этот день нет.')}
              </p>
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

      <CommunityCard />
    </Page>
  );
}

function endTime(time: string, dur: number): string {
  const m = +time.slice(0, 2) * 60 + +time.slice(3, 5) + dur;
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
