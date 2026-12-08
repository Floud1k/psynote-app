import { useState, type FormEvent, type ReactNode } from 'react';
import { SetSubscriptionRequest, type AdminUser, type SubscriptionHistoryItem } from '@psynote/contracts';
import {
  Button,
  Card,
  FormField,
  Input,
  Notice,
  Segmented,
  Select,
  Skeleton,
  StatTile,
  toast,
  DateField,
} from '@/shared/ui';
import { DataTable, type Column } from '@/shared/data-ui';
import {
  usePlans,
  useSetSubscription,
  useSubscriptionHistory,
  useUserSubscription,
  useExtendSubscription,
} from '@/entities/admin/api';
import {
  fmtDate,
  fmtDateTime,
  isoToDateInput,
  minorToByn,
  SUBSCRIPTION_LABEL,
} from '@/entities/admin/helpers';
import { errorMessage } from '@/shared/api/errors';
import { SubscriptionBadge } from '@/widgets/admin/badges';
import { tx } from '@/shared/i18n';

export function UserSubscriptionTab({ user }: { user: AdminUser }): ReactNode {
  const sub = useUserSubscription(user.id);
  const history = useSubscriptionHistory(user.id);
  const plans = usePlans();
  const extend = useExtendSubscription(user.id);
  const set = useSetSubscription(user.id);
  const [note, setNote] = useState('');
  const current = sub.data ?? null;
  const [form, setForm] = useState<{
    kind: 'trial' | 'paid';
    planKey: string;
    expiresAt: string;
    note: string;
  } | null>(null);
  const [error, setError] = useState<string>();
  const f = form ?? {
    kind: current?.kind ?? 'paid',
    planKey: current?.planKey ?? '',
    expiresAt: current ? isoToDateInput(current.expiresAt) : new Date().toISOString().slice(0, 10),
    note: '',
  };
  const activePlans = (plans.data ?? []).filter((p) => p.active);

  if (user.role === 'admin')
    return <Notice>{tx('Администраторам подписка не нужна: ограничения на них не действуют.')}</Notice>;
  if (sub.isLoading) return <Skeleton className="rounded-card h-64" />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = SetSubscriptionRequest.safeParse({
      ...f,
      planKey: f.kind === 'paid' ? f.planKey || null : null,
    });
    if (!r.success) return setError(r.error.issues[0]?.message);
    setError(undefined);
    set.mutate(r.data, {
      onSuccess: () => {
        toast.success(tx('Подписка сохранена'));
        setForm(null);
      },
      onError: (err) => setError(errorMessage(err)),
    });
  };

  const historyColumns: Column<SubscriptionHistoryItem>[] = [
    { key: 'at', header: tx('Изменено'), type: 'datetime', cell: (h) => fmtDateTime(h.createdAt) },
    { key: 'kind', header: tx('Тип'), cell: (h) => (h.kind === 'trial' ? tx('Пробный') : tx('Платный')) },
    {
      key: 'plan',
      header: tx('Тариф'),
      cell: (h) => plans.data?.find((p) => p.key === h.planKey)?.title ?? h.planKey ?? '—',
    },
    { key: 'until', header: tx('До'), type: 'date', cell: (h) => fmtDate(h.expiresAt) },
    { key: 'by', header: tx('Кто'), cell: (h) => h.changedBy ?? tx('система') },
    { key: 'note', header: tx('Комментарий'), cell: (h) => h.note || '—' },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4 p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-item font-semibold">{tx('Текущая подписка')}</h2>
          <SubscriptionBadge sub={current} />
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <StatTile label={tx('Состояние')} value={current ? SUBSCRIPTION_LABEL[current.state] : '—'} />
          <StatTile
            label={tx('Тариф')}
            value={
              plans.data?.find((p) => p.key === current?.planKey)?.title ??
              (current?.kind === 'trial' ? tx('Пробный') : '—')
            }
          />
          <StatTile label={tx('Действует до')} value={current ? fmtDate(current.expiresAt) : '—'} />
          <StatTile
            label={tx('Осталось дней')}
            value={current?.daysLeft ?? 0}
            tone={current && current.daysLeft > 7 ? 'win' : 'default'}
          />
        </div>
      </Card>

      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-item font-semibold">{tx('Продлить по тарифу')}</h2>
        <p className="text-meta text-muted-foreground">
          {tx(
            'Продление считается от текущей даты окончания, если подписка ещё действует, иначе — от сегодня. Оплата принимается вне системы.',
          )}
        </p>
        <Input
          aria-label={tx('Комментарий к продлению')}
          placeholder={tx('Комментарий (например, «оплата переводом 08.12»)')}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          {activePlans.map((p) => (
            <Button
              key={p.key}
              variant="outline"
              loading={extend.isPending && extend.variables?.planKey === p.key}
              onClick={() =>
                extend.mutate(
                  { planKey: p.key, note },
                  {
                    onSuccess: (v) => {
                      toast.success(tx('Продлено до {{v0}}', { v0: fmtDate(v.expiresAt) }));
                      setNote('');
                    },
                    onError: (err) => toast.error(errorMessage(err)),
                  },
                )
              }
            >
              + {p.title} · {minorToByn(p.priceMinor)} {p.currency}
            </Button>
          ))}
          {!activePlans.length ? (
            <span className="text-meta text-muted-foreground">{tx('Нет активных тарифов')}</span>
          ) : null}
        </div>
      </Card>

      <Card className="flex flex-col gap-4 p-6">
        <h2 className="text-item font-semibold">{tx('Установить вручную')}</h2>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <Segmented
            label={tx('Тип подписки')}
            kind="radio"
            options={[
              { value: 'paid', label: tx('Платная') },
              { value: 'trial', label: tx('Пробная') },
            ]}
            value={f.kind}
            onChange={(kind) => setForm({ ...f, kind })}
          />
          <div className="grid gap-4 md:grid-cols-3">
            {f.kind === 'paid' ? (
              <FormField label={tx('Тариф')} required>
                {(p) => (
                  <Select
                    {...p}
                    title={tx('Тариф')}
                    placeholder={tx('Выберите тариф')}
                    options={(plans.data ?? []).map((pl) => ({ value: pl.key, label: pl.title }))}
                    value={f.planKey || undefined}
                    onValueChange={(planKey) => setForm({ ...f, planKey })}
                  />
                )}
              </FormField>
            ) : null}
            <FormField label={tx('Действует до (включительно)')} required>
              {(p) => (
                <DateField {...p} value={f.expiresAt} onChange={(v) => setForm({ ...f, expiresAt: v })} />
              )}
            </FormField>
            <FormField label={tx('Комментарий')}>
              {(p) => (
                <Input {...p} value={f.note} onChange={(e) => setForm({ ...f, note: e.target.value })} />
              )}
            </FormField>
          </div>
          {error ? (
            <p className="text-destructive text-meta" role="alert">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="w-fit" loading={set.isPending}>
            {tx('Сохранить подписку')}
          </Button>
        </form>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="text-item font-semibold">{tx('История')}</h2>
        <DataTable
          columns={historyColumns}
          rows={history.data}
          rowKey={(h) => h.id}
          loading={history.isLoading}
          dense
          empty={tx('Изменений не было')}
        />
      </section>
    </div>
  );
}
