import { useState, type FormEvent, type ReactNode } from 'react';
import { useResettableState } from '@/shared/lib/useSyncedState';
import { Link } from 'react-router';
import { ChartPie, Trash2 } from 'lucide-react';
import { type HouseholdCategory, type HouseholdExpense } from '@psynote/contracts';
import { HOUSEHOLD_CATEGORIES } from '@/shared/lib/labels';
import { useBudget, useHousehold, useHouseholdMutations, useHouseholdStats } from '@/entities/household/api';
import { BarChart, HBarList } from '@/shared/charts/BarChart';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, localToday, MONTHS_NOM } from '@/shared/lib/dates';
import { formatMoney, moneyInput, parseMoney, withCurrency } from '@/shared/lib/money';
import { Button, EmptyState, Input, Skeleton, cn, toast, DateField } from '@/shared/ui';
import { ConfirmButton, MonthNav, Page, Section } from '@/shared/ui-ext';
import { tx } from '@/shared/i18n';

const CAT = Object.fromEntries(HOUSEHOLD_CATEGORIES.map((c) => [c.key, c])) as Record<
  HouseholdCategory,
  (typeof HOUSEHOLD_CATEGORIES)[number]
>;

/** Share of the budget spent, clamped to 0–100, and whether it is exceeded. */
export function budgetProgress(spent: number, budget: number | null): { pct: number; over: boolean } | null {
  if (!budget) return null;
  return { pct: Math.min(100, Math.round((spent / budget) * 100)), over: spent > budget };
}

