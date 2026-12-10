import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReferralView } from '@psynote/contracts';
import { api } from '@/shared/api/client';
import { useAuth } from '@/shared/auth/AuthContext';

/**
 * Referral program on the client: the code from an invite link (`?ref=CODE`, on any page — the
 * sign-up and the pay-first start page) is kept until the person is signed in, then applied once.
 */
const REF_KEY = 'psynote.ref';
const CODE = /^[A-Za-z0-9]{4,16}$/;

export const referralKey = ['billing', 'referral'] as const;

/** Called once at start: remembers `?ref=` from the address (a later link replaces an older one). */
export function captureReferralFromUrl(): void {
  try {
    const code = new URLSearchParams(window.location.search).get('ref');
    if (code && CODE.test(code)) localStorage.setItem(REF_KEY, code);
  } catch {
    // storage unavailable: the invitation is simply not applied
  }
}

export function pendingReferral(): string | null {
  try {
    return localStorage.getItem(REF_KEY);
  } catch {
    return null;
  }
}

function forgetReferral(): void {
  try {
    localStorage.removeItem(REF_KEY);
  } catch {
    // ignore
  }
}

export function useReferral() {
  const { status } = useAuth();
  return useQuery({
    queryKey: referralKey,
    queryFn: () => api.get<ReferralView>('/billing/referral'),
    enabled: status === 'authenticated',
  });
}

/**
 * Signed in with a remembered invite code: apply it once. The code is dropped after any answer
 * (applied, already applied, unknown, own code, not a new account) — only a network error keeps it.
 */
export function useClaimPendingReferral(): void {
  const { status } = useAuth();
  const qc = useQueryClient();
  const tried = useRef(false);
  const claim = useMutation({
    mutationFn: (code: string) => api.post<ReferralView>('/billing/referral/claim', { code }),
    onSuccess: (view) => {
      forgetReferral();
      qc.setQueryData(referralKey, view);
    },
    onError: (e: unknown) => {
      const statusCode = (e as { status?: number } | null)?.status;
      if (statusCode && statusCode >= 400 && statusCode < 500) forgetReferral();
    },
  });
  useEffect(() => {
    if (status !== 'authenticated' || tried.current) return;
    const code = pendingReferral();
    if (!code) return;
    tried.current = true;
    claim.mutate(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
}
