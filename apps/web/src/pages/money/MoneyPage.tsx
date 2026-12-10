import { useState, type FormEvent, type ReactNode } from 'react';
import { useResettableState } from '@/shared/lib/useSyncedState';
import { useSearchParams } from 'react-router';
import { Copy, Download, Trash2 } from 'lucide-react';
import { ReportPeriod, type Expense, type TaxBase } from '@psynote/contracts';
import {
  downloadTaxCsv,
  useFinanceMutations,
  useOverview,
  useTaxReport,
  useTaxSettings,
} from '@/entities/finance/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { localToday, monthTitle } from '@/shared/lib/dates';
import { formatMoney, moneyInput, parseMoney, getDisplayCurrency } from '@/shared/lib/money';
import { plural } from '@/shared/lib/plural';
import { Button, FormField, Input, Notice, Skeleton, StatTile, ToggleChip, cn, toast } from '@/shared/ui';
import { ConfirmButton, MonthNav, Page, Section, Tabs } from '@/shared/ui-ext';
import { tx } from '@/shared/i18n';

type Tab = 'overview' | 'tax' | 'expenses';

/** "+12%" / "−5%" vs the previous month; null when there is nothing to compare. */
export function changeVsPrevious(current: number, previous: number): string | null {
  if (!previous) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  return pct === 0 ? '0%' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`;
}

export default function MoneyPage(): ReactNode {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'overview';
  const current = localToday().slice(0, 7);
  const [month, setMonth] = useState(current);
  return (
    <Page>
      <PageHeader
        title={tx('Деньги')}
        actions={tab !== 'tax' ? <MonthNav month={month} onChange={setMonth} max={current} /> : null}
      />
      <Tabs<Tab>
        tabs={[
          { value: 'overview', label: tx('Обзор') },
          { value: 'tax', label: tx('Налог') },
          { value: 'expenses', label: tx('Расходы') },
        ]}
        value={tab}
        onChange={(v) => setParams({ tab: v }, { replace: true })}
      />
      {tab === 'overview' && <Overview month={month} />}
      {tab === 'tax' && <TaxTab />}
      {tab === 'expenses' && <ExpensesEditor month={month} large />}
    </Page>
  );
}

function Overview({ month }: { month: string }): ReactNode {
  const { data: o, isLoading } = useOverview(month);
  if (isLoading || !o) return <Skeleton className="rounded-card h-80" />;
  const change = changeVsPrevious(o.incomeMinor, o.previous.incomeMinor);
  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <Section title={monthTitle(o.month)}>
        <div className="flex flex-col gap-1">
          <span className="text-caption text-muted-foreground">{tx('Доход')}</span>
          <span className="text-hero font-bold tabular-nums">{formatMoney(o.incomeMinor)}</span>
          <span className="text-meta text-muted-foreground">
            {o.sessions} {plural(o.sessions, ['сессия', 'сессии', 'сессий'])} · {o.hours} {tx('ч')}
            {change ? (
              <span className={cn('ml-2 font-semibold', change.startsWith('+') ? 'text-good' : 'text-bad')}>
                {change} {tx('к прошлому месяцу')}
              </span>
            ) : null}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <StatTile label={tx('Ждём оплаты')} value={formatMoney(o.waitingMinor)} />
          <StatTile label={tx('Расходы')} value={formatMoney(o.expensesMinor)} />
          <StatTile label={tx('Налог')} value={formatMoney(o.taxMinor)} />
          <StatTile label={tx('Чистыми')} value={formatMoney(o.netMinor)} tone="win" />
          <StatTile label={tx('За час работы')} value={formatMoney(o.perHourMinor)} />
          <StatTile label={tx('Прошлый месяц')} value={formatMoney(o.previous.incomeMinor)} />
        </div>
      </Section>
      <ExpensesEditor month={month} copyFrom={o.copyFrom} />
    </div>
  );
}

export function ExpensesEditor({
  month,
  copyFrom,
  large,
}: {
  month: string;
  copyFrom?: string[];
  large?: boolean;
}): ReactNode {
  const { data: o } = useOverview(month);
  const mut = useFinanceMutations();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [err, setErr] = useState<string>();
  const list = o?.expenses ?? [];
  const sources = copyFrom ?? o?.copyFrom ?? [];

  const add = (e: FormEvent) => {
    e.preventDefault();
    const a = parseMoney(amount);
    if (!name.trim()) return setErr(tx('Что за расход?'));
    if (a == null) return setErr(tx('Сумма — число'));
    setErr(undefined);
    mut.addExpense.mutate(
      { period: month, name, amountMinor: a },
      {
        onSuccess: () => {
          setName('');
          setAmount('');
        },
        onError: (x) => setErr(errorMessage(x)),
      },
    );
  };

  return (
    <Section
      title={tx('Расходы · {{v0}}', { v0: monthTitle(month) })}
      actions={<b className="tabular-nums">{formatMoney(list.reduce((s, x) => s + x.amountMinor, 0))}</b>}
    >
      {list.length ? (
        <ul className={cn('flex flex-col', large ? 'gap-2' : 'gap-1')}>
          {list.map((x) => (
            <ExpenseRow key={x.id} x={x} />
          ))}
        </ul>
      ) : (
        <p className="text-meta text-muted-foreground">
          {tx('Расходов за месяц нет — аренда, реклама, супервизия, обучение.')}
        </p>
      )}
      {!list.length && sources.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-caption text-muted-foreground">{tx('Скопировать из:')}</span>
          {sources.map((m) => (
            <Button
              key={m}
              size="sm"
              variant="secondary"
              onClick={() =>
                mut.copyExpenses.mutate(
                  { from: m, to: month },
                  { onError: (x) => toast.error(errorMessage(x)) },
                )
              }
            >
              <Copy className="size-3.5" /> {monthTitle(m)}
            </Button>
          ))}
        </div>
      ) : null}
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={tx('Название')}
          aria-label={tx('Название расхода')}
          className="min-w-40 flex-1"
        />
        <Input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={getDisplayCurrency()}
          inputMode="decimal"
          aria-label={tx('Сумма')}
          className="w-28"
        />
        <Button type="submit" variant="secondary">
          {tx('Добавить')}
        </Button>
      </form>
      {err ? (
        <p className="text-destructive text-xs" role="alert">
          {err}
        </p>
      ) : null}
    </Section>
  );
}

function ExpenseRow({ x }: { x: Expense }): ReactNode {
  const mut = useFinanceMutations();
  const [amount, setAmount] = useResettableState(x.amountMinor, moneyInput);
  return (
    <li className="bg-paper-sunk rounded-well flex items-center gap-2 px-3 py-1.5">
      <span className="text-control min-w-0 flex-1 truncate">{x.name}</span>
      <Input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        onBlur={() => {
          const a = parseMoney(amount);
          if (a == null) return setAmount(moneyInput(x.amountMinor));
          if (a !== x.amountMinor) mut.updateExpense.mutate({ id: x.id, amountMinor: a });
        }}
        inputMode="decimal"
        aria-label={tx('Сумма: {{v0}}', { v0: x.name })}
        className="h-8 w-24 text-right tabular-nums"
      />
      <ConfirmButton
        size="icon-sm"
        confirmLabel={tx('Удалить?')}
        onConfirm={() => mut.removeExpense.mutate(x.id)}
      >
        <Trash2 className="size-3.5" />
      </ConfirmButton>
    </li>
  );
}

export function TaxSettingsForm(): ReactNode {
  const { data } = useTaxSettings();
  const mut = useFinanceMutations();
  const [rate, setRate] = useResettableState(data, (d) => (d ? String(d.rate).replace('.', ',') : ''));
  const [base, setBase] = useResettableState<typeof data, TaxBase>(data, (d) => d?.base ?? 'income');
  const save = (e: FormEvent) => {
    e.preventDefault();
    const r = parseFloat(rate.replace(',', '.'));
    if (!Number.isFinite(r)) return toast.error(tx('Ставка — число, например 5 или 5,5'));
    mut.saveTax.mutate(
      { rate: r, base },
      { onSuccess: () => toast.success(tx('Налог сохранён')), onError: (x) => toast.error(errorMessage(x)) },
    );
  };
  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-3">
      <FormField label={tx('Ставка, %')} className="w-28">
        {(p) => <Input {...p} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />}
      </FormField>
      <div className="flex flex-col gap-1.5">
        <span className="text-label font-medium">{tx('База')}</span>
        <div className="flex gap-1.5">
          <ToggleChip on={base === 'income'} onClick={() => setBase('income')}>
            {tx('Доход')}
          </ToggleChip>
          <ToggleChip on={base === 'profit'} onClick={() => setBase('profit')}>
            {tx('Доход минус расходы')}
          </ToggleChip>
        </div>
      </div>
      <Button type="submit" disabled={mut.saveTax.isPending}>
        {tx('Сохранить')}
      </Button>
    </form>
  );
}

const PERIOD_LABEL: Record<ReportPeriod, string> = {
  q0: tx('Этот квартал'),
  q1: tx('Прошлый квартал'),
  y0: tx('Этот год'),
  y1: tx('Прошлый год'),
};

function TaxTab(): ReactNode {
  const [period, setPeriod] = useState<ReportPeriod>('q0');
  const { data: r, isLoading } = useTaxReport(period);
  const [downloading, setDownloading] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <Section title={tx('Налог')}>
        <TaxSettingsForm />
      </Section>
      <Section
        title={r ? tx('Отчёт о доходах: {{v0}}', { v0: r.name }) : tx('Отчёт о доходах')}
        actions={
          <Button
            size="sm"
            variant="outline"
            disabled={downloading}
            onClick={() => {
              setDownloading(true);
              downloadTaxCsv(period)
                .catch((x) => toast.error(errorMessage(x)))
                .finally(() => setDownloading(false));
            }}
          >
            <Download className="size-4" /> CSV
          </Button>
        }
      >
        <div className="flex flex-wrap gap-1.5">
          {ReportPeriod.options.map((p) => (
            <ToggleChip key={p} on={period === p} onClick={() => setPeriod(p)}>
              {PERIOD_LABEL[p]}
            </ToggleChip>
          ))}
        </div>
        {isLoading || !r ? (
          <Skeleton className="h-48" />
        ) : r.rows.length ? (
          <div className="overflow-x-auto">
            <table className="text-meta w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-muted-foreground text-label">
                  {[tx('Месяц'), tx('Сессий'), tx('Доход'), tx('Расходы'), tx('Налог')].map((h, i) => (
                    <th
                      key={h}
                      className={cn(
                        'border-line border-b px-2 py-2 font-semibold',
                        i ? 'text-right' : 'text-left',
                      )}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.rows.map((row) => (
                  <tr key={row.month}>
                    <td className="border-line border-b px-2 py-2">{row.name}</td>
                    <td className="border-line border-b px-2 py-2 text-right tabular-nums">{row.sessions}</td>
                    <td className="border-line border-b px-2 py-2 text-right tabular-nums">
                      {formatMoney(row.incomeMinor, '')}
                    </td>
                    <td className="border-line border-b px-2 py-2 text-right tabular-nums">
                      {formatMoney(row.expensesMinor, '')}
                    </td>
                    <td className="border-line border-b px-2 py-2 text-right tabular-nums">
                      {formatMoney(row.taxMinor, '')}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-semibold">
                  <td className="px-2 py-2">{tx('Итого')}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{r.total.sessions}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{formatMoney(r.total.incomeMinor)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{formatMoney(r.total.expensesMinor)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{formatMoney(r.total.taxMinor)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <Notice surface="well">{tx('За этот период данных нет.')}</Notice>
        )}
        <p className="text-caption text-muted-foreground">
          {tx('Ставка')} {r ? String(r.rate).replace('.', ',') : '…'}
          {tx('%, база:')} {r?.base === 'profit' ? tx('доход минус расходы') : tx('доход')}
          {tx('. Проверьте суммы перед подачей декларации.')}
        </p>
      </Section>
    </div>
  );
}
