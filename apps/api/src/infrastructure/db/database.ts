import { AsyncLocalStorage } from 'node:async_hooks';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema/index.js';
import type { TransactionRunner } from '../../shared-kernel/application/transaction.js';

export type Schema = typeof schema;
export type Db = NodePgDatabase<Schema>;

export const DATABASE = Symbol('Database');

// Return dates/times as plain strings: they are wall-clock values, never shift them.
pg.types.setTypeParser(1082, (v) => v); // date
pg.types.setTypeParser(1083, (v) => v); // time

/**
 * A pg client that runs its own promise-style queries one after another. Inside a transaction
 * every query shares one client; application code may still issue them concurrently
 * (Promise.all), which pg only tolerates with a deprecation warning.
 */
class SerialClient extends pg.Client {
  private tail: Promise<unknown> = Promise.resolve();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override query(...args: any[]): any {
    const last = args[args.length - 1];
    const usesCallback = typeof last === 'function' || (args[0] && typeof args[0].submit === 'function');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (usesCallback) return (super.query as any)(...args);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const run = () => (super.query as any)(...args);
    const p = this.tail.then(run, run);
    this.tail = p.catch(() => undefined);
    return p;
  }
}

export interface DatabaseOptions {
  url: string;
  ssl?: boolean;
  max?: number;
}

/** Owns the pool and the ambient transaction (AsyncLocalStorage). */
export class Database implements TransactionRunner {
  readonly pool: pg.Pool;
  readonly root: Db;
  private readonly als = new AsyncLocalStorage<Db>();

  constructor(opts: DatabaseOptions) {
    this.pool = new pg.Pool({
      connectionString: opts.url,
      max: opts.max ?? 10,
      ssl: opts.ssl ? { rejectUnauthorized: false } : undefined,
      Client: SerialClient,
    });
    this.root = drizzle(this.pool, { schema, casing: undefined });
  }

  /** The current transaction if inside run(), otherwise the pool-backed client. */
  get db(): Db {
    return this.als.getStore() ?? this.root;
  }

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.als.getStore()) return fn();
    return this.root.transaction((tx) => this.als.run(tx as unknown as Db, fn));
  }

  private closed = false;

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    await this.pool.end();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.close();
  }
}
