import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { consents } from '../../../infrastructure/db/schema/index.js';
import { newId } from '../../../shared-kernel/domain/ids.js';
import type { ConsentRepository } from '../domain/ports.js';

@Injectable()
export class DrizzleConsentRepository implements ConsentRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async record(input: { userId: string; document: string; version: string; ip: string | null; userAgent: string | null }): Promise<void> {
    await this.database.db
      .insert(consents)
      .values({ id: newId(), ...input })
      .onConflictDoNothing();
  }

  async hasAccepted(userId: string, document: string, version: string): Promise<boolean> {
    const [r] = await this.database.db
      .select({ id: consents.id })
      .from(consents)
      .where(and(eq(consents.userId, userId), eq(consents.document, document), eq(consents.version, version)))
      .limit(1);
    return !!r;
  }
}
