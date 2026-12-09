import { useState, type FormEvent, type ReactNode } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { MarketingSpendInput, type ChannelRow, type MarketingSpend } from '@psynote/contracts';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Segmented,
  toast,
} from '@/shared/ui';
import { DataTable, type Column } from '@/shared/data-ui';
import { useAnalyticsChannels, useDeleteSpend, useMarketingSpend, useSaveSpend } from '@/entities/admin/api';
import { pct } from '@/entities/admin/analytics-labels';
import { errorMessage } from '@/shared/api/errors';
import { formatMoney, moneyInput, parseMoney } from '@/shared/lib/money';
import { monthTitle } from '@/shared/lib/dates';
import { tx } from '@/shared/i18n';
import { Loading, Section, usePeriod } from './common';

const sourceLabel = (s: string) =>
  s === '(direct)' ? tx('Прямые заходы') : s === '(unknown)' ? tx('Неизвестно (до трекинга)') : s;

export default function ChannelsTab(): ReactNode {
  const { range } = usePeriod();
  const [by, setBy] = useState<'source' | 'campaign'>('source');
  const { data } = useAnalyticsChannels({ ...range, by });
  if (!data) return <Loading />;
  const money = (v: number) => formatMoney(v, data.currency);
  const columns: Column<ChannelRow>[] = [
    {
      key: 'source',
      header: by === 'source' ? tx('Источник') : tx('Источник / кампания'),
      cell: (r) => (
        <span>
          {sourceLabel(r.source)}
          {r.campaign ? <span className="text-muted-foreground"> / {r.campaign}</span> : null}
        </span>
      ),
      sortValue: (r) => r.source,
    },
    {
      key: 'visitors',
      header: tx('Посетителей'),
      type: 'number',
      cell: (r) => r.visitors,
      sortValue: (r) => r.visitors,
    },
    {
      key: 'registrations',
      header: tx('Регистраций'),
      type: 'number',
      cell: (r) => r.registrations,
      sortValue: (r) => r.registrations,
    },
    {
      key: 'conversion',
      header: tx('Конверсия'),
      type: 'number',
      cell: (r) => pct(r.conversion),
      sortValue: (r) => r.conversion,
    },
    {
      key: 'payers',
      header: tx('Платящих'),
      type: 'number',
      cell: (r) => r.payers,
      sortValue: (r) => r.payers,
    },
    {
      key: 'revenue',
      header: tx('Выручка'),
      type: 'money',
      cell: (r) => money(r.revenue),
      sortValue: (r) => r.revenue,
    },
    {
      key: 'spend',
      header: tx('Расход'),
      type: 'money',
      cell: (r) => (r.spend ? money(r.spend) : '—'),
      sortValue: (r) => r.spend,
    },
    {
      key: 'cac',
      header: 'CAC',
      type: 'money',
      cell: (r) => (r.cac === null ? '—' : money(Math.round(r.cac))),
      sortValue: (r) => r.cac,
    },
    {
      key: 'roas',
      header: 'ROAS',
      type: 'number',
      cell: (r) =>
        r.roas === null ? '—' : <span className={r.roas >= 1 ? 'text-win' : 'text-bad'}>{pct(r.roas)}</span>,
      sortValue: (r) => r.roas,
    },
  ];
  return (
    <>
      <Section
        title={tx('Каналы привлечения')}
        hint={tx(
          'Источник — utm_source ссылки, иначе сайт, с которого пришли. Выручка — всё, что заплатили пользователи, зарегистрированные за период. CAC = расход / платящие, ROAS = выручка / расход.',
        )}
        actions={
          <Segmented
            kind="tabs"
            size="sm"
            label={tx('Группировка')}
            value={by}
            onChange={setBy}
            options={[
              { value: 'source', label: tx('По источникам') },
              { value: 'campaign', label: tx('По кампаниям') },
            ]}
          />
        }
      >
        <DataTable
          columns={columns}
          rows={data.rows}
          rowKey={(r) => `${r.source}|${r.campaign ?? ''}`}
          empty={tx('Пока нет данных')}
        />
        <p className="text-meta text-muted-foreground">
          {tx('Размечайте рекламные ссылки так')}:{' '}
          <code>https://…/register?utm_source=google&utm_medium=cpc&utm_campaign=winter</code>
        </p>
      </Section>
      <SpendSection />
    </>
  );
}

