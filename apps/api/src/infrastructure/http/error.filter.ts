import { Catch, HttpException, HttpStatus, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import type { ApiError, ErrorCode } from '@psynote/contracts';
import { DomainError } from '../../shared-kernel/domain/domain-error.js';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHORIZED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  ACCOUNT_BLOCKED: 403,
  REGISTRATION_CLOSED: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  EMAIL_TAKEN: 409,
  SLOT_TAKEN: 409,
  SUBSCRIPTION_EXPIRED: 402,
  DOMAIN_RULE: 422,
  RATE_LIMITED: 429,
  PAYMENT_PROVIDER_ERROR: 502,
  INTERNAL: 500,
};

const HTTP_CODE: Record<number, ErrorCode> = {
  400: 'VALIDATION_FAILED',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'VALIDATION_FAILED',
  429: 'RATE_LIMITED',
};

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('Http');

  catch(err: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    let status: number;
    let body: ApiError;

    if (err instanceof DomainError) {
      status = STATUS[err.code];
      body = { error: { code: err.code, message: err.message, details: err.details } };
    } else if (err instanceof HttpException) {
      status = err.getStatus();
      const code = HTTP_CODE[status] ?? (status >= 500 ? 'INTERNAL' : 'VALIDATION_FAILED');
      const message =
        status === 429 ? 'Слишком много попыток, попробуйте позже' : status === 404 ? 'Не найдено' : err.message;
      body = { error: { code, message } };
    } else if (isPayloadTooLarge(err)) {
      status = 413;
      body = { error: { code: 'VALIDATION_FAILED', message: 'Слишком большой запрос' } };
    } else if (isPgUniqueViolation(err)) {
      status = 409;
      body = { error: { code: 'CONFLICT', message: 'Такая запись уже существует' } };
    } else {
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      this.logger.error(err instanceof Error ? err.stack : String(err));
      body = { error: { code: 'INTERNAL', message: 'Внутренняя ошибка сервера' } };
    }
    if (body.error.details === undefined) delete body.error.details;
    res.status(status).json(body);
  }
}

function isPayloadTooLarge(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { type?: string }).type === 'entity.too.large';
}

function isPgUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } } | null;
  return e?.code === '23505' || e?.cause?.code === '23505';
}
