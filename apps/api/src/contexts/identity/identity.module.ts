import { Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { BillingModule } from '../billing/billing.module.js';
import { ACTIVITY_TRACKER } from './application/activity.js';
import { AdminUsersService } from './application/admin-users.service.js';
import { AuthService, IDENTITY_CONFIG, type IdentityConfig } from './application/auth.service.js';
import { SETTINGS_REPOSITORY, USER_QUERIES } from './application/queries.js';
import { DEFAULT_TIMEZONE, SettingsService } from './application/settings.service.js';
import {
  ACCESS_TOKENS,
  CONSENT_REPOSITORY,
  IDENTITY_LINK_REPOSITORY,
  IDENTITY_TOKEN_VERIFIER,
  IDENTITY_TOKEN_VERIFIER_OVERRIDE,
  PASSWORD_HASHER,
  REFRESH_TOKEN_REPOSITORY,
  USER_REPOSITORY,
  type IdentityTokenVerifier,
} from './domain/ports.js';
import { DrizzleIdentityLinkRepository } from './infrastructure/drizzle-identity-link.repository.js';
import { JoseIdentityTokenVerifier } from './infrastructure/jose-identity-token.verifier.js';
import { DrizzleConsentRepository } from './infrastructure/drizzle-consent.repository.js';
import { Argon2PasswordHasher } from './infrastructure/argon2-password-hasher.js';
import { DrizzleActivityTracker } from './infrastructure/drizzle-activity.tracker.js';
import { DrizzleRefreshTokenRepository } from './infrastructure/drizzle-refresh-token.repository.js';
import { DrizzleSettingsRepository } from './infrastructure/drizzle-settings.repository.js';
import { DrizzleUserQueries } from './infrastructure/drizzle-user.queries.js';
import { DrizzleUserRepository } from './infrastructure/drizzle-user.repository.js';
import { JoseAccessTokens } from './infrastructure/jose-access-tokens.js';
import { AdminUsersController } from './interface/admin-users.controller.js';
import { AuthController, MeController } from './interface/auth.controller.js';
import { COOKIE_CONFIG } from './interface/cookies.js';
import { JwtAuthGuard, RolesGuard } from './interface/guards.js';

@Module({
  imports: [BillingModule],
  controllers: [AuthController, MeController, AdminUsersController],
  providers: [
    AuthService,
    AdminUsersService,
    SettingsService,
    JwtAuthGuard,
    RolesGuard,
    { provide: USER_REPOSITORY, useClass: DrizzleUserRepository },
    { provide: REFRESH_TOKEN_REPOSITORY, useClass: DrizzleRefreshTokenRepository },
    { provide: SETTINGS_REPOSITORY, useClass: DrizzleSettingsRepository },
    { provide: USER_QUERIES, useClass: DrizzleUserQueries },
    { provide: CONSENT_REPOSITORY, useClass: DrizzleConsentRepository },
    { provide: ACTIVITY_TRACKER, useClass: DrizzleActivityTracker },
    { provide: PASSWORD_HASHER, useValue: new Argon2PasswordHasher() },
    { provide: IDENTITY_LINK_REPOSITORY, useClass: DrizzleIdentityLinkRepository },
    {
      provide: IDENTITY_TOKEN_VERIFIER,
      inject: [ENV, { token: IDENTITY_TOKEN_VERIFIER_OVERRIDE, optional: true }],
      useFactory: (env: Env, override?: IdentityTokenVerifier) =>
        override ?? new JoseIdentityTokenVerifier({ google: env.GOOGLE_CLIENT_ID ?? null, apple: env.APPLE_CLIENT_ID ?? null }),
    },
    {
      provide: ACCESS_TOKENS,
      inject: [ENV],
      useFactory: (env: Env) => new JoseAccessTokens(env.JWT_ACCESS_SECRET, env.JWT_ACCESS_TTL_SEC),
    },
    {
      provide: IDENTITY_CONFIG,
      inject: [ENV],
      useFactory: (env: Env): IdentityConfig => ({
        refreshTtlDays: env.REFRESH_TTL_DAYS,
        accessTtlSec: env.JWT_ACCESS_TTL_SEC,
        allowRegistration: env.ALLOW_REGISTRATION,
        allowImpersonation: env.ALLOW_IMPERSONATION,
        impersonationTtlSec: 15 * 60,
      }),
    },
    {
      provide: COOKIE_CONFIG,
      inject: [ENV],
      useFactory: (env: Env) => ({ secure: env.COOKIE_SECURE, appOrigin: env.APP_ORIGIN }),
    },
    { provide: DEFAULT_TIMEZONE, inject: [ENV], useFactory: (env: Env) => env.DEFAULT_TIMEZONE },
  ],
  exports: [AuthService, SettingsService, JwtAuthGuard, RolesGuard, PASSWORD_HASHER, USER_REPOSITORY],
})
export class IdentityModule {}
