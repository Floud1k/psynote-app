import type { NextFunction, Request, Response } from 'express';
import { requestContext } from '../../shared-kernel/application/request-context.js';

export function requestContextMiddleware(req: Request, _res: Response, next: NextFunction): void {
  requestContext.run(
    {
      userId: null,
      role: null,
      impersonatorId: null,
      ip: req.ip ?? null,
      userAgent: (req.headers['user-agent'] ?? '').slice(0, 500) || null,
    },
    next,
  );
}
