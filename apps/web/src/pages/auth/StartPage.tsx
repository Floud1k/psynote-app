import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Check, CircleCheck } from 'lucide-react';
import { usePricing } from '@/entities/billing/api';
import { useAuth } from '@/shared/auth/AuthContext';
import { tx } from '@/shared/i18n';
import { FullPageSpin } from '@/shared/ui';
import { CheckoutView } from '@/widgets/billing/CheckoutView';
import { AuthShell } from './AuthShell';
import { RegisterForm, SignInLink, trialOffer } from './RegisterPage';

/**
 * Pay-first sign-up for invitations (`/start?utm_…&lang=uk`). Step 1 creates the account; step 2
 * is the checkout in the app's own look (Stripe Elements), and paying returns to /welcome for the
 * onboarding. UTM tags of the link are recorded as the first touch by the analytics tracker, so
 * the channels report shows which invitation paid. Without online payments it is the ordinary
 * sign-up.
 */
export function StartPage(): ReactNode {
  const { status, user } = useAuth();
  const { data: pricing, isLoading } = usePricing();
  const location = useLocation();

  const plan = pricing?.plans.find((p) => p.months === 1) ?? pricing?.plans[0];

  if (status === 'loading' || isLoading) return <FullPageSpin />;
  if (!pricing?.paymentsEnabled || !plan) return <Navigate to={`/register${location.search}`} replace />;
  const signedIn = status === 'authenticated';
  // Admins, impersonation and accounts that already have (or had) access go to the app.
  if (signedIn && (user?.role !== 'user' || user.impersonatedBy || user.subscription))
    return <Navigate to="/today" replace />;

  if (signedIn)
    return (
      <CheckoutView
        pricing={pricing}
        plan={plan}
        trial={pricing.trial}
        returnTo="welcome"
        top={
          <p className="text-meta text-win inline-flex items-center gap-1.5 font-medium">
            <CircleCheck className="size-4" aria-hidden />
            {tx('Аккаунт создан — остался последний шаг')}
          </p>
        }
      />
    );

  return (
    <AuthShell title={tx('Создайте блокнот')} description={trialOffer(pricing)} footer={<SignInLink />}>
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
        {/* After the sign-up the page re-renders signed in and shows the checkout. */}
        <RegisterForm form="start" submitLabel={tx('Продолжить к оплате')} />
      </div>
    </AuthShell>
  );
}
