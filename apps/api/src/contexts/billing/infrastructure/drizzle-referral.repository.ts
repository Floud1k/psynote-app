import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, isNotNull, isNull } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { referralCodes, referrals, users } from '../../../infrastructure/db/schema/index.js';
import type { Referral, ReferralRepository } from '../domain/referrals.js';

@Injectable()
export class DrizzleReferralRepository implements ReferralRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  private get db() {
    return this.database.db;
  }

  async codeOf(userId: string): Promise<string | null> {
    const [r] = await this.db
      .select({ code: referralCodes.code })
      .from(referralCodes)
      .where(eq(referralCodes.userId, userId))
      .limit(1);
    return r?.code ?? null;
  }

  async saveCode(userId: string, code: string): Promise<boolean> {
    const rows = await this.db
      .insert(referralCodes)
      .values({ userId, code })
      .onConflictDoNothing()
      .returning({ code: referralCodes.code });
    return rows.length > 0;
  }

  async userByCode(code: string): Promise<string | null> {
    const [r] = await this.db
      .select({ userId: referralCodes.userId })
      .from(referralCodes)
      .where(eq(referralCodes.code, code))
      .limit(1);
    return r?.userId ?? null;
  }

  async referralOf(refereeId: string): Promise<Referral | null> {
    const [r] = await this.db.select().from(referrals).where(eq(referrals.refereeId, refereeId)).limit(1);
    return r ? { refereeId: r.refereeId, referrerId: r.referrerId, rewardedAt: r.rewardedAt } : null;
  }

  async add(refereeId: string, referrerId: string): Promise<void> {
    await this.db.insert(referrals).values({ refereeId, referrerId }).onConflictDoNothing();
  }

  async markRewarded(refereeId: string, at: Date): Promise<boolean> {
    const rows = await this.db
      .update(referrals)
      .set({ rewardedAt: at })
      .where(and(eq(referrals.refereeId, refereeId), isNull(referrals.rewardedAt)))
      .returning({ id: referrals.refereeId });
    return rows.length > 0;
  }

  async stats(referrerId: string): Promise<{ invited: number; rewarded: number }> {
    const [all] = await this.db
      .select({ n: count() })
      .from(referrals)
      .where(eq(referrals.referrerId, referrerId));
    const [paid] = await this.db
      .select({ n: count() })
      .from(referrals)
      .where(and(eq(referrals.referrerId, referrerId), isNotNull(referrals.rewardedAt)));
    return { invited: Number(all?.n ?? 0), rewarded: Number(paid?.n ?? 0) };
  }

  async userCreatedAt(userId: string): Promise<Date | null> {
    const [r] = await this.db
      .select({ at: users.createdAt })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return r?.at ?? null;
  }
}
