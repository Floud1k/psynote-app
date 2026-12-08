import { Body, Param, ParseUUIDPipe, Query, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { DomainError } from '../../shared-kernel/domain/domain-error.js';

export class ZodPipe<S extends z.ZodType> implements PipeTransform<unknown, z.infer<S>> {
  constructor(private readonly schema: S) {}

  transform(value: unknown): z.infer<S> {
    const r = this.schema.safeParse(value ?? {});
    if (r.success) return r.data;
    throw new DomainError(
      'VALIDATION_FAILED',
      r.error.issues[0]?.message ?? 'Некорректные данные',
      r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
}

/** @ZBody(Schema) — validated, typed request body. */
export const ZBody = (schema: z.ZodType) => Body(new ZodPipe(schema));
/** @ZQuery(Schema) — validated, typed query string. */
export const ZQuery = (schema: z.ZodType) => Query(new ZodPipe(schema));
/** @IdParam('id') — uuid path parameter (404 on malformed ids, never 500). */
export const IdParam = (name = 'id') =>
  Param(
    name,
    new ParseUUIDPipe({
      exceptionFactory: () => DomainError.notFound(),
    }),
  );
