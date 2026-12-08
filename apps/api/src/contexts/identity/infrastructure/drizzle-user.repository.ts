import { Inject, Injectable } from '@nestjs/common';
import { and, count, eq, sql } from 'drizzle-orm';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { users } from '../../../infrastructure/db/schema/index.js';
import type { UserRepository } from '../domain/ports.js';
import { User } from '../domain/user.js';

type Row = typeof users.$inferSelect;

const toDomain = (r: Row): User =>
  User.restore({
    id: r.id,
    email: r.email,
    passwordHash: r.passwordHash,
    name: r.name,
    role: r.role,
    status: r.status,
    tokenVersion: r.tokenVersion,
    lastLoginAt: r.lastLoginAt,
    createdAt: r.createdAt,
  });

@Injectable()
export class DrizzleUserRepository implements UserRepository {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  private get db() {
    return this.database.db;
  }

  async findById(id: string): Promise<User | null> {
    const [r] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return r ? toDomain(r) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const [r] = await this.db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${email.trim().toLowerCase()}`)
      .limit(1);
    return r ? toDomain(r) : null;
  }

  async save(user: User): Promise<void> {
    const s = user.snapshot();
    const values = {
      id: s.id,
      email: s.email,
      passwordHash: s.passwordHash,
      name: s.name,
      role: s.role,
      status: s.status,
      tokenVersion: s.tokenVersion,
      lastLoginAt: s.lastLoginAt,
      createdAt: s.createdAt,
    };
    await this.db
      .insert(users)
      .values(values)
      .onConflictDoUpdate({ target: users.id, set: { ...values, updatedAt: new Date() } });
  }

  async delete(id: string): Promise<void> {
    await this.db.delete(users).where(eq(users.id, id));
  }

  async countAdmins(): Promise<number> {
    const [r] = await this.db
      .select({ n: count() })
      .from(users)
      .where(and(eq(users.role, 'admin'), eq(users.status, 'active')));
    return r?.n ?? 0;
  }
}
