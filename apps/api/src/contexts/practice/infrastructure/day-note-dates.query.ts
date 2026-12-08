import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, lte } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { dayNotes } from '../../../infrastructure/db/schema/index.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import type { DayNoteDates } from '../application/schedule.service.js';

/** Read-side query over the journal's day notes (dates only, no decryption). */
@Injectable()
export class DayNoteDatesQuery implements DayNoteDates {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async datesBetween(owner: OwnerId, from: string, to: string): Promise<Set<string>> {
    const rows = await this.database.db
      .selectDistinct({ date: dayNotes.date })
      .from(dayNotes)
      .where(and(eq(dayNotes.ownerId, owner), gte(dayNotes.date, from), lte(dayNotes.date, to)));
    return new Set(rows.map((r) => r.date));
  }
}
