import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  AuthResponse,
  ChangePasswordRequest,
  MeResponse,
  Plan,
  SubscriptionView,
} from '@psynote/contracts';
import { api } from '@/shared/api/client';
import { useAuth } from '@/shared/auth/AuthContext';

export const useMySubscription = () =>
  useQuery({
    queryKey: ['me', 'subscription'],
    queryFn: () => api.get<SubscriptionView | null>('/me/subscription'),
  });
export const usePlans = () =>
  useQuery({ queryKey: ['me', 'plans'], queryFn: () => api.get<Plan[]>('/me/plans') });

export function useUpdateProfile() {
  const { reloadUser } = useAuth();
  return useMutation({
    mutationFn: (name: string) => api.patch<MeResponse>('/me/profile', { name }),
    onSuccess: () => reloadUser(),
  });
}

export function useChangePassword() {
  const { setSession } = useAuth();
  return useMutation({
    mutationFn: (b: ChangePasswordRequest) => api.post<AuthResponse>('/auth/change-password', b),
    onSuccess: (res) => setSession(res),
  });
}
