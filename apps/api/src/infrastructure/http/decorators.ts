import { SetMetadata, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { asOwnerId, type OwnerId } from '../../shared-kernel/domain/ids.js';
import { DomainError } from '../../shared-kernel/domain/domain-error.js';

export interface AuthUser {
  id: string;
  role: 'user' | 'admin';
  email: string;
  impersonatorId: string | null;
}

export type AuthedRequest = Request & { user?: AuthUser };

export const IS_PUBLIC = 'psynote:public';
export const ROLES = 'psynote:roles';
export const ALLOW_EXPIRED = 'psynote:allow-expired';

/** Route needs no authentication. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Route requires one of the roles. */
export const Roles = (...roles: AuthUser['role'][]) => SetMetadata(ROLES, roles);
/** Mutations allowed even when the subscription has expired. */
export const AllowExpired = () => SetMetadata(ALLOW_EXPIRED, true);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<AuthedRequest>();
  if (!req.user) throw new DomainError('UNAUTHORIZED', 'Требуется вход');
  return req.user;
});

/** Tenant scope of the request: the authenticated user's id. */
export const Owner = createParamDecorator((_: unknown, ctx: ExecutionContext): OwnerId => {
  const req = ctx.switchToHttp().getRequest<AuthedRequest>();
  if (!req.user) throw new DomainError('UNAUTHORIZED', 'Требуется вход');
  return asOwnerId(req.user.id);
});
