import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContext {
  userId: string | null;
  role: 'user' | 'admin' | null;
  impersonatorId: string | null;
  ip: string | null;
  userAgent: string | null;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export function currentContext(): RequestContext {
  return (
    requestContext.getStore() ?? { userId: null, role: null, impersonatorId: null, ip: null, userAgent: null }
  );
}
