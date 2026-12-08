import { isAxiosError } from 'axios';
import type { ErrorCode } from '@psynote/contracts';

/** Normalized API failure: `{ error: { code, message, details } }` from the server. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'NETWORK',
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (isAxiosError(err)) {
    const body = err.response?.data as { error?: { code?: ErrorCode; message?: string; details?: unknown } } | undefined;
    if (err.response && body?.error?.code)
      return new ApiError(err.response.status, body.error.code, body.error.message ?? 'Ошибка', body.error.details);
    if (err.response) return new ApiError(err.response.status, 'INTERNAL', `Ошибка сервера (${err.response.status})`);
    return new ApiError(0, 'NETWORK', 'Нет связи с сервером. Проверьте интернет.');
  }
  return new ApiError(0, 'INTERNAL', err instanceof Error ? err.message : 'Неизвестная ошибка');
}

export function errorMessage(err: unknown): string {
  const e = toApiError(err);
  if (e.code === 'SUBSCRIPTION_EXPIRED') return 'Подписка закончилась — данные доступны только для чтения.';
  return e.message;
}
