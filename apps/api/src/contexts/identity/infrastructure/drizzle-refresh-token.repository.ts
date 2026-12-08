import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, lt } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { refreshTokens } from '../../../infrastructure/db/schema/index.js';
import type { RefreshTokenRepository } from '../domain/ports.js';
import { RefreshToken } from '../domain/refresh-token.js';

@Injectable()
export class DrizzleRefreshTokenRepository implements RefreshTokenRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  private get db() {
    return this.database.db;
  }

  async findByHash(hash: string): Promise<RefreshToken | null> {
    const [r] = await this.db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, hash)).limit(1);
    return r ? RefreshToken.restore(r) : null;
  }

  async findById(id: string): Promise<RefreshToken | null> {
    const [r] = await this.db.select().from(refreshTokens).where(eq(refreshTokens.id, id)).limit(1);
    return r ? RefreshToken.restore(r) : null;
  }

  async save(token: RefreshToken): Promise<void> {
    const s = token.snapshot();
    await this.db
      .insert(refreshTokens)
      .values(s)
      .onConflictDoUpdate({ target: refreshTokens.id, set: { revokedAt: s.revokedAt, replacedBy: s.replacedBy } });
  }

  async revokeFamily(familyId: string, now: Date): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
  }

  async revokeAllForUser(userId: string, now: Date): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
  }

  async deleteExpired(now: Date): Promise<number> {
    const r = await this.db.delete(refreshTokens).where(lt(refreshTokens.expiresAt, now)).returning({ id: refreshTokens.id });
    return r.length;
  }
}
