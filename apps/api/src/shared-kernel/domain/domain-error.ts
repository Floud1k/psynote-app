import type { ErrorCode } from '@psynote/contracts';

/** A business rule violation or a lookup failure, mapped to HTTP by the interface layer. */
export class DomainError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'DomainError';
  }

  static notFound(what = 'Запись'): DomainError {
    return new DomainError('NOT_FOUND', `${what} не найдена`);
  }

  static rule(message: string, details?: unknown): DomainError {
    return new DomainError('DOMAIN_RULE', message, details);
  }

  static conflict(message: string): DomainError {
    return new DomainError('CONFLICT', message);
  }
}

export function invariant(cond: unknown, message: string): asserts cond {
  if (!cond) throw DomainError.rule(message);
}
