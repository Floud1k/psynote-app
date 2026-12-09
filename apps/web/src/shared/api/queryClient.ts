import { keepPreviousData, MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { track, trackFeature } from '@/shared/analytics';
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
    queryCache: new QueryCache({
      onError: (error) => track('ui.error', { code: errorCode(error), kind: 'load' }),
    }),
    mutationCache: new MutationCache({
      onSuccess: (_data, _vars, _ctx, mutation) => {
        if (mutation.meta?.track) trackFeature(mutation.meta.track);
      },
      onError: (error, _vars, _ctx, mutation) => {
        track('ui.error', {
          code: errorCode(error),
          kind: 'save',
          ...(mutation.meta?.track ? { feature: mutation.meta.track } : {}),
        });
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
    /** silent: no error toast; track: feature key recorded in product analytics on success. */
    mutationMeta: { silent?: boolean; track?: string };
  }
}

const errorCode = (error: unknown): string => (error instanceof ApiError ? error.code : 'UNKNOWN');
