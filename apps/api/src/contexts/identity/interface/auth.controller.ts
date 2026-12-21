import { Controller, Get, HttpCode, Inject, Patch, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  AcceptLegalRequest,
  ChangePasswordRequest,
  LoginRequest,
  OAuthLoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  UpdateUserSettings,
  type AuthProvidersView,
  type AuthResponse,
  type MeResponse,
  type UserSettings,
} from '@psynote/contracts';
import { AllowExpired, CurrentUser, Public, type AuthUser } from '../../../infrastructure/http/decorators.js';
import { ZBody } from '../../../infrastructure/http/zod.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { BillingService } from '../../billing/application/billing.service.js';
import { AuthService, type IssuedSession } from '../application/auth.service.js';
import { SettingsService } from '../application/settings.service.js';
import {
  COOKIE_CONFIG,
  clearRefreshCookie,
  isAllowedOrigin,
  readRefreshCookie,
  setRefreshCookie,
  type CookieConfig,
} from './cookies.js';
import { toMe } from './mappers.js';

const meta = (req: Request) => ({ ip: req.ip ?? null, userAgent: req.headers['user-agent']?.slice(0, 500) ?? null });

@Controller('auth')
@AllowExpired()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly billing: BillingService,
    @Inject(COOKIE_CONFIG) private readonly cookies: CookieConfig,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  async register(
    @ZBody(RegisterRequest) body: RegisterRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    return this.respond(await this.auth.register(body, meta(req)), res);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  async login(
    @ZBody(LoginRequest) body: LoginRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    return this.respond(await this.auth.login(body, meta(req)), res);
  }

  /** Which "Sign in with …" buttons to show, and the client ids they need. */
  @Public()
  @Get('providers')
  providers(): AuthProvidersView {
    return this.auth.oauthClientIds;
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('oauth')
  async oauth(
    @ZBody(OAuthLoginRequest) body: OAuthLoginRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    return this.respond(await this.auth.oauthLogin(body, meta(req)), res);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponse> {
    if (!isAllowedOrigin(req, this.cookies)) throw new DomainError('FORBIDDEN', 'Недопустимый источник запроса');
    try {
      return this.respond(await this.auth.refresh(readRefreshCookie(req), meta(req)), res);
    } catch (e) {
      clearRefreshCookie(res, this.cookies);
      throw e;
    }
  }

  @Public()
  @HttpCode(200)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<{ ok: true }> {
    if (!isAllowedOrigin(req, this.cookies)) throw new DomainError('FORBIDDEN', 'Недопустимый источник запроса');
    await this.auth.logout(readRefreshCookie(req));
    clearRefreshCookie(res, this.cookies);
    return { ok: true };
  }

  @HttpCode(200)
  @Post('change-password')
  async changePassword(
    @CurrentUser() user: AuthUser,
    @ZBody(ChangePasswordRequest) body: ChangePasswordRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    if (user.impersonatorId) throw new DomainError('FORBIDDEN', 'Недоступно в режиме просмотра');
    return this.respond(await this.auth.changePassword(user.id, body.currentPassword, body.newPassword, meta(req)), res);
  }

  @Get('me')
  async me(@CurrentUser() user: AuthUser): Promise<MeResponse> {
    const u = await this.auth.requireUser(user.id);
    return toMe(u, await this.billing.view(u.id), user.impersonatorId, await this.auth.legalAccepted(u.id));
  }

  private async respond(session: IssuedSession, res: Response): Promise<AuthResponse> {
    setRefreshCookie(res, session.refreshToken, session.refreshExpiresAt, this.cookies);
    return {
      accessToken: session.accessToken,
      expiresIn: session.expiresIn,
      user: toMe(session.user, await this.billing.view(session.user.id), session.impersonatorId, await this.auth.legalAccepted(session.user.id)),
    };
  }
}

@Controller('me')
@AllowExpired()
export class MeController {
  constructor(
    private readonly auth: AuthService,
    private readonly settings: SettingsService,
    private readonly billing: BillingService,
  ) {}

  @Get('settings')
  getSettings(@CurrentUser() user: AuthUser): Promise<UserSettings> {
    return this.settings.get(user.id);
  }

  @Patch('settings')
  updateSettings(@CurrentUser() user: AuthUser, @ZBody(UpdateUserSettings) body: UpdateUserSettings): Promise<UserSettings> {
    return this.settings.update(user.id, body);
  }

  @Patch('profile')
  async updateProfile(@CurrentUser() user: AuthUser, @ZBody(UpdateProfileRequest) body: UpdateProfileRequest): Promise<MeResponse> {
    const u = await this.auth.updateProfile(user.id, body.name);
    return toMe(u, await this.billing.view(u.id), user.impersonatorId, await this.auth.legalAccepted(u.id));
  }

  /** Accept the current privacy policy & terms (existing users after a version change). */
  @HttpCode(200)
  @Post('legal/accept')
  async acceptLegal(@CurrentUser() user: AuthUser, @ZBody(AcceptLegalRequest) _body: AcceptLegalRequest, @Req() req: Request) {
    if (user.impersonatorId) throw new DomainError('FORBIDDEN', 'Недоступно в режиме просмотра');
    await this.auth.acceptLegal(user.id, meta(req));
    return { ok: true };
  }

  @Get('subscription')
  subscription(@CurrentUser() user: AuthUser) {
    return this.billing.view(user.id);
  }

  @Get('plans')
  plans() {
    return this.billing.listPlans(false);
  }
}

