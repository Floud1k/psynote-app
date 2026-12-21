import 'reflect-metadata';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { Provider } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';
import { Database } from './infrastructure/db/database.js';
import { runMigrations } from './infrastructure/db/migrate.js';
import { requestContextMiddleware } from './infrastructure/http/request-context.middleware.js';
import { createPino, PinoNestLogger } from './infrastructure/logging/logger.js';
import { SeedService } from './contexts/system/application/seed.service.js';
import type { Clock } from './shared-kernel/application/clock.js';

export interface CreateAppOptions {
  clock?: Clock;
  /** Skip request logging (tests). */
  quiet?: boolean;
  /** Extra global providers, e.g. a fake payment gateway in tests. */
  providers?: Provider[];
}

export async function createApp(env: Env, opts: CreateAppOptions = {}): Promise<NestExpressApplication> {
  const pino = createPino(opts.quiet ? 'silent' : env.LOG_LEVEL);
  const database = new Database({ url: env.DATABASE_URL, ssl: env.DATABASE_SSL, max: env.DATABASE_POOL_MAX });

  const app = await NestFactory.create<NestExpressApplication>(
    AppModule.forRoot({ env, database, ...(opts.clock ? { clock: opts.clock } : {}), ...(opts.providers ? { providers: opts.providers } : {}) }),
    { logger: new PinoNestLogger(pino), bodyParser: false, abortOnError: false },
  );

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          // Stripe.js and its frames: the payment form (Elements) and 3-D Secure.
          // … and the Google / Apple sign-in buttons and their popups.
          'script-src': [
            "'self'",
            'https://js.stripe.com',
            'https://*.js.stripe.com',
            'https://accounts.google.com',
            'https://appleid.cdn-apple.com',
          ],
          'frame-src': [
            'https://js.stripe.com',
            'https://*.js.stripe.com',
            'https://hooks.stripe.com',
            'https://accounts.google.com',
            'https://appleid.apple.com',
          ],
          'style-src': ["'self'", "'unsafe-inline'", 'https://accounts.google.com'],
          'img-src': ["'self'", 'data:', 'blob:', 'https://*.stripe.com'],
          'font-src': ["'self'", 'data:'],
          'connect-src': ["'self'", 'https://api.stripe.com', 'https://accounts.google.com'],
          'worker-src': ["'self'", 'blob:'],
          'manifest-src': ["'self'"],
          'frame-ancestors': ["'none'"],
          // TLS is terminated by the platform; upgrading would break plain-http local runs.
          'upgrade-insecure-requests': null,
        },
      },
      crossOriginEmbedderPolicy: false,
      // The Google / Apple sign-in popups report back to this page through window.opener.
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    }),
  );
  app.use(compression());
  app.use(cookieParser());
  app.use('/api/portability/import', express.json({ limit: '25mb' }));
  // The payment webhook signature is computed over the exact bytes: keep the raw body there.
  app.use('/api/billing/stripe/webhook', express.raw({ type: '*/*', limit: '1mb' }));
  app.use(express.json({ limit: '1mb' }));
  if (!opts.quiet) app.use(pinoHttp({ logger: pino, autoLogging: { ignore: (req) => req.url === '/api/health' } }));
  app.use(requestContextMiddleware);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  if (env.MIGRATE_ON_START) {
    await runMigrations(database, () => app.get(SeedService).run());
  }

  mountSpa(app, env);
  await app.init();
  return app;
}

/** Serves the built web app with an SPA fallback; /api stays with Nest. */
function mountSpa(app: NestExpressApplication, env: Env): void {
  const dir = env.STATIC_DIR ? path.resolve(env.STATIC_DIR) : path.resolve(process.cwd(), 'public');
  const index = path.join(dir, 'index.html');
  if (!existsSync(index)) return;
  app.use(
    express.static(dir, {
      index: false,
      setHeaders(res, file) {
        const base = path.basename(file);
        if (/^(sw\.js|workbox-.*\.js|manifest\.webmanifest|registerSW\.js)$/.test(base))
          res.setHeader('Cache-Control', 'no-cache');
        else if (file.includes(`${path.sep}assets${path.sep}`))
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        // The payment form lives in Stripe's frames (another origin) and loads our font from here.
        if (file.includes(`${path.sep}fonts${path.sep}`)) {
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        }
      },
    }),
  );
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path === '/api') return next();
    if (!req.accepts('html')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(index);
  });
}
