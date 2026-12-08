import { isAxiosError } from 'axios';
import type { ErrorCode } from '@psynote/contracts';
import { currentLang, tx } from '@/shared/i18n';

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
    const body = err.response?.data as
      { error?: { code?: ErrorCode; message?: string; details?: unknown } } | undefined;
    if (err.response && body?.error?.code)
      return new ApiError(
        err.response.status,
        body.error.code,
        body.error.message ?? tx('Ошибка'),
        body.error.details,
      );
    if (err.response)
      return new ApiError(
        err.response.status,
        'INTERNAL',
        tx('Ошибка сервера ({{v0}})', { v0: err.response.status }),
      );
    return new ApiError(0, 'NETWORK', tx('Нет связи с сервером. Проверьте интернет.'));
  }
  return new ApiError(0, 'INTERNAL', err instanceof Error ? err.message : tx('Неизвестная ошибка'));
}

/** Generic text per error code (Russian keys) for UI languages other than Russian. */
export const CODE_MESSAGE: Partial<Record<ErrorCode, string>> = {
  VALIDATION_FAILED: 'Проверьте поля формы',
  UNAUTHORIZED: 'Требуется вход',
  INVALID_CREDENTIALS: 'Неверный email или пароль',
  FORBIDDEN: 'Недостаточно прав',
  ACCOUNT_BLOCKED: 'Учётная запись заблокирована',
  NOT_FOUND: 'Не найдено',
  CONFLICT: 'Такая запись уже существует',
  EMAIL_TAKEN: 'Этот email уже зарегистрирован',
  REGISTRATION_CLOSED: 'Регистрация закрыта',
  SLOT_TAKEN: 'Это время уже занято',
  RATE_LIMITED: 'Слишком много попыток, попробуйте позже',
  PAYMENT_PROVIDER_ERROR: 'Платёжный сервис временно недоступен, попробуйте позже',
  INTERNAL: 'Внутренняя ошибка сервера',
};

/**
 * Message for the user. The server answers in Russian: in other UI languages a known server
 * text is translated, otherwise the generic message of its error code is shown.
 */
export function errorMessage(err: unknown): string {
  const e = toApiError(err);
  if (e.code === 'SUBSCRIPTION_EXPIRED')
    return tx('Подписка закончилась — данные доступны только для чтения.');
  if (currentLang() === 'ru' || e.code === 'NETWORK') return e.message;
  const translated = tx(e.message);
  if (translated !== e.message) return translated;
  const generic = CODE_MESSAGE[e.code];
  return generic ? tx(generic) : e.message;
}

/** Validation message from the shared zod schemas (Russian) in the UI language. */
export function fieldError(message: string | undefined): string | undefined {
  return message ? tx(message) : undefined;
}
