import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { currentContext } from '../../../shared-kernel/application/request-context.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { IS_PUBLIC, ROLES, type AuthedRequest, type AuthUser } from '../../../infrastructure/http/decorators.js';
import { AuthService } from '../application/auth.service.js';
import { ACTIVITY_TRACKER, type ActivityTracker } from '../application/activity.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    @Inject(ACTIVITY_TRACKER) private readonly activity: ActivityTracker,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) {
      if (isPublic) return true;
      throw new DomainError('UNAUTHORIZED', 'Требуется вход');
    }
    let user: AuthUser;
    try {
      user = await this.auth.authenticate(token);
    } catch (e) {
      if (isPublic) return true;
      throw e;
    }
    req.user = user;
    const store = currentContext();
    store.userId = user.id;
    store.role = user.role;
    store.impersonatorId = user.impersonatorId;
    this.activity.touch(user.id);
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<AuthUser['role'][]>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (!roles?.length) return true;
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    if (!req.user) throw new DomainError('UNAUTHORIZED', 'Требуется вход');
    if (req.user.impersonatorId) throw new DomainError('FORBIDDEN', 'Недоступно в режиме просмотра от имени пользователя');
    if (!roles.includes(req.user.role)) throw new DomainError('FORBIDDEN', 'Недостаточно прав');
    return true;
  }
}
