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
      ? { theme: r.theme, timezone: r.timezone, currency: r.currency, homeMode: r.homeMode, defaultPriceMinor: r.defaultPriceMinor }
      : null;
  }

  async save(userId: string, data: UserSettingsData): Promise<void> {
    await this.database.db
      .insert(userSettings)
      .values({ userId, ...data })
      .onConflictDoUpdate({ target: userSettings.userId, set: { ...data, updatedAt: new Date() } });
  }
}
