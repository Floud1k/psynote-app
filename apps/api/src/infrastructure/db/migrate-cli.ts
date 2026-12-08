/* Applies migrations and seeds without starting the HTTP server: `pnpm --filter @psynote/api db:migrate`. */
import 'reflect-metadata';
import { loadEnv } from '../../config/env.js';
import { Database } from './database.js';
import { runMigrations } from './migrate.js';
import { DrizzleCatalogSeeder } from '../../contexts/catalog/infrastructure/drizzle-catalog.repository.js';

const env = loadEnv();
const db = new Database({ url: env.DATABASE_URL, ssl: env.DATABASE_SSL, max: 2 });
try {
  await runMigrations(db, env.SEED_CATALOG ? () => new DrizzleCatalogSeeder(db).seed() : undefined);
  console.log('migrations applied');
} finally {
  await db.close();
}
