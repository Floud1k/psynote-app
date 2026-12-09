import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { LockKeyhole, TicketPercent, X } from 'lucide-react';
import { PaymentElement, TaxIdElement, useCheckoutElements } from '@stripe/react-stripe-js/checkout';
import type { OfferPlan } from '@psynote/contracts';
import { track } from '@/shared/analytics';
import { currentLocale, tx } from '@/shared/i18n';
import { plural } from '@/shared/lib/plural';
import { Button, Checkbox, Input, Notice, Skeleton, cn } from '@/shared/ui';
import { periodLabel, planName } from '@/entities/billing/format';

type Checkout = Extract<ReturnType<typeof useCheckoutElements>, { type: 'success' }>['checkout'];

/** Stripe gives seconds; older payloads milliseconds. */
const fromStripeTime = (t: number) => new Date(t < 1e12 ? t * 1000 : t);
const longDate = (d: Date) => d.toLocaleDateString(currentLocale(), { day: 'numeric', month: 'long' });

/**
 * The payment step inside CheckoutElementsProvider: what is paid today and later (amounts come
 * from the Checkout Session, so tax and discounts are exact), a promotion code, the card (Payment
 * Element), an optional VAT id, and the pay button. Paying returns to the app (`return_url`),
 * where the subscription is confirmed.
 */
export function PaymentForm({ plan }: { plan: OfferPlan }): ReactNode {
  const state = useCheckoutElements();
  if (state.type === 'loading') return <PaymentSkeleton />;
  if (state.type === 'error')
    return (
      <Notice surface="well" tone="error">
        {state.error.message}
      </Notice>
    );
  return <ReadyForm checkout={state.checkout} plan={plan} />;
}

export function PaymentSkeleton(): ReactNode {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label={tx('Загружаем оплату')}>
      <Skeleton className="rounded-well h-28" />
      <Skeleton className="rounded-well h-44" />
      <Skeleton className="h-11 rounded-full" />
    </div>
  );
}

function ReadyForm({ checkout, plan }: { checkout: Checkout; plan: OfferPlan }): ReactNode {
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trial = checkout.recurring?.trial ?? null;
  const today = checkout.total.total;

  const pay = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPaying(true);
    track('feature.used', { feature: 'billing.pay', trial: !!trial });
    const result = await checkout.confirm();
    // On success the browser is already leaving for the return URL (or a 3-D Secure page).
    if (result.type === 'error') {
      track('ui.error', { code: result.error.code ?? 'PAYMENT_FAILED', kind: 'checkout.confirm' });
      setError(result.error.message);
      setPaying(false);
    }
  };

  return (
    <form className="flex flex-col gap-5" onSubmit={pay} noValidate>
      <OrderSummary checkout={checkout} plan={plan} />
      <PromotionCode checkout={checkout} />

      <div className="flex flex-col gap-3">
        <PaymentElement options={{ layout: { type: 'tabs' } }} />
        <BusinessTaxId />
      </div>

      {error || checkout.lastPaymentError ? (
        <Notice surface="well" tone="error">
          {error ?? checkout.lastPaymentError?.message}
        </Notice>
      ) : null}

      <Button
        type="submit"
        size="lg"
        className="w-full"
        loading={paying}
        disabled={!checkout.canConfirm}
        data-track="checkout.pay"
      >
        <LockKeyhole className="size-4" aria-hidden />
        {trial
          ? tx('Начать пробный период — {{v0}}', { v0: today.amount })
          : tx('Оплатить {{v0}}', { v0: today.amount })}
      </Button>

      <p className="text-caption text-muted-foreground text-center leading-relaxed">
        {tx('Платёж проводит Stripe — данные карты к нам не попадают. Оформляя подписку, вы принимаете')}{' '}
        <Link to="/terms#subscription" className="text-cta hover:underline">
          {tx('условия использования')}
        </Link>{' '}
        {tx('и просите начать оказание услуги сразу —')}{' '}
        <Link to="/refund" className="text-cta hover:underline">
          {tx('порядок отмены и возврата')}
        </Link>
        .
      </p>
    </form>
  );
}

