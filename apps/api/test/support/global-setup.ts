import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import pg from 'pg';
import type { TestProject } from 'vitest/node';
import { Database } from '../../src/infrastructure/db/database.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { DrizzleCatalogSeeder } from '../../src/contexts/catalog/infrastructure/drizzle-catalog.repository.js';

declare module 'vitest' {
  export interface ProvidedContext {
    pgAdminUrl: string;
    pgTemplate: string;
  }
}

let container: StartedPostgreSqlContainer | undefined;

export default async function setup(project: TestProject) {
  const external = process.env.TEST_DATABASE_URL;
  let adminUrl: string;
  if (external) {
    adminUrl = external;
  } else {
    container = await new PostgreSqlContainer('postgres:16-alpine')
      .withDatabase('postgres')
      .withUsername('test')
      .withPassword('test')
      .start();
    adminUrl = container.getConnectionUri();
  }
  const template = 'psynote_template';
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`drop database if exists ${template} with (force)`);
  await admin.query(`create database ${template}`);
  await admin.end();

  const db = new Database({ url: withDb(adminUrl, template), max: 2 });
  await runMigrations(db, () => new DrizzleCatalogSeeder(db).seed());
  await db.close();

  project.provide('pgAdminUrl', adminUrl);
  project.provide('pgTemplate', template);

  return async () => {
    await container?.stop();
  };
}

export function withDb(url: string, db: string): string {
  const u = new URL(url);
  u.pathname = '/' + db;
  return u.toString();
}
