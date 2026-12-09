import type { ReactNode } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useBilling } from '@/entities/billing/api';
import { useAuth } from '@/shared/auth/AuthContext';
import { tx } from '@/shared/i18n';
import { FullPageSpin } from '@/shared/ui';
import { CheckoutView } from '@/widgets/billing/CheckoutView';

const LIVE = ['trialing', 'active', 'past_due', 'incomplete'];

/** `/checkout?plan=month`: buying a plan from Settings → Subscription, back there after paying. */
export default function CheckoutPage(): ReactNode {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const { data: billing, isLoading } = useBilling();
  if (isLoading || !billing) return <FullPageSpin />;

  const plan = billing.plans.find((p) => p.key === params.get('plan'));
  const live = billing.subscription && LIVE.includes(billing.subscription.status);
  // Nothing to buy here: no such plan, payments off, a subscription already running, or an admin
  // viewing the account.
  if (!plan || !billing.paymentsEnabled || live || user?.impersonatedBy)
    return <Navigate to="/settings/subscription" replace />;

  return (
    <CheckoutView
      pricing={billing}
      plan={plan}
      trial={billing.trialEligible ? billing.trial : null}
      returnTo="settings"
      top={
        <Link
          to="/settings/subscription"
          className="text-meta text-muted-foreground hover:text-ink inline-flex w-fit items-center gap-1.5"
        >
          <ArrowLeft className="size-4" aria-hidden /> {tx('К подписке')}
        </Link>
      }
    />
  );
}
