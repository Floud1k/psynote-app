import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { userIdentities } from '../../../infrastructure/db/schema/index.js';
import { newId } from '../../../shared-kernel/domain/ids.js';
import type { IdentityLinkRepository, OAuthProviderId } from '../domain/ports.js';

@Injectable()
export class DrizzleIdentityLinkRepository implements IdentityLinkRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async userFor(provider: OAuthProviderId, subject: string): Promise<string | null> {
    const [r] = await this.database.db
      .select({ userId: userIdentities.userId })
      .from(userIdentities)
      .where(and(eq(userIdentities.provider, provider), eq(userIdentities.subject, subject)))
      .limit(1);
    return r?.userId ?? null;
  }

  async link(input: {
    userId: string;
    provider: OAuthProviderId;
    subject: string;
    email: string | null;
  }): Promise<void> {
    await this.database.db
      .insert(userIdentities)
      .values({ id: newId(), ...input })
      .onConflictDoNothing();
  }
}
