import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { tx } from '@/shared/i18n';
import { toast } from '@/shared/ui';
import { useBillingActions } from './api';

/**
 * Back from Stripe Checkout with ?checkout=<session>: apply the result right away instead of
 * waiting for the webhook (settings → subscription, and /welcome after the pay-first sign-up).
 */
export function useConfirmCheckout(): { pending: boolean } {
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
  return { pending: !!sessionId && confirm.isPending };
}