export function HomePage(): ReactNode {
  const today = localToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const { data: list, isLoading } = useHousehold(month);
  const { data: budget } = useBudget();
  const spent = (list ?? []).reduce((a, e) => a + e.amountMinor, 0);
  const progress = budgetProgress(spent, budget?.monthlyBudgetMinor ?? null);

  return (
    <Page>
      <PageHeader
        title={tx('Дом')}
        description={tx('Личный учёт расходов — отдельно от рабочих денег.')}
        actions={
          <>
            <MonthNav month={month} onChange={setMonth} max={today.slice(0, 7)} />
            <Button variant="outline" size="sm" asChild>
              <Link to="/home/stats">
                <ChartPie className="size-4" /> {tx('Статистика')}
              </Link>
            </Button>
          </>
        }
      />
      <QuickAdd />
      <Section
        title={tx('Потрачено за месяц')}
        actions={<b className="text-section tabular-nums">{formatMoney(spent)}</b>}
      >
        <BudgetEditor value={budget?.monthlyBudgetMinor ?? null} />
        {progress ? (
          <div className="flex flex-col gap-1">
            <span className="bg-paper-sunk h-2.5 overflow-hidden rounded-full">
              <span
                className={cn('block h-full rounded-full', progress.over ? 'bg-bad' : 'bg-cta')}
                style={{ width: `${progress.pct}%` }}
              />
            </span>
            <span
              className={cn(
                'text-caption',
                progress.over ? 'text-bad font-semibold' : 'text-muted-foreground',
              )}
            >
              {progress.over
                ? tx('Бюджет превышен на {{v0}}', {
                    v0: formatMoney(spent - (budget!.monthlyBudgetMinor ?? 0)),
                  })
                : tx('Осталось {{v0}}', { v0: formatMoney((budget!.monthlyBudgetMinor ?? 0) - spent) })}
            </span>
          </div>
        ) : null}
      </Section>
      <Section title={tx('Расходы')}>
        {isLoading ? (
          <Skeleton className="h-40" />
        ) : list?.length ? (
          <ul className="flex flex-col">
            {list.map((e) => (
              <Row key={e.id} e={e} today={today} />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<ChartPie className="size-6" />}
            title={tx('Расходов пока нет')}
            description={tx('Добавьте первый расход — здесь появятся категории и сколько ушло за месяц.')}
          />
        )}
      </Section>
    </Page>
  );
}

function QuickAdd(): ReactNode {
  const mut = useHouseholdMutations();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<HouseholdCategory>('food');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(localToday());
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const a = parseMoney(amount);
    if (!a) return toast.error(tx('Введите сумму'));
    mut.add.mutate(
      { amountMinor: a, category, note, date },
      {
        onSuccess: () => {
          setAmount('');
          setNote('');
        },
        onError: (x) => toast.error(errorMessage(x)),
      },
    );
  };
  return (
    <Section title={tx('Добавить расход')}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div
          className="grid grid-cols-5 gap-1.5 sm:grid-cols-10"
          role="radiogroup"
          aria-label={tx('Категория')}
        >
          {HOUSEHOLD_CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={category === c.key}
              onClick={() => setCategory(c.key)}
              className={cn(
                'rounded-well flex flex-col items-center gap-0.5 py-2 transition-colors',
                category === c.key ? 'ring-2' : 'bg-paper-sunk hover:bg-glass-fill',
              )}
              style={
                category === c.key
                  ? { background: `${c.color}33`, boxShadow: `0 0 0 2px ${c.color}` }
                  : undefined
              }
            >
              <span className="text-xl" aria-hidden>
                {c.emo}
              </span>
              <span className="text-caption">{c.name}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder={withCurrency(tx('Сумма'))}
            aria-label={tx('Сумма')}
            className="w-36"
            autoFocus
          />
          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={tx('Комментарий')}
            aria-label={tx('Комментарий')}
            className="min-w-40 flex-1"
          />
          <DateField value={date} onChange={(v) => setDate(v)} aria-label={tx('Дата')} className="w-40" />
          <Button type="submit" disabled={mut.add.isPending}>
            {tx('Добавить')}
          </Button>
        </div>
      </form>
    </Section>
  );
}

function BudgetEditor({ value }: { value: number | null }): ReactNode {
  const mut = useHouseholdMutations();
  const [v, setV] = useResettableState(value, moneyInput);
  return (
    <div className="flex items-center gap-2">
      <span className="text-label text-muted-foreground">{tx('Бюджет на месяц')}</span>
      <Input
        value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => {
          const n = v.trim() ? parseMoney(v) : null;
          if (v.trim() && n == null) return setV(moneyInput(value));
          if (n !== value) mut.setBudget.mutate(n);
        }}
        inputMode="decimal"
        placeholder={tx('не задан')}
        aria-label={tx('Бюджет на месяц')}
        className="h-8 w-32"
      />
    </div>
  );
}

function Row({ e, today }: { e: HouseholdExpense; today: string }): ReactNode {
  const mut = useHouseholdMutations();
  const c = CAT[e.category];
  return (
    <li className="flex items-center gap-3 py-2">
      <span
        className="grid size-9 shrink-0 place-items-center rounded-full text-lg"
        style={{ background: `${c.color}33` }}
        aria-hidden
      >
        {c.emo}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-control font-medium">{e.note || c.name}</span>
        <span className="text-caption text-muted-foreground">
          {c.name} · {dayMonth(e.date, today)}
        </span>
      </span>
      <b className="tabular-nums">{formatMoney(e.amountMinor)}</b>
      <ConfirmButton size="icon-sm" confirmLabel={tx('Удалить?')} onConfirm={() => mut.remove.mutate(e.id)}>
        <Trash2 className="size-3.5" />
      </ConfirmButton>
    </li>
  );
}

export function HomeStatsPage(): ReactNode {
  const today = localToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const { data: s } = useHouseholdStats(month);
  return (
    <Page>
      <PageHeader
        title={tx('Статистика расходов')}
        back={{ to: '/home', label: tx('Дом') }}
        actions={<MonthNav month={month} onChange={setMonth} max={today.slice(0, 7)} />}
      />
      {!s ? (
        <Skeleton className="rounded-card h-80" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section
            title={tx('По категориям')}
            actions={<b className="tabular-nums">{formatMoney(s.totalMinor)}</b>}
          >
            {s.byCategory.length ? (
              <HBarList
                format={(v) => formatMoney(v)}
                rows={s.byCategory.map((r) => ({
                  label: `${CAT[r.category].emo} ${CAT[r.category].name}`,
                  value: r.amountMinor,
                  color: CAT[r.category].color,
                }))}
              />
            ) : (
              <p className="text-meta text-muted-foreground">{tx('Нет расходов за месяц.')}</p>
            )}
          </Section>
          <Section title={tx('Последние 6 месяцев')}>
            <BarChart
              ariaLabel={tx('Расходы по месяцам')}
              bars={s.months.map((m) => ({
                label: (MONTHS_NOM[+m.month.slice(5, 7) - 1] ?? '').slice(0, 3),
                value: m.amountMinor / 100,
                caption: formatMoney(m.amountMinor, ''),
                highlight: m.month === month,
              }))}
            />
          </Section>
          <Section title={tx('По дням')} className="lg:col-span-2">
            <BarChart
              height={90}
              ariaLabel={tx('Расходы по дням')}
              bars={s.byDay.map((d) => ({
                label: String(+d.date.slice(8, 10)),
                value: d.amountMinor / 100,
                caption: '',
              }))}
            />
          </Section>
        </div>
      )}
    </Page>
  );
}
