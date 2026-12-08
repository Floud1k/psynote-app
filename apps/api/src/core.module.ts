import { Global, Module, type DynamicModule, type Provider } from '@nestjs/common';
import { ENV, parsePreviousKeys, type Env } from './config/env.js';
import { DATABASE, Database } from './infrastructure/db/database.js';
import { AesGcmFieldCipher } from './infrastructure/crypto/aes-gcm-field-cipher.js';
import { SystemClock } from './infrastructure/clock/system-clock.js';
import { InProcessEventBus } from './infrastructure/events/in-process-event-bus.js';
import { CLOCK, type Clock } from './shared-kernel/application/clock.js';
import { EVENT_BUS } from './shared-kernel/application/event-bus.js';
import { FIELD_CIPHER } from './shared-kernel/application/field-cipher.js';
import { TRANSACTION } from './shared-kernel/application/transaction.js';

export interface CoreOptions {
  env: Env;
  clock?: Clock;
  database?: Database;
  /** Extra global providers (tests replace adapters of external services this way). */
  providers?: Provider[];
}

/** Process-wide infrastructure shared by every bounded context. */
@Global()
@Module({})
export class CoreModule {
  static forRoot(opts: CoreOptions): DynamicModule {
    const { env } = opts;
    const providers: Provider[] = [
      { provide: ENV, useValue: env },
      {
        provide: DATABASE,
        useFactory: () =>
          opts.database ?? new Database({ url: env.DATABASE_URL, ssl: env.DATABASE_SSL, max: env.DATABASE_POOL_MAX }),
      },
      { provide: TRANSACTION, useExisting: DATABASE },
      { provide: CLOCK, useValue: opts.clock ?? new SystemClock() },
      { provide: EVENT_BUS, useValue: new InProcessEventBus() },
      {
        provide: FIELD_CIPHER,
        useFactory: () =>
          new AesGcmFieldCipher(
            Buffer.from(env.ENCRYPTION_KEY, 'base64'),
            env.ENCRYPTION_KEY_VERSION,
            parsePreviousKeys(env.ENCRYPTION_KEYS_PREVIOUS),
          ),
      },
      ...(opts.providers ?? []),
    ];
    return { module: CoreModule, providers, exports: providers.map((p) => (p as { provide: symbol }).provide) };
  }
}
