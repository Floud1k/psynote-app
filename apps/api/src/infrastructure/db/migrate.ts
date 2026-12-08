import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import type { Database } from './database.js';

const LOCK_KEY = 74_210_031; // arbitrary app-wide advisory lock id

export function migrationsFolder(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  // src/infrastructure/db -> ../../../drizzle ; dist/infrastructure/db -> ../../../drizzle
  const candidates = [path.resolve(here, '../../../drizzle'), path.resolve(process.cwd(), 'drizzle')];
  const found = candidates.find((p) => existsSync(path.join(p, 'meta', '_journal.json')));
  if (!found) throw new Error(`Migrations folder not found (looked in ${candidates.join(', ')})`);
  return found;
}

/** Applies pending migrations under a Postgres advisory lock (safe with several replicas). */
export async function runMigrations(db: Database, afterMigrate?: () => Promise<void>): Promise<void> {
  const client = await db.pool.connect();
  try {
    await client.query('select pg_advisory_lock($1)', [LOCK_KEY]);
    await migrate(db.root, { migrationsFolder: migrationsFolder() });
    if (afterMigrate) await afterMigrate();
  } finally {
    await client.query('select pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => undefined);
    client.release();
  }
}
