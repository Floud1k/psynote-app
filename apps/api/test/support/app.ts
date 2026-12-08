import type { Provider } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type TestAgent from 'supertest/lib/agent.js';
import { createApp } from '../../src/bootstrap.js';
import { loadEnv, type Env } from '../../src/config/env.js';
import { FixedClock } from '../../src/infrastructure/clock/system-clock.js';
import { DATABASE, type Database } from '../../src/infrastructure/db/database.js';
import { createTestDatabase } from './db.js';

export const TEST_KEY = Buffer.alloc(32, 7).toString('base64');
export const ADMIN = { email: 'admin@psynote.test', password: 'admin-pass-123' };

export interface TestApp {
  app: NestExpressApplication;
  http: TestAgent;
  clock: FixedClock;
  env: Env;
  db: Database;
  close: () => Promise<void>;
}

export async function startApp(
  overrides: Partial<Record<keyof Env, string>> = {},
  now = '2026-12-08T09:00:00Z',
  providers: Provider[] = [],
): Promise<TestApp> {
  const database = await createTestDatabase();
  const env = loadEnv({
    NODE_ENV: 'test',
    DATABASE_URL: database.url,
    JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-0123',
    ENCRYPTION_KEY: TEST_KEY,
    ADMIN_EMAIL: ADMIN.email,
    ADMIN_PASSWORD: ADMIN.password,
    COOKIE_SECURE: 'false',
    APP_ORIGIN: 'http://localhost:5173',
    ALLOW_IMPERSONATION: 'true',
    SEED_CATALOG: 'true',
    DATABASE_POOL_MAX: '4',
    ...overrides,
  });
  const clock = new FixedClock(new Date(now));
  const app = await createApp(env, { clock, quiet: !process.env.TEST_LOGS, providers });
  const http = request(app.getHttpServer());
  return {
    app,
    http,
    clock,
    env,
    db: app.get<Database>(DATABASE),
    close: async () => {
      await app.close();
      await app.get<Database>(DATABASE).close().catch(() => undefined);
      await database.drop();
    },
  };
}

let counter = 0;
export function uniqueEmail(prefix = 'user'): string {
  counter += 1;
  return `${prefix}${counter}-${Math.random().toString(36).slice(2, 7)}@psynote.test`;
}

/** Registers a user and returns an authorized agent helper. */
export async function registerUser(t: TestApp, name = 'Анна Психолог') {
  const email = uniqueEmail();
  const password = 'secret-pass-1';
  const res = await t.http.post('/api/auth/register').send({ email, password, name, acceptLegal: true }).expect(201);
  const token: string = res.body.accessToken;
  const cookie: string = (res.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('psn_rt='))!;
  return { email, password, token, cookie, id: res.body.user.id as string, auth: { Authorization: `Bearer ${token}` } };
}

export async function loginAdmin(t: TestApp) {
  const res = await t.http.post('/api/auth/login').send(ADMIN).expect(200);
  return { token: res.body.accessToken as string, id: res.body.user.id as string, auth: { Authorization: `Bearer ${res.body.accessToken}` } };
}
