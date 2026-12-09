import { useEffect, useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ShieldCheck } from 'lucide-react';
import { CheckoutElementsProvider } from '@stripe/react-stripe-js/checkout';
import type { CheckoutReturn, OfferPlan, PricingView } from '@psynote/contracts';
import { useEmbeddedCheckout } from '@/entities/billing/api';
import { periodLabel, price } from '@/entities/billing/format';
import { errorMessage, toApiError } from '@/shared/api/errors';
import { track } from '@/shared/analytics';
import { tx } from '@/shared/i18n';
import { plural } from '@/shared/lib/plural';
import { Notice } from '@/shared/ui';
import { Logo } from '@/widgets/app-layout/Logo';
import { LanguageSelect } from '@/widgets/app-layout/LanguageSelect';
import { PaymentForm, PaymentSkeleton } from './PaymentForm';
import { stripeAppearance, stripeFonts, stripeFor } from './stripe';
import { ValueSection } from './ValueSection';

/**
 * The checkout screen in the app's own look: on the left what the subscription gives and what the
 * money pays for, on the right the order and the payment form (Stripe Elements on a Checkout
 * Session). Used by the pay-first sign-up (/start) and by Settings → Subscription (/checkout).
 */
export function CheckoutView({
  pricing,
  plan,
  trial,
  returnTo,
  top,
}: {
  pricing: PricingView;
  plan: OfferPlan;
  /** The introductory trial, when this account still gets it (the session decides the price). */
  trial: PricingView['trial'];
  returnTo: CheckoutReturn;
  /** A back link or similar above the title. */
  top?: ReactNode;
}): ReactNode {
  return (
    <div className="bg-field relative isolate min-h-dvh overflow-x-hidden">
      <div aria-hidden className="auth-aurora pointer-events-none fixed inset-0 -z-10" />

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pt-5 lg:px-8">
        <Logo />
        <LanguageSelect instant compact />
      </header>

      <main className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:px-8 lg:py-12">
        <div className="flex flex-col gap-4 lg:col-start-1 lg:row-start-1">
          {top}
          <h1 className="text-[2.25rem] leading-[1.1] font-bold tracking-tight text-balance lg:text-[2.75rem]">
            {tx('Всё для частной практики')}{' '}
            <span className="auth-gradient-text">
              {tx('за {{v0}} {{v1}}', {
                v0: price(plan.priceMinor, plan.currency),
                v1: periodLabel(plan.months),
              })}
            </span>
          </h1>
          <p className="text-lead text-muted-foreground max-w-xl">
            {trial
              ? tx(
                  'Начните с пробного периода: {{v0}} полного доступа за {{v1}}. Понравится — подписка продлится сама, нет — отмените в настройках.',
                  {
                    v0: `${trial.days} ${plural(trial.days, ['день', 'дня', 'дней'])}`,
                    v1: price(trial.priceMinor, trial.currency),
                  },
                )
              : tx(
                  'Клиенты, сессии, оплаты и техники — в одном спокойном месте. На телефоне работает как приложение.',
                )}
          </p>
        </div>

        {/* Payment: second on phones (after the headline), the right column on desktops. */}
        <section
          aria-label={tx('Оплата')}
          className="bg-glass-thick rounded-sheet shadow-glass flex h-fit flex-col gap-5 p-5 backdrop-blur-2xl backdrop-saturate-180 sm:p-7 lg:sticky lg:top-8 lg:col-start-2 lg:row-span-2 lg:row-start-1"
        >
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-section font-semibold">{tx('Оплата')}</h2>
            <span className="text-caption text-muted-foreground inline-flex items-center gap-1.5">
              <ShieldCheck className="text-win size-4" aria-hidden />
              {tx('Защищено Stripe')}
            </span>
          </header>
          <EmbeddedPayment pricing={pricing} plan={plan} returnTo={returnTo} />
        </section>

        <ValueSection className="lg:col-start-1 lg:row-start-2" />
      </main>

      <footer className="text-caption text-muted-foreground mx-auto flex w-full max-w-6xl flex-wrap justify-center gap-x-4 gap-y-1 px-4 pb-8">
        <Link to="/pricing" className="hover:text-ink">
          {tx('Тарифы')}
        </Link>
        <Link to="/terms" className="hover:text-ink">
          {tx('Условия использования')}
        </Link>
        <Link to="/privacy" className="hover:text-ink">
          {tx('Политика конфиденциальности')}
        </Link>
        <Link to="/refund" className="hover:text-ink">
          {tx('Отмена и возврат средств')}
        </Link>
      </footer>
    </div>
  );
}

function EmbeddedPayment({
  pricing,
  plan,
  returnTo,
}: {
  pricing: PricingView;
  plan: OfferPlan;
  returnTo: CheckoutReturn;
}): ReactNode {
  const session = useEmbeddedCheckout(plan.key, returnTo);
  const redirect = session.data?.url ?? null;
  const clientSecret = session.data?.clientSecret ?? null;
  const key = pricing.publishableKey;

  // The server could not embed (no publishable key): Stripe's own page, as before.
  useEffect(() => {
    if (redirect) window.location.assign(redirect);
  }, [redirect]);
  useEffect(() => {
    if (session.error) track('ui.error', { code: toApiError(session.error).code, kind: 'checkout.start' });
  }, [session.error]);

  const options = useMemo(
    () =>
      clientSecret
        ? {
            clientSecret,
            elementsOptions: {
              appearance: stripeAppearance(),
              fonts: stripeFonts(),
              loader: 'never' as const,
            },
          }
        : null,
    [clientSecret],
  );
  const stripe = useMemo(() => (key ? stripeFor(key) : null), [key]);

  if (session.error)
    return (
      <Notice surface="well" tone="error">
        {errorMessage(session.error)}{' '}
        {toApiError(session.error).status === 409 ? (
          <Link to="/settings/subscription" className="font-semibold underline">
            {tx('Открыть подписку')}
          </Link>
        ) : null}
      </Notice>
    );
  if (!options || !stripe) return <PaymentSkeleton />;
  return (
    <CheckoutElementsProvider stripe={stripe} options={options}>
      <PaymentForm plan={plan} />
    </CheckoutElementsProvider>
  );
}
