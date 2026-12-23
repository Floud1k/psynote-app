import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, StatTile, toast } from '@/shared/ui';
import { DataTable } from '@/shared/data-ui';
import { BarChart } from '@/shared/charts/BarChart';
import { useAnalyticsRevenue, useBackfillPayments } from '@/entities/admin/api';
import { pct } from '@/entities/admin/analytics-labels';
import { formatMoney } from '@/shared/lib/money';
import { monthTitle } from '@/shared/lib/dates';
import { tx } from '@/shared/i18n';
import { Loading, Section } from './common';

export default function RevenueTab(): ReactNode {
  const { data } = useAnalyticsRevenue();
  const backfill = useBackfillPayments();
  if (!data) return <Loading />;
  const money = (v: number) => formatMoney(v, data.currency);
  return (
    <>
      <Section
        title={tx('Деньги')}
        hint={tx(
          'Реальные оплаты из Stripe без НДС и за вычетом возвратов. MRR и платящие — без тех, кто в первом месяце по сниженной цене.',
        )}
        actions={
          <Button
            variant="ghost"
            size="sm"
            disabled={backfill.isPending}
            onClick={() =>
              backfill.mutate(undefined, {
                onSuccess: (r) => toast.success(`${tx('Загружено счетов из Stripe')}: ${r.invoices}`),
              })
            }
          >
            <RefreshCw className={backfill.isPending ? 'size-4 animate-spin' : 'size-4'} aria-hidden />
            {tx('Загрузить историю из Stripe')}
          </Button>
        }
      >
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <StatTile label="MRR" value={money(data.mrr)} tone="win" />
          <StatTile label={tx('Платящих сейчас')} value={data.payingUsers} />
          <StatTile label={tx('ARPPU в месяц')} value={money(data.arppu)} />
          <StatTile label={tx('Отток за месяц')} value={pct(data.monthlyChurn)} />
          <StatTile label={tx('LTV фактический')} value={money(data.ltv.actual)} tone="win" />
          <StatTile
            label={tx('LTV прогноз (ARPPU / отток)')}
            value={data.ltv.predicted === null ? '—' : money(data.ltv.predicted)}
          />
          <StatTile label={tx('Выручка за всё время')} value={money(data.ltv.totalRevenue)} />
          <StatTile
            label={tx('Пробный → подписка')}
            value={`${pct(data.trialToPaid.rate)} (${data.trialToPaid.converted}/${data.trialToPaid.trials})`}
          />
          <StatTile label={tx('Сейчас в первом месяце')} value={data.introToFull.ongoing} />
          <StatTile
            label={tx('Первый месяц → полная цена')}
            value={`${pct(data.introToFull.rate)} (${data.introToFull.converted}/${data.introToFull.users - data.introToFull.ongoing})`}
          />
        </div>
        {data.otherCurrencies.length ? (
          <p className="text-meta text-muted-foreground">
            {tx('Не учтено в других валютах')}:{' '}
            {data.otherCurrencies.map((c) => formatMoney(c.revenue, c.currency)).join(', ')}
          </p>
        ) : null}
      </Section>
      <Section title={tx('Выручка по месяцам')}>
        <BarChart
          ariaLabel={tx('Выручка по месяцам')}
          bars={data.months.map((m) => ({
            label: monthTitle(m.month),
            value: m.revenue,
            caption: money(m.revenue),
          }))}
        />
        <DataTable
          dense
          columns={[
            { key: 'month', header: tx('Месяц'), cell: (m) => monthTitle(m.month) },
            { key: 'revenue', header: tx('Выручка'), type: 'money', cell: (m) => money(m.revenue) },
            {
              key: 'refunds',
              header: tx('Возвраты'),
              type: 'money',
              cell: (m) => (m.refunds ? money(m.refunds) : '—'),
            },
            { key: 'payments', header: tx('Оплат'), type: 'number', cell: (m) => m.payments },
            { key: 'payers', header: tx('Платили'), type: 'number', cell: (m) => m.payers },
            { key: 'newPayers', header: tx('Впервые'), type: 'number', cell: (m) => m.newPayers },
          ]}
          rows={[...data.months].reverse()}
          rowKey={(m) => m.month}
        />
      </Section>
      <Section
        title={tx('Ценность когорт')}
        hint={tx('Пользователи, зарегистрированные в месяце, и сколько они принесли на сегодня.')}
      >
        <DataTable
          dense
          columns={[
            { key: 'month', header: tx('Месяц регистрации'), cell: (c) => monthTitle(c.month) },
            { key: 'users', header: tx('Пользователей'), type: 'number', cell: (c) => c.users },
            {
              key: 'payers',
              header: tx('Платили'),
              type: 'number',
              cell: (c) => `${c.payers} · ${pct(c.users ? c.payers / c.users : 0)}`,
            },
            { key: 'revenue', header: tx('Выручка'), type: 'money', cell: (c) => money(c.revenue) },
            {
              key: 'rpu',
              header: tx('На пользователя'),
              type: 'money',
              cell: (c) => money(c.revenuePerUser),
            },
          ]}
          rows={[...data.cohorts].reverse()}
          rowKey={(c) => c.month}
        />
      </Section>
    </>
  );
}