/** Today's charge, tax and discount, then what follows — all from the session, in its currency. */
function OrderSummary({ checkout, plan }: { checkout: Checkout; plan: OfferPlan }): ReactNode {
  const { total } = checkout;
  const recurring = checkout.recurring;
  const trial = recurring?.trial ?? null;
  const taxReady = checkout.tax.status === 'ready';
  const hasTax = total.taxExclusive.minorUnitsAmount > 0;
  const trialEnd = trial ? fromStripeTime(trial.trialEnd) : null;

  return (
    <section className="bg-paper-sunk rounded-well flex flex-col gap-2.5 p-4" aria-label={tx('Ваш заказ')}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-title font-semibold">{planName(plan.months)}</span>
        {trial ? (
          <span className="bg-cta/12 text-cta text-caption rounded-full px-2.5 py-0.5 font-semibold">
            {tx('Пробный период')}
          </span>
        ) : null}
      </div>

      <dl className="text-meta flex flex-col gap-1.5">
        <Row
          label={
            trial
              ? tx('{{v0}} полного доступа', {
                  v0: `${trial.trialPeriodDays} ${plural(trial.trialPeriodDays, ['день', 'дня', 'дней'])}`,
                })
              : periodLabel(plan.months)
          }
          value={total.subtotal.amount}
        />
        {total.discount.minorUnitsAmount > 0 ? (
          <Row label={tx('Скидка')} value={`−${total.discount.amount}`} tone="win" />
        ) : null}
        {hasTax ? (
          <Row label={tx('НДС')} value={total.taxExclusive.amount} />
        ) : !taxReady ? (
          <Row
            label={tx('НДС')}
            value={<span className="text-muted-foreground">{tx('после ввода страны')}</span>}
          />
        ) : null}
        <div className="border-line mt-1 flex items-baseline justify-between gap-3 border-t pt-2.5">
          <dt className="text-control font-semibold">{tx('К оплате сегодня')}</dt>
          <dd className="text-section font-bold tabular-nums">{total.total.amount}</dd>
        </div>
      </dl>

      {recurring ? (
        <p className="text-caption text-muted-foreground">
          {trialEnd
            ? tx('С {{v0}} — {{v1}} {{v2}}, если не отмените. Отменить можно в любой момент.', {
                v0: longDate(trialEnd),
                v1: recurring.dueNext.total.amount,
                v2: periodLabel(plan.months),
              })
            : tx('Затем {{v0}} {{v1}}. Отменить можно в любой момент.', {
                v0: recurring.dueNext.total.amount,
                v1: periodLabel(plan.months),
              })}
          {!taxReady ? ` ${tx('+ НДС')}` : ''}
        </p>
      ) : null}
    </section>
  );
}

/** VAT id for businesses (reverse charge): hidden behind a switch so individuals see only the card. */
function BusinessTaxId(): ReactNode {
  const [business, setBusiness] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Checkbox
        label={tx('Покупаю как компания — указать VAT ID')}
        checked={business}
        onCheckedChange={(v) => setBusiness(v === true)}
        data-track="checkout.business"
      />
      {business ? <TaxIdElement options={{ visibility: 'always' }} /> : null}
    </div>
  );
}

function Row({ label, value, tone }: { label: ReactNode; value: ReactNode; tone?: 'win' }): ReactNode {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn('tabular-nums', tone === 'win' && 'text-win')}>{value}</dd>
    </div>
  );
}

function PromotionCode({ checkout }: { checkout: Checkout }): ReactNode {
  const applied = checkout.discountAmounts?.find((d) => d.promotionCode) ?? null;
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (applied)
    return (
      <div className="text-meta flex items-center justify-between gap-2">
        <span className="text-win inline-flex items-center gap-1.5 font-medium">
          <TicketPercent className="size-4" aria-hidden />
          {tx('Промокод {{v0}} применён', { v0: applied.promotionCode ?? '' })}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={async () => {
            setBusy(true);
            await checkout.removePromotionCode();
            setBusy(false);
          }}
          disabled={busy}
          aria-label={tx('Убрать промокод')}
        >
          <X className="size-4" aria-hidden />
        </Button>
      </div>
    );

  if (!open)
    return (
      <button
        type="button"
        className="text-meta text-cta inline-flex w-fit items-center gap-1.5 font-medium hover:underline"
        onClick={() => setOpen(true)}
        data-track="checkout.promo.open"
      >
        <TicketPercent className="size-4" aria-hidden />
        {tx('Есть промокод?')}
      </button>
    );

  const apply = async () => {
    const value = code.trim();
    if (!value) return;
    setBusy(true);
    setError(null);
    const r = await checkout.applyPromotionCode(value);
    setBusy(false);
    if (r.type === 'error') {
      track('ui.error', { code: 'PROMO_INVALID', kind: 'checkout.promo' });
      setError(r.error.message);
    } else track('feature.used', { feature: 'billing.promo' });
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void apply();
            }
          }}
          placeholder={tx('Промокод')}
          aria-label={tx('Промокод')}
          invalid={!!error}
          autoFocus
          autoCapitalize="characters"
          spellCheck={false}
        />
        <Button type="button" variant="secondary" onClick={apply} loading={busy} disabled={!code.trim()}>
          {tx('Применить')}
        </Button>
      </div>
      {error ? <p className="text-caption text-bad">{error}</p> : null}
    </div>
  );
}
