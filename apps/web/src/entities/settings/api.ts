import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateUserSettings, UserSettings } from '@psynote/contracts';
import { api } from '@/shared/api/client';
import { useAuth } from '@/shared/auth/AuthContext';

export const settingsKey = ['me', 'settings'] as const;

export function useSettings() {
  const { status } = useAuth();
  return useQuery({
    queryKey: settingsKey,
    queryFn: () => api.get<UserSettings>('/me/settings'),
    enabled: status === 'authenticated',
    staleTime: 5 * 60_000,
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: UpdateUserSettings) => api.patch<UserSettings>('/me/settings', patch),
    onSuccess: (data) => qc.setQueryData(settingsKey, data),
  });
}
