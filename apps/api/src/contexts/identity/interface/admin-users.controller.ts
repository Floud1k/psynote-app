import { Controller, Delete, Get, HttpCode, Patch, Post } from '@nestjs/common';
import {
  AdminCreateUserRequest,
  AdminDeleteUserRequest,
  AdminResetPasswordRequest,
  AdminUpdateUserRequest,
  AdminUserListQuery,
  type AdminUser,
  type AdminUserStats,
  type Page,
} from '@psynote/contracts';
import { z } from 'zod';
import { CurrentUser, Roles, type AuthUser } from '../../../infrastructure/http/decorators.js';
import { IdParam, ZBody, ZQuery } from '../../../infrastructure/http/zod.js';
import { BillingService } from '../../billing/application/billing.service.js';
import { Subscription } from '../../billing/domain/subscription.js';
import { AdminUsersService } from '../application/admin-users.service.js';
import { AuthService } from '../application/auth.service.js';
import type { UserListRow } from '../application/queries.js';
import type { User } from '../domain/user.js';

@Controller('admin/users')
@Roles('admin')
export class AdminUsersController {
  constructor(
    private readonly admin: AdminUsersService,
    private readonly auth: AuthService,
    private readonly billing: BillingService,
  ) {}

  @Get()
  async list(@ZQuery(AdminUserListQuery) q: AdminUserListQuery): Promise<Page<AdminUser>> {
    const page = await this.admin.list(q);
    return { ...page, items: page.items.map((r) => this.fromRow(r)) };
  }

  @Post()
  async create(@ZBody(AdminCreateUserRequest) body: AdminCreateUserRequest): Promise<AdminUser> {
    return this.toView(await this.admin.create(body));
  }

  @Get(':id')
  async get(@IdParam() id: string): Promise<AdminUser> {
    return this.toView(await this.auth.requireUser(id));
  }

  @Patch(':id')
  async update(
    @CurrentUser() actor: AuthUser,
    @IdParam() id: string,
    @ZBody(AdminUpdateUserRequest) body: AdminUpdateUserRequest,
  ): Promise<AdminUser> {
    return this.toView(await this.admin.update(actor.id, id, body));
  }

  @HttpCode(200)
  @Post(':id/block')
  async block(@CurrentUser() actor: AuthUser, @IdParam() id: string): Promise<AdminUser> {
    return this.toView(await this.admin.block(actor.id, id));
  }

  @HttpCode(200)
  @Post(':id/unblock')
  async unblock(@IdParam() id: string): Promise<AdminUser> {
    return this.toView(await this.admin.unblock(id));
  }

  @HttpCode(200)
  @Post(':id/reset-password')
  async resetPassword(
    @IdParam() id: string,
    @ZBody(AdminResetPasswordRequest) body: z.infer<typeof AdminResetPasswordRequest>,
  ): Promise<{ ok: true }> {
    await this.admin.resetPassword(id, body.password);
    return { ok: true };
  }

  @HttpCode(200)
  @Post(':id/impersonate')
  impersonate(@CurrentUser() actor: AuthUser, @IdParam() id: string) {
    return this.auth.impersonate(actor.id, id);
  }

  @Delete(':id')
  async remove(
    @CurrentUser() actor: AuthUser,
    @IdParam() id: string,
    @ZBody(AdminDeleteUserRequest) body: z.infer<typeof AdminDeleteUserRequest>,
  ): Promise<{ ok: true }> {
    await this.admin.delete(actor.id, id, body.confirmEmail);
    return { ok: true };
  }

  @Get(':id/stats')
  async stats(@IdParam() id: string): Promise<AdminUserStats> {
    await this.auth.requireUser(id);
    const s = await this.admin.stats(id);
    return { ...s, lastActivityAt: s.lastActivityAt?.toISOString() ?? null };
  }

  private async toView(user: User): Promise<AdminUser> {
    const s = user.snapshot();
    return {
      id: s.id,
      email: s.email,
      name: s.name,
      role: s.role,
      status: s.status,
      createdAt: s.createdAt.toISOString(),
      lastLoginAt: s.lastLoginAt?.toISOString() ?? null,
      subscription: await this.billing.view(s.id),
    };
  }

  private fromRow(r: UserListRow): AdminUser {
    const sub = r.subscription
      ? Subscription.restore({ ...r.subscription, userId: r.id, note: '', updatedBy: null })
      : null;
    return {
      id: r.id,
      email: r.email,
      name: r.name,
      role: r.role,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      lastLoginAt: r.lastLoginAt?.toISOString() ?? null,
      subscription: this.billing.toView(sub),
    };
  }
}
