import { useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Check, LockKeyhole } from 'lucide-react';
import { usePricing, useBillingActions } from '@/entities/billing/api';
import { track } from '@/shared/analytics';
import { errorMessage, toApiError } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { tx } from '@/shared/i18n';
import { Button, FullPageSpin, Notice } from '@/shared/ui';
import { AuthShell } from './AuthShell';
import { RegisterForm, SignInLink, trialOffer } from './RegisterPage';

/**
 * Pay-first sign-up for invitations (`/start?utm_…&lang=uk`): the account is created on one
 * screen and the visitor goes straight to Stripe Checkout for the trial; the onboarding comes
 * after the payment (Stripe returns to /welcome). UTM tags of the link are recorded as the first
 * touch by the analytics tracker, so the channels report shows which invitation paid.
 * Without online payments it is the ordinary sign-up.
 */
export function StartPage(): ReactNode {
  const { status, user } = useAuth();
  const { data: pricing, isLoading } = usePricing();
  const { checkout } = useBillingActions();
  const location = useLocation();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const plan = pricing?.plans.find((p) => p.months === 1) ?? pricing?.plans[0];

  const pay = async () => {
    if (!plan) return;
    setError(null);
    setLeaving(true);
    try {
      // On success the browser leaves for Stripe (the mutation assigns the location).
      await checkout.mutateAsync({ planKey: plan.key, returnTo: 'welcome' });
    } catch (e) {
      track('ui.error', { code: toApiError(e).code, kind: 'start.checkout' });
      setError(errorMessage(e));
      setLeaving(false);
    }
  };

  if (status === 'loading' || isLoading) return <FullPageSpin />;
  if (!pricing?.paymentsEnabled || !plan) return <Navigate to={`/register${location.search}`} replace />;
  const signedIn = status === 'authenticated';
  if (signedIn && leaving) return <FullPageSpin />;
  // Admins, impersonation and accounts that already have (or had) access go to the app.
  if (signedIn && (user?.role !== 'user' || user.impersonatedBy || user.subscription))
    return <Navigate to="/today" replace />;

  return (
    <AuthShell
      title={signedIn ? tx('Осталось оформить пробный период') : tx('Создайте блокнот')}
      description={trialOffer(pricing)}
      footer={signedIn ? undefined : <SignInLink />}
    >
      <div className="flex flex-col gap-4">
        <ul className="text-meta text-muted-foreground flex flex-col gap-1.5">
          {[
            tx('Полный доступ ко всем функциям с первого дня'),
            tx('Отмените до конца пробного периода — и больше ничего не спишется'),
            tx('Оплата картой через Stripe — данные карты к нам не попадают'),
          ].map((t) => (
            <li key={t} className="flex items-start gap-2">
              <Check className="text-cta mt-0.5 size-4 shrink-0" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
        {error ? (
          <Notice surface="well" tone="error">
            {error}
          </Notice>
        ) : null}
        {signedIn ? (
          <Button
            size="lg"
            className="w-full"
            loading={checkout.isPending}
            onClick={pay}
            data-track="start.checkout"
          >
            <LockKeyhole className="size-4" aria-hidden />
            {tx('Перейти к оплате')}
          </Button>
        ) : (
          <RegisterForm form="start" submitLabel={tx('Продолжить к оплате')} onRegistered={pay} />
        )}
      </div>
    </AuthShell>
  );
}