function SpendSection(): ReactNode {
  const { data } = useMarketingSpend();
  const remove = useDeleteSpend();
  const [editing, setEditing] = useState<{ row: MarketingSpend | null } | null>(null);
  return (
    <Section
      title={tx('Расходы на рекламу')}
      hint={tx('По месяцам. Источник и кампания — как в utm-метках, без учёта регистра.')}
      actions={
        <Button size="sm" onClick={() => setEditing({ row: null })}>
          <Plus className="size-4" aria-hidden /> {tx('Добавить расход')}
        </Button>
      }
    >
      <DataTable
        dense
        rows={data}
        rowKey={(r) => r.id}
        empty={tx('Расходов пока нет')}
        onRowClick={(r) => setEditing({ row: r })}
        columns={[
          { key: 'month', header: tx('Месяц'), cell: (r) => monthTitle(r.month) },
          { key: 'source', header: tx('Источник'), cell: (r) => r.source },
          { key: 'campaign', header: tx('Кампания'), cell: (r) => r.campaign ?? '—' },
          {
            key: 'amount',
            header: tx('Сумма'),
            type: 'money',
            cell: (r) => formatMoney(r.amountMinor, r.currency),
          },
          { key: 'note', header: tx('Заметка'), cell: (r) => r.note, hideOnCards: true },
          {
            key: 'actions',
            header: '',
            type: 'actions',
            cell: (r) => (
              <span className="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={tx('Изменить')}
                  onClick={(e) => (e.stopPropagation(), setEditing({ row: r }))}
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={tx('Удалить')}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(tx('Удалить расход?'))) remove.mutate(r.id);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </span>
            ),
          },
        ]}
      />
      {editing ? <SpendDialog row={editing.row} onClose={() => setEditing(null)} /> : null}
    </Section>
  );
}

function SpendDialog({ row, onClose }: { row: MarketingSpend | null; onClose: () => void }): ReactNode {
  const [d, setD] = useState({
    month: row?.month ?? new Date().toISOString().slice(0, 7),
    source: row?.source ?? '',
    campaign: row?.campaign ?? '',
    amount: moneyInput(row?.amountMinor),
    currency: row?.currency ?? 'EUR',
    note: row?.note ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSaveSpend();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const amountMinor = parseMoney(d.amount);
    if (amountMinor === null) return setErrors({ amount: tx('Укажите сумму, например 150 или 150,50') });
    const r = MarketingSpendInput.safeParse({ ...d, amountMinor, campaign: d.campaign || null });
    if (!r.success)
      return setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
    setErrors({});
    save.mutate(
      { ...r.data, ...(row ? { id: row.id } : {}) },
      {
        onSuccess: () => {
          toast.success(tx('Расход сохранён'));
          onClose();
        },
        onError: (err) => setErrors({ source: errorMessage(err) }),
      },
    );
  };
  const field = (k: keyof typeof d) => ({
    value: d[k],
    onChange: (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value }),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{row ? tx('Расход на рекламу') : tx('Новый расход на рекламу')}</DialogTitle>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={tx('Месяц')} required error={errors.month}>
              {(p) => <Input {...p} type="month" {...field('month')} />}
            </FormField>
            <FormField label={tx('Источник (utm_source)')} required error={errors.source}>
              {(p) => <Input {...p} placeholder="google" {...field('source')} />}
            </FormField>
            <FormField label={tx('Кампания (utm_campaign)')} error={errors.campaign}>
              {(p) => <Input {...p} {...field('campaign')} />}
            </FormField>
            <FormField label={tx('Сумма')} required error={errors.amount}>
              {(p) => <Input {...p} inputMode="decimal" {...field('amount')} />}
            </FormField>
            <FormField label={tx('Валюта')} required error={errors.currency}>
              {(p) => <Input {...p} maxLength={3} {...field('currency')} />}
            </FormField>
            <FormField label={tx('Заметка')} error={errors.note}>
              {(p) => <Input {...p} {...field('note')} />}
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {tx('Отмена')}
            </Button>
            <Button type="submit" loading={save.isPending}>
              {tx('Сохранить')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
