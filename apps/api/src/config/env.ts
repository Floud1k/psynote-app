import { z } from 'zod';

const bool = (def: boolean) =>
  z
    .enum(['true', 'false', '1', '0', 'yes', 'no'])
    .optional()
    .transform((v) => (v === undefined ? def : ['true', '1', 'yes'].includes(v)));

/**
 * Public origin of the app: "psynote.org", "https://psynote.org/" → "https://psynote.org".
 * A missing scheme means https (http for localhost); paths and trailing slashes are dropped.
 */
const origin = (def: string) =>
  z
    .string()
    .default(def)
    .transform((v, ctx) => {
      const raw = v.trim();
      const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(raw)
        ? raw
        : `${/^(localhost|127\.0\.0\.1)(:|$)/.test(raw) ? 'http' : 'https'}://${raw}`;
      try {
        const u = new URL(withScheme);
        if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('scheme');
        return u.origin;
      } catch {
        ctx.addIssue({ code: 'custom', message: 'Must be the public URL of the app, e.g. https://psynote.org' });
        return z.NEVER;
      }
    });

const base64Key = z
  .string()
  .refine((s) => Buffer.from(s, 'base64').length === 32, 'Must be base64 of exactly 32 bytes');

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.string().min(1),
  DATABASE_SSL: bool(false),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL_SEC: z.coerce.number().int().min(60).default(900),
  REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  ENCRYPTION_KEY: base64Key,
  ENCRYPTION_KEY_VERSION: z.coerce.number().int().min(1).max(255).default(1),
  /** "1:base64,2:base64" — older keys kept for decryption during rotation. */
  ENCRYPTION_KEYS_PREVIOUS: z.string().default(''),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
  ADMIN_FORCE_RESET: bool(false),
  /** Free access every new account gets at sign-up, no card needed. 0 = none. */
  TRIAL_DAYS: z.coerce.number().int().min(0).max(365).default(14),
  /**
   * Online payments: price of the first month of the first subscription, in minor units of the plans'
   * currency (net, VAT is added at checkout); the plan's own price is charged from the second month.
   * 0 = no introductory price, the plan is charged at checkout.
   */
  INTRO_PRICE_MINOR: z.coerce.number().int().min(0).default(100),
  /** Online payments: with a key, plans are bought through Stripe Checkout. */
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  /** Publishable key (pk_…): the payment form is embedded in the app; without it Stripe's own page is used. */
  STRIPE_PUBLISHABLE_KEY: z.string().regex(/^pk_(test|live)_/, 'Stripe publishable key (pk_test_… / pk_live_…)').optional(),
  /** Stripe Tax adds VAT by the buyer's country (needs Stripe Tax set up in the dashboard). */
  STRIPE_AUTOMATIC_TAX: bool(true),
  /** Google sign-in: OAuth client id of type "Web application" (…apps.googleusercontent.com). */
  GOOGLE_CLIENT_ID: z.string().trim().min(1).optional(),
  /** Sign in with Apple: the Services ID (e.g. org.psynote.web), with psynote.org and /login as its return URL. */
  APPLE_CLIENT_ID: z.string().trim().min(1).optional(),
  APP_ORIGIN: origin('http://localhost:5173'),
  ALLOW_REGISTRATION: bool(true),
  ALLOW_IMPERSONATION: bool(false),
  MIGRATE_ON_START: bool(true),
  SEED_CATALOG: bool(true),
  DEFAULT_TIMEZONE: z.string().default('Europe/Minsk'),
  STATIC_DIR: z.string().optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  COOKIE_SECURE: bool(true),
  APP_VERSION: z.string().default('dev'),
  RAILWAY_GIT_COMMIT_SHA: z.string().optional(),
});

export type Env = z.infer<typeof EnvSchema>;

const StripeRule = EnvSchema.refine((e) => !e.STRIPE_SECRET_KEY || !!e.STRIPE_WEBHOOK_SECRET, {
  path: ['STRIPE_WEBHOOK_SECRET'],
  message: 'Required when STRIPE_SECRET_KEY is set (Stripe → Developers → Webhooks → signing secret)',
});

export const ENV = Symbol('Env');

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = StripeRule.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  return parsed.data;
}

export function parsePreviousKeys(spec: string): Map<number, Buffer> {
  const out = new Map<number, Buffer>();
  for (const part of spec.split(',').map((s) => s.trim()).filter(Boolean)) {
    const idx = part.indexOf(':');
    if (idx < 1) throw new Error('ENCRYPTION_KEYS_PREVIOUS: expected "version:base64" entries');
    const v = Number(part.slice(0, idx));
    const key = Buffer.from(part.slice(idx + 1), 'base64');
    if (!Number.isInteger(v) || v < 1 || v > 255 || key.length !== 32)
      throw new Error(`ENCRYPTION_KEYS_PREVIOUS: invalid entry for version ${part.slice(0, idx)}`);
    out.set(v, key);
  }
  return out;
}
