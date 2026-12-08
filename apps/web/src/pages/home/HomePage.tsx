import { useState, type FormEvent, type ReactNode } from 'react';
import { useResettableState } from '@/shared/lib/useSyncedState';
import { Link } from 'react-router';
import { ChartPie, Trash2 } from 'lucide-react';
import { HOUSEHOLD_CATEGORIES, type HouseholdCategory, type HouseholdExpense } from '@psynote/contracts';
import { useBudget, useHousehold, useHouseholdMutations, useHouseholdStats } from '@/entities/household/api';
import { BarChart, HBarList } from '@/shared/charts/BarChart';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { dayMonth, localToday, MONTHS_NOM } from '@/shared/lib/dates';
import { formatMoney, moneyInput, parseMoney } from '@/shared/lib/money';
import { Button, EmptyState, Input, Skeleton, cn, toast } from '@/shared/ui';
import { ConfirmButton, MonthNav, Page, Section } from '@/shared/ui-ext';

const CAT = Object.fromEntries(HOUSEHOLD_CATEGORIES.map((c) => [c.key, c])) as Record<HouseholdCategory, (typeof HOUSEHOLD_CATEGORIES)[number]>;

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
        title="Дом"
        description="Личный учёт трат — отдельно от рабочих денег."
        actions={
          <>
            <MonthNav month={month} onChange={setMonth} max={today.slice(0, 7)} />
            <Button variant="outline" size="sm" asChild>
              <Link to="/home/stats"><ChartPie className="size-4" /> Статистика</Link>
            </Button>
          </>
        }
      />
      <QuickAdd />
      <Section title="Потрачено за месяц" actions={<b className="text-section tabular-nums">{formatMoney(spent)}</b>}>
        <BudgetEditor value={budget?.monthlyBudgetMinor ?? null} />
        {progress ? (
          <div className="flex flex-col gap-1">
            <span className="bg-paper-sunk h-2.5 overflow-hidden rounded-full">
              <span className={cn('block h-full rounded-full', progress.over ? 'bg-bad' : 'bg-cta')} style={{ width: `${progress.pct}%` }} />
            </span>
            <span className={cn('text-caption', progress.over ? 'text-bad font-semibold' : 'text-muted-foreground')}>
              {progress.over ? `Бюджет превышен на ${formatMoney(spent - (budget!.monthlyBudgetMinor ?? 0))}` : `Осталось ${formatMoney((budget!.monthlyBudgetMinor ?? 0) - spent)}`}
            </span>
          </div>
        ) : null}
      </Section>
      <Section title="Траты">
        {isLoading ? <Skeleton className="h-40" /> : list?.length ? (
          <ul className="flex flex-col">{list.map((e) => <Row key={e.id} e={e} today={today} />)}</ul>
        ) : (
          <EmptyState title="Трат пока нет" />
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
    if (!a) return toast.error('Введите сумму');
    mut.add.mutate(
      { amountMinor: a, category, note, date },
      { onSuccess: () => { setAmount(''); setNote(''); }, onError: (x) => toast.error(errorMessage(x)) },
    );
  };
  return (
    <Section title="Добавить трату">
      <form onSubmit={submit} className="flex flex-col gap-3">
        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10" role="radiogroup" aria-label="Категория">
          {HOUSEHOLD_CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={category === c.key}
              onClick={() => setCategory(c.key)}
              className={cn('rounded-well flex flex-col items-center gap-0.5 py-2 transition-colors', category === c.key ? 'ring-2' : 'bg-paper-sunk hover:bg-glass-fill')}
              style={category === c.key ? { background: `${c.color}33`, boxShadow: `0 0 0 2px ${c.color}` } : undefined}
            >
              <span className="text-xl" aria-hidden>{c.emo}</span>
              <span className="text-caption">{c.name}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="Сумма, BYN" aria-label="Сумма" className="w-36" autoFocus />
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Комментарий" aria-label="Комментарий" className="min-w-40 flex-1" />
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Дата" className="w-40" />
          <Button type="submit" disabled={mut.add.isPending}>Добавить</Button>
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
      <span className="text-label text-muted-foreground">Бюджет на месяц</span>
      <Input
        value={v}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => {
          const n = v.trim() ? parseMoney(v) : null;
          if (v.trim() && n == null) return setV(moneyInput(value));
          if (n !== value) mut.setBudget.mutate(n);
        }}
        inputMode="decimal"
        placeholder="не задан"
        aria-label="Бюджет на месяц"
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
      <span className="grid size-9 shrink-0 place-items-center rounded-full text-lg" style={{ background: `${c.color}33` }} aria-hidden>{c.emo}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-control font-medium">{e.note || c.name}</span>
        <span className="text-caption text-muted-foreground">{c.name} · {dayMonth(e.date, today)}</span>
      </span>
      <b className="tabular-nums">{formatMoney(e.amountMinor)}</b>
      <ConfirmButton size="icon-sm" confirmLabel="Удалить?" onConfirm={() => mut.remove.mutate(e.id)}>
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
      <PageHeader title="Статистика трат" back={{ to: '/home', label: 'Дом' }} actions={<MonthNav month={month} onChange={setMonth} max={today.slice(0, 7)} />} />
      {!s ? <Skeleton className="rounded-card h-80" /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="По категориям" actions={<b className="tabular-nums">{formatMoney(s.totalMinor)}</b>}>
            {s.byCategory.length ? (
              <HBarList
                format={(v) => formatMoney(v)}
                rows={s.byCategory.map((r) => ({ label: `${CAT[r.category].emo} ${CAT[r.category].name}`, value: r.amountMinor, color: CAT[r.category].color }))}
              />
            ) : <p className="text-meta text-muted-foreground">Нет трат за месяц.</p>}
          </Section>
          <Section title="Последние 6 месяцев">
            <BarChart
              ariaLabel="Траты по месяцам"
              bars={s.months.map((m) => ({ label: (MONTHS_NOM[+m.month.slice(5, 7) - 1] ?? '').slice(0, 3), value: m.amountMinor / 100, caption: formatMoney(m.amountMinor, ''), highlight: m.month === month }))}
            />
          </Section>
          <Section title="По дням" className="lg:col-span-2">
            <BarChart
              height={90}
              ariaLabel="Траты по дням"
              bars={s.byDay.map((d) => ({ label: String(+d.date.slice(8, 10)), value: d.amountMinor / 100, caption: '' }))}
            />
          </Section>
        </div>
      )}
    </Page>
  );
}
