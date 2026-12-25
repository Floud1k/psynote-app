import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { userSettings } from '../../../infrastructure/db/schema/index.js';
import type { SettingsRepository, UserSettingsData } from '../application/queries.js';

@Injectable()
export class DrizzleSettingsRepository implements SettingsRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async get(userId: string): Promise<UserSettingsData | null> {
    const [r] = await this.database.db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
    return r
      ? {
          theme: r.theme,
          language: (r.language as UserSettingsData['language']) ?? null,
          timezone: r.timezone,
          currency: r.currency,
          homeMode: r.homeMode,
          defaultPriceMinor: r.defaultPriceMinor,
          onboarded: r.onboardedAt !== null,
          docProfile: r.docProfile ?? null,
        }
      : null;
  }

  async save(userId: string, data: UserSettingsData): Promise<void> {
    const { onboarded, ...rest } = data;
    const [cur] = await this.database.db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
    // The first time the flag is set, remember when; clearing it is allowed (re-run the setup).
    const onboardedAt = onboarded ? (cur?.onboardedAt ?? new Date()) : null;
    const values = { ...rest, onboardedAt };
    await this.database.db
      .insert(userSettings)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: userSettings.userId, set: { ...values, updatedAt: new Date() } });
  }
}
