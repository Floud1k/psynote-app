import { Inject, Injectable } from '@nestjs/common';
import { count, eq } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import {
  clients,
  crisisPlans,
  customTechniques,
  dayNotes,
  diaryEntries,
  expenses,
  financeSettings,
  householdExpenses,
  householdSettings,
  libraryFavorites,
  libraryRecents,
  services,
  sessions,
  supervisionRecords,
  supervisionTopics,
  techniqueNotes,
  techniqueOverrides,
  vacations,
  workSettings,
} from '../../../infrastructure/db/schema/index.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import type { OwnerDataStore } from '../application/portability.service.js';

@Injectable()
export class DrizzleOwnerDataStore implements OwnerDataStore {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async counts(owner: OwnerId) {
    const db = this.database.db;
    const [c] = await db.select({ n: count() }).from(clients).where(eq(clients.ownerId, owner));
    const [s] = await db.select({ n: count() }).from(sessions).where(eq(sessions.ownerId, owner));
    return { clients: c?.n ?? 0, sessions: s?.n ?? 0 };
  }

  /** Deletes every row the owner has; the account, settings and subscription remain. */
  async eraseAll(owner: OwnerId) {
    const db = this.database.db;
    // Clients cascade to goals, packages, notes, scales, series, sessions and their children.
    await db.delete(supervisionTopics).where(eq(supervisionTopics.ownerId, owner));
    await db.delete(clients).where(eq(clients.ownerId, owner));
    for (const t of [
      services,
      vacations,
      workSettings,
      expenses,
      financeSettings,
      householdExpenses,
      householdSettings,
      diaryEntries,
      dayNotes,
      supervisionRecords,
      crisisPlans,
      libraryFavorites,
      libraryRecents,
      techniqueNotes,
      customTechniques,
      techniqueOverrides,
    ] as const)
      await db.delete(t).where(eq(t.ownerId, owner));
  }
}
