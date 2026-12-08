import { useState, type FormEvent, type ReactNode } from 'react';
import { ExternalLink, Pencil, Plus, RefreshCw } from 'lucide-react';
import { Plan, type AdminPlan } from '@psynote/contracts';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Switch,
  toast,
} from '@/shared/ui';
import { DataTable, PageHeader, type Column } from '@/shared/data-ui';
import { usePlans, useSavePlan, useSyncPlansWithStripe } from '@/entities/admin/api';
import { bynToMinor, minorToByn } from '@/entities/admin/helpers';
import { errorMessage } from '@/shared/api/errors';
import { ToneBadge } from '@/widgets/admin/badges';
import { ADMIN_CRUMB, AdminPage } from '../AdminPage';
import { tx } from '@/shared/i18n';

type PlanT = AdminPlan;

export interface PlanDraft {
  key: string;
  title: string;
  months: string;
  price: string;
  currency: string;
  active: boolean;
  sort: string;
}

export const planToDraft = (p: PlanT | null): PlanDraft =>
  p
    ? {
        key: p.key,
        title: p.title,
        months: String(p.months),
        price: minorToByn(p.priceMinor),
        currency: p.currency,
        active: p.active,
        sort: String(p.sort),
      }
    : { key: '', title: '', months: '1', price: '', currency: 'EUR', active: true, sort: '0' };

/** Draft → validated Plan or field errors. */
export function draftToPlan(d: PlanDraft): { plan: PlanT } | { errors: Record<string, string> } {
  const priceMinor = bynToMinor(d.price);
  if (priceMinor === null) return { errors: { price: tx('Укажите цену, например 80 или 80,50') } };
  const r = Plan.safeParse({ ...d, months: Number(d.months), priceMinor, sort: Number(d.sort) || 0 });
  if (!r.success)
    return { errors: Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])) };
  return { plan: r.data };
}

export default function PlansPage(): ReactNode {
  const { data, isLoading } = usePlans();
  const sync = useSyncPlansWithStripe();
  const stripeOn = data?.some((p) => p.stripePriceId);
  const [editing, setEditing] = useState<{ plan: PlanT | null } | null>(null);
  const columns: Column<PlanT>[] = [
    { key: 'title', header: tx('Название'), cell: (p) => <span className="font-medium">{p.title}</span> },
    { key: 'key', header: tx('Ключ'), type: 'code', cell: (p) => p.key },
    { key: 'months', header: tx('Месяцев'), type: 'number', cell: (p) => p.months },
    {
      key: 'price',
      header: tx('Цена без НДС'),
      type: 'money',
      cell: (p) => `${minorToByn(p.priceMinor)} ${p.currency}`,
    },
    {
      key: 'active',
      header: tx('Статус'),
      type: 'badge',
      cell: (p) => (
        <ToneBadge tone={p.active ? 'success' : 'neutral'}>
          {p.active ? tx('Активен') : tx('Отключён')}
        </ToneBadge>
      ),
    },
    { key: 'sort', header: tx('Порядок'), type: 'number', cell: (p) => p.sort },
    {
      key: 'stripe',
      header: 'Stripe',
      cell: (p) =>
        p.stripePriceId ? (
          <a
            href={`https://dashboard.stripe.com/products/${p.stripeProductId}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-cta inline-flex items-center gap-1 font-mono text-xs hover:underline"
          >
            {p.stripePriceId} <ExternalLink className="size-3" aria-hidden />
          </a>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'actions',
      header: '',
      type: 'actions',
      cell: (p) => (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={tx('Изменить')}
          onClick={() => setEditing({ plan: p })}
        >
          <Pencil className="size-4" />
        </Button>
      ),
    },
  ];
  return (
    <AdminPage>
      <PageHeader
        title={tx('Тарифы')}
        breadcrumbs={[ADMIN_CRUMB]}
        description={tx(
          'Цены без НДС. Каждый тариф — продукт и цена в Stripe: они создаются и обновляются автоматически при сохранении. Отключённые тарифы не видны пользователям.',
        )}
        actions={
          <>
            {stripeOn ? (
              <Button
                variant="ghost"
                disabled={sync.isPending}
                onClick={() =>
                  sync.mutate(undefined, {
                    onSuccess: () => toast.success(tx('Тарифы синхронизированы со Stripe')),
                  })
                }
              >
                <RefreshCw className={sync.isPending ? 'size-4 animate-spin' : 'size-4'} aria-hidden />{' '}
                {tx('Синхронизировать со Stripe')}
              </Button>
            ) : null}
            <Button onClick={() => setEditing({ plan: null })}>
              <Plus className="size-4" aria-hidden /> {tx('Новый тариф')}
            </Button>
          </>
        }
      />
      <DataTable
        columns={columns}
        rows={data}
        rowKey={(p) => p.key}
        loading={isLoading}
        onRowClick={(p) => setEditing({ plan: p })}
      />
      {editing ? <PlanDialog plan={editing.plan} onClose={() => setEditing(null)} /> : null}
    </AdminPage>
  );
}

function PlanDialog({ plan, onClose }: { plan: PlanT | null; onClose: () => void }): ReactNode {
  const [d, setD] = useState<PlanDraft>(planToDraft(plan));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSavePlan();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = draftToPlan(d);
    if ('errors' in r) return setErrors(r.errors);
    setErrors({});
    save.mutate(
      { plan: r.plan, isNew: !plan },
      {
        onSuccess: () => {
          toast.success(tx('Тариф сохранён'));
          onClose();
        },
        onError: (err) => setErrors({ key: errorMessage(err) }),
      },
    );
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{plan ? tx('Тариф') : tx('Новый тариф')}</DialogTitle>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={tx('Ключ')}
              required
              error={errors.key}
              hint={plan ? tx('Ключ не меняется') : tx('Латиница, например quarter')}
            >
              {(p) => (
                <Input
                  {...p}
                  disabled={!!plan}
                  value={d.key}
                  onChange={(e) => setD({ ...d, key: e.target.value })}
                />
              )}
            </FormField>
            <FormField label={tx('Название')} required error={errors.title}>
              {(p) => (
                <Input {...p} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} />
              )}
            </FormField>
            <FormField label={tx('Месяцев')} required error={errors.months}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  value={d.months}
                  onChange={(e) => setD({ ...d, months: e.target.value })}
                />
              )}
            </FormField>
            <FormField label={tx('Цена, BYN')} required error={errors.price}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="decimal"
                  value={d.price}
                  onChange={(e) => setD({ ...d, price: e.target.value })}
                />
              )}
            </FormField>
            <FormField label={tx('Порядок')} error={errors.sort}>
              {(p) => (
                <Input
                  {...p}
                  inputMode="numeric"
                  value={d.sort}
                  onChange={(e) => setD({ ...d, sort: e.target.value })}
                />
              )}
            </FormField>
          </div>
          <Switch
            label={tx('Тариф активен')}
            checked={d.active}
            onCheckedChange={(active) => setD({ ...d, active })}
          />
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose}>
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
