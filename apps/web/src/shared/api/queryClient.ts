import { keepPreviousData, MutationCache, QueryClient } from '@tanstack/react-query';
import { toast } from '@/shared/ui';
import { ApiError, errorMessage } from './errors';
import { tx } from '@/shared/i18n';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Switching a filter or a date keeps the previous result on screen until the new one
        // arrives: no skeleton flash between states.
        placeholderData: keepPreviousData,
        refetchOnWindowFocus: false,
        // 4xx are not worth retrying; network and 5xx — once.
        retry: (count, error) =>
          count < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
    mutationCache: new MutationCache({
      onError: (error, _vars, _ctx, mutation) => {
        if (mutation.meta?.silent) return;
        const e = error instanceof ApiError ? error : null;
        if (e?.code === 'SUBSCRIPTION_EXPIRED') {
          toast.error(tx('Подписка закончилась'), {
            id: 'sub-expired',
            description: tx('Данные доступны только для чтения. Продлите подписку в настройках.'),
          });
          return;
        }
        toast.error(errorMessage(error));
      },
    }),
  });
}

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { silent?: boolean };
  }
}
