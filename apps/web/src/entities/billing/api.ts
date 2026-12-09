import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BillingView, CheckoutResponse, CheckoutReturn, PricingView, RedirectResponse } from '@psynote/contracts';
import { api } from '@/shared/api/client';
import { useAuth } from '@/shared/auth/AuthContext';
import { currentLang } from '@/shared/i18n';

export const billingKey = ['billing', 'me'] as const;

/** Public prices (pricing page, also for guests). */
export const usePricing = () =>
  useQuery({ queryKey: ['billing', 'pricing'], queryFn: () => api.get<PricingView>('/billing/pricing'), staleTime: 5 * 60_000 });

export function useBilling() {
  const { status } = useAuth();
  return useQuery({
    queryKey: billingKey,
    queryFn: () => api.get<BillingView>('/billing/me'),
    enabled: status === 'authenticated',
  });
}

/** Leaves the app for a Stripe-hosted page (checkout or billing portal). */
const go = (r: RedirectResponse) => window.location.assign(r.url);

export function useBillingActions() {
  const qc = useQueryClient();
  const { reloadUser } = useAuth();
  /** Subscription access changed: refresh billing and the user (banners, read-only mode). */
  const applied = async (view: BillingView) => {
    qc.setQueryData(billingKey, view);
    await reloadUser();
    await qc.invalidateQueries({ queryKey: ['me', 'subscription'] });
  };
  return {
    /** Stripe's own checkout page (used when the embedded form is not configured). */
    checkout: useMutation({
      mutationFn: ({ planKey, returnTo }: { planKey: string; returnTo?: CheckoutReturn }) =>
        api.post<CheckoutResponse>('/billing/checkout', { planKey, locale: currentLang(), returnTo }),
      onSuccess: (r) => {
        if (r.url) go({ url: r.url });
      },
    }),
    confirm: useMutation({
      mutationFn: (sessionId: string) => api.post<BillingView>('/billing/checkout/confirm', { sessionId }),
      onSuccess: applied,
    }),
    cancel: useMutation({ mutationFn: () => api.post<BillingView>('/billing/cancel'), onSuccess: applied }),
    resume: useMutation({ mutationFn: () => api.post<BillingView>('/billing/resume'), onSuccess: applied }),
    portal: useMutation({
      mutationFn: () => api.post<RedirectResponse>('/billing/portal', { locale: currentLang() }),
      onSuccess: go,
    }),
  };
}

/**
 * A Checkout Session for the embedded payment form. Created once per plan and destination (the
 * query cache also absorbs React's double mount); a server that cannot embed answers with a page
 * URL instead, and the caller redirects.
 */
export function useEmbeddedCheckout(planKey: string | undefined, returnTo: CheckoutReturn) {
  return useQuery({
    queryKey: ['billing', 'checkout', planKey, returnTo],
    queryFn: () =>
      api.post<CheckoutResponse>('/billing/checkout', { planKey, locale: currentLang(), returnTo, embedded: true }),
    enabled: !!planKey,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    placeholderData: undefined,
  });
}
