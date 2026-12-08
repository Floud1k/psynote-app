import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CreditCard, ExternalLink } from 'lucide-react';
import type { BillingView } from '@psynote/contracts';
import { useBilling, useBillingActions } from '@/entities/billing/api';
import { useMySubscription } from '@/entities/me/api';
import { useAuth } from '@/shared/auth/AuthContext';
import { tx, currentLocale } from '@/shared/i18n';
import { formatMoney } from '@/shared/lib/money';
import { plural } from '@/shared/lib/plural';
import { Button, Notice, Skeleton, StatTile, toast } from '@/shared/ui';
import { ConfirmButton, Pill, Section } from '@/shared/ui-ext';
import { PlanCards, planName, price } from '@/pages/legal/PricingPage';

const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString(currentLocale(), { day: 'numeric', month: 'long', year: 'numeric' });

/** Settings → Subscription: access state, buying through Stripe, cancel / resume, billing portal. */
export function SubscriptionTab(): ReactNode {
  const { data: sub, isLoading } = useMySubscription();
  const { data: billing } = useBilling();
  useConfirmCheckout();
  if (isLoading || !billing) return <Skeleton className="rounded-card h-48" />;

  const stateLabel = {
    trial: tx('Пробный период'),
    active: tx('Активна'),
    expiring: tx('Скоро закончится'),
    expired: tx('Закончилась'),
  } as const;
  const tone = { trial: 'info', active: 'success', expiring: 'warning', expired: 'danger' } as const;
  const live = billing.subscription && ['trialing', 'active', 'past_due', 'incomplete'].includes(billing.subscription.status);

  return (
    <div className="flex flex-col gap-4">
      <Section title={tx('Подписка')}>
        {sub ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={tone[sub.state]}>{stateLabel[sub.state]}</Pill>
              {sub.planKey ? (
                <span className="text-meta text-muted-foreground">
                  {tx('тариф:')}{' '}
                  {(() => {
                    const plan = billing.plans.find((p) => p.key === sub.planKey);
                    return plan ? planName(plan.months) : sub.planKey;
                  })()}
                </span>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:max-w-md">
              <StatTile label={tx('Действует до')} value={longDate(sub.expiresAt)} />
              <StatTile label={tx('Осталось дней')} value={sub.daysLeft} />
            </div>
            {sub.state === 'expired' ? (
              <Notice surface="well" tone="error">
                {tx('Данные доступны только для чтения, пока подписка не продлена.')}
              </Notice>
            ) : null}
          </>
        ) : (
          <Notice surface="well">
            {billing.paymentsEnabled
              ? tx('Подписка не оформлена. Чтобы вести записи, начните пробный период.')
              : tx('Подписка не оформлена.')}
          </Notice>
        )}
        {live ? <ManageStripe billing={billing} /> : null}
      </Section>

      {billing.paymentsEnabled && !live ? <Buy billing={billing} /> : null}
      {!billing.paymentsEnabled ? <ManualPlans billing={billing} /> : null}
    </div>
  );
}

/** Back from Stripe Checkout with ?checkout=<session>: apply the result right away. */
function useConfirmCheckout(): void {
  const [params, setParams] = useSearchParams();
  const { confirm } = useBillingActions();
  const sessionId = params.get('checkout');
  const done = useRef<string | null>(null);
  useEffect(() => {
    if (!sessionId || done.current === sessionId) return;
    done.current = sessionId;
    confirm.mutate(sessionId, {
      onSuccess: (v) => {
        if (v.subscription) toast.success(tx('Оплата прошла — спасибо! Подписка активна.'));
        setParams({}, { replace: true });
      },
    });
  }, [sessionId, confirm, setParams]);
}

function ManageStripe({ billing }: { billing: BillingView }): ReactNode {
  const { user } = useAuth();
  const { cancel, resume, portal } = useBillingActions();
  const s = billing.subscription!;
  const viewing = !!user?.impersonatedBy;
  const end = s.periodEnd ? longDate(s.periodEnd) : '';
  return (
    <div className="flex flex-col gap-3">
      {s.status === 'past_due' ? (
        <Notice surface="well" tone="error">
          {tx('Не удалось списать оплату. Обновите карту в платёжном профиле — иначе доступ станет только для чтения.')}
        </Notice>
      ) : s.cancelAtPeriodEnd ? (
        <Notice surface="well">
          {tx('Подписка отменена. Доступ сохранится до {{v0}}, списаний больше не будет.', { v0: end })}
        </Notice>
      ) : (
        <p className="text-meta text-muted-foreground">
          {s.status === 'trialing'
            ? tx('Пробный период до {{v0}}. Затем подписка продлится автоматически.', { v0: end })
            : tx('Следующее списание — {{v0}}.', { v0: end })}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {s.cancelAtPeriodEnd ? (
          <Button size="sm" disabled={viewing || resume.isPending} onClick={() => resume.mutate()}>
            {tx('Возобновить подписку')}
          </Button>
        ) : (
          <ConfirmButton
            variant="outline"
            confirmLabel={tx('Да, отменить подписку')}
            disabled={viewing || cancel.isPending}
            onConfirm={() =>
              cancel.mutate(undefined, { onSuccess: () => toast.success(tx('Подписка отменена')) })
            }
          >
            {tx('Отменить подписку')}
          </ConfirmButton>
        )}
        {billing.hasCustomer ? (
          <Button size="sm" variant="ghost" disabled={viewing || portal.isPending} onClick={() => portal.mutate()}>
            <CreditCard className="size-4" /> {tx('Карта и счета')} <ExternalLink className="size-3.5 opacity-60" />
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function Buy({ billing }: { billing: BillingView }): ReactNode {
  const { user } = useAuth();
  const { checkout } = useBillingActions();
  const trial = billing.trialEligible ? billing.trial : null;
  return (
    <Section title={trial ? tx('Начните пробный период') : tx('Оформить подписку')}>
      {trial ? (
        <p className="text-meta text-muted-foreground">
          {tx('{{v0}} дней полного доступа за {{v1}} + НДС. Затем — выбранный тариф, если не отмените.', {
            v0: trial.days,
            v1: price(trial.priceMinor, trial.currency),
          })}
        </p>
      ) : null}
      <PlanCards
        pricing={billing}
        action={(plan) => (
          <Button
            className="w-full"
            disabled={!!user?.impersonatedBy || checkout.isPending}
            onClick={() => checkout.mutate(plan.key)}
          >
            {trial
              ? tx('Начать за {{v0}}', { v0: price(trial.priceMinor, trial.currency) })
              : tx('Оформить за {{v0}}', { v0: price(plan.priceMinor, plan.currency) })}
          </Button>
        )}
      />
      <p className="text-caption text-muted-foreground">
        {tx('Оплата на защищённой странице Stripe. Оформляя подписку, вы принимаете')}{' '}
        <Link to="/terms#subscription" className="text-cta hover:underline">
          {tx('условия использования')}
        </Link>{' '}
        {tx('и просите начать оказание услуги сразу —')}{' '}
        <Link to="/refund" className="text-cta hover:underline">
          {tx('порядок отмены и возврата')}
        </Link>
        .
      </p>
    </Section>
  );
}

/** Without online payments: the plans for reference, renewal through the administrator. */
function ManualPlans({ billing }: { billing: BillingView }): ReactNode {
  return (
    <Section title={tx('Тарифы')}>
      <div className="grid gap-2 sm:grid-cols-3">
        {billing.plans.map((p) => (
          <div key={p.key} className="bg-paper-sunk rounded-well flex flex-col gap-1 p-4">
            <span className="text-title font-semibold">{planName(p.months)}</span>
            <span className="text-section font-bold tabular-nums">{formatMoney(p.priceMinor, p.currency)}</span>
            <span className="text-caption text-muted-foreground">
              {p.months} {plural(p.months, ['месяц', 'месяца', 'месяцев'])}
            </span>
          </div>
        ))}
      </div>
      <p className="text-meta text-muted-foreground">
        {tx('Для продления или отмены подписки свяжитесь с администратором.')}{' '}
        <Link to="/pricing" className="text-cta hover:underline">
          {tx('Тарифы')}
        </Link>
        {' · '}
        <Link to="/refund" className="text-cta hover:underline">
          {tx('Отмена и возврат средств')}
        </Link>
      </p>
    </Section>
  );
}
