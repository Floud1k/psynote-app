import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, lte, type SQL } from 'drizzle-orm';
import { FieldCodec } from '../../../infrastructure/crypto/field-codec.js';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import {
  crisisPlans,
  dayNotes,
  diaryEntries,
  supervisionRecords,
  supervisionTopics,
} from '../../../infrastructure/db/schema/index.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import type { DayNote, DiaryEntry, SupervisionRecord, SupervisionTopic } from '../domain/journal.js';
import type { JournalRepository } from '../domain/ports.js';

@Injectable()
export class DrizzleJournalRepository implements JournalRepository {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    private readonly codec: FieldCodec,
  ) {}

  private get db() {
    return this.database.db;
  }

  /* diary */
  private diary(r: typeof diaryEntries.$inferSelect): DiaryEntry {
    return {
      id: r.id,
      ownerId: r.ownerId as OwnerId,
      date: r.date,
      writtenAt: r.writtenAt,
      text: this.codec.dec('diary_entries', 'text', r.id, r.textEnc),
      tag: r.tag,
      mood: r.mood,
    };
  }

  async listDiary(owner: OwnerId, from?: string, to?: string) {
    const w: SQL[] = [eq(diaryEntries.ownerId, owner)];
    if (from) w.push(gte(diaryEntries.date, from));
    if (to) w.push(lte(diaryEntries.date, to));
    return (await this.db.select().from(diaryEntries).where(and(...w))).map((r) => this.diary(r));
  }

  async findDiary(owner: OwnerId, id: string) {
    const [r] = await this.db.select().from(diaryEntries).where(and(eq(diaryEntries.ownerId, owner), eq(diaryEntries.id, id))).limit(1);
    return r ? this.diary(r) : null;
  }

  async saveDiary(e: DiaryEntry) {
    const row = {
      id: e.id,
      ownerId: e.ownerId,
      date: e.date,
      writtenAt: e.writtenAt,
      textEnc: this.codec.encRequired('diary_entries', 'text', e.id, e.text),
      tag: e.tag,
      mood: e.mood,
    };
    await this.db.insert(diaryEntries).values(row).onConflictDoUpdate({ target: diaryEntries.id, set: { ...row, updatedAt: new Date() } });
  }

  async deleteDiary(owner: OwnerId, id: string) {
    await this.db.delete(diaryEntries).where(and(eq(diaryEntries.ownerId, owner), eq(diaryEntries.id, id)));
  }

  /* day notes */
  private dayNote(r: typeof dayNotes.$inferSelect): DayNote {
    return { id: r.id, ownerId: r.ownerId as OwnerId, date: r.date, text: this.codec.dec('day_notes', 'text', r.id, r.textEnc) };
  }

  async listDayNotes(owner: OwnerId, from: string, to: string) {
    const rows = await this.db
      .select()
      .from(dayNotes)
      .where(and(eq(dayNotes.ownerId, owner), gte(dayNotes.date, from), lte(dayNotes.date, to)));
    return rows.map((r) => this.dayNote(r));
  }

  async findDayNote(owner: OwnerId, id: string) {
    const [r] = await this.db.select().from(dayNotes).where(and(eq(dayNotes.ownerId, owner), eq(dayNotes.id, id))).limit(1);
    return r ? this.dayNote(r) : null;
  }

  async saveDayNote(n: DayNote) {
    const row = { id: n.id, ownerId: n.ownerId, date: n.date, textEnc: this.codec.encRequired('day_notes', 'text', n.id, n.text) };
    await this.db.insert(dayNotes).values(row).onConflictDoUpdate({ target: dayNotes.id, set: { ...row, updatedAt: new Date() } });
  }

  async deleteDayNote(owner: OwnerId, id: string) {
    await this.db.delete(dayNotes).where(and(eq(dayNotes.ownerId, owner), eq(dayNotes.id, id)));
  }

  /* supervision */
  private sup(r: typeof supervisionRecords.$inferSelect): SupervisionRecord {
    return {
      id: r.id,
      ownerId: r.ownerId as OwnerId,
      type: r.type,
      date: r.date,
      hours: r.hours,
      costMinor: r.costMinor,
      text: this.codec.dec('supervision_records', 'text', r.id, r.textEnc),
      expenseId: r.expenseId,
    };
  }

  async listSupervision(owner: OwnerId) {
    return (await this.db.select().from(supervisionRecords).where(eq(supervisionRecords.ownerId, owner))).map((r) => this.sup(r));
  }

  async findSupervision(owner: OwnerId, id: string) {
    const [r] = await this.db
      .select()
      .from(supervisionRecords)
      .where(and(eq(supervisionRecords.ownerId, owner), eq(supervisionRecords.id, id)))
      .limit(1);
    return r ? this.sup(r) : null;
  }

  async saveSupervision(s: SupervisionRecord) {
    const row = {
      id: s.id,
      ownerId: s.ownerId,
      type: s.type,
      date: s.date,
      hours: s.hours,
      costMinor: s.costMinor,
      textEnc: this.codec.enc('supervision_records', 'text', s.id, s.text),
      expenseId: s.expenseId,
    };
    await this.db
      .insert(supervisionRecords)
      .values(row)
      .onConflictDoUpdate({ target: supervisionRecords.id, set: { ...row, updatedAt: new Date() } });
  }

  async deleteSupervision(owner: OwnerId, id: string) {
    await this.db.delete(supervisionRecords).where(and(eq(supervisionRecords.ownerId, owner), eq(supervisionRecords.id, id)));
  }

  /* topics */
  private topic(r: typeof supervisionTopics.$inferSelect): SupervisionTopic {
    return {
      id: r.id,
      ownerId: r.ownerId as OwnerId,
      clientId: r.clientId,
      date: r.date,
      text: this.codec.dec('supervision_topics', 'text', r.id, r.textEnc),
      resolved: r.resolved,
    };
  }

  async listTopics(owner: OwnerId) {
    return (await this.db.select().from(supervisionTopics).where(eq(supervisionTopics.ownerId, owner))).map((r) => this.topic(r));
  }

  async findTopic(owner: OwnerId, id: string) {
    const [r] = await this.db
      .select()
      .from(supervisionTopics)
      .where(and(eq(supervisionTopics.ownerId, owner), eq(supervisionTopics.id, id)))
      .limit(1);
    return r ? this.topic(r) : null;
  }

  async saveTopic(t: SupervisionTopic) {
    const row = {
      id: t.id,
      ownerId: t.ownerId,
      clientId: t.clientId,
      date: t.date,
      textEnc: this.codec.encRequired('supervision_topics', 'text', t.id, t.text),
      resolved: t.resolved,
    };
    await this.db.insert(supervisionTopics).values(row).onConflictDoUpdate({ target: supervisionTopics.id, set: { ...row, updatedAt: new Date() } });
  }

  async deleteTopic(owner: OwnerId, id: string) {
    await this.db.delete(supervisionTopics).where(and(eq(supervisionTopics.ownerId, owner), eq(supervisionTopics.id, id)));
  }

  /* crisis plan (one per owner; AAD bound to the owner id) */
  async getCrisisPlan(owner: OwnerId) {
    const [r] = await this.db.select().from(crisisPlans).where(eq(crisisPlans.ownerId, owner)).limit(1);
    return r ? this.codec.dec('crisis_plans', 'text', owner, r.textEnc) : '';
  }

  async saveCrisisPlan(owner: OwnerId, text: string) {
    const textEnc = this.codec.encRequired('crisis_plans', 'text', owner, text);
    await this.db
      .insert(crisisPlans)
      .values({ ownerId: owner, textEnc })
      .onConflictDoUpdate({ target: crisisPlans.ownerId, set: { textEnc, updatedAt: new Date() } });
  }
}
