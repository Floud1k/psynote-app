import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV, type Env } from '../../../config/env.js';
import { BillingService } from '../../billing/application/billing.service.js';
import { AuthService } from '../../identity/application/auth.service.js';
import { PASSWORD_HASHER, USER_REPOSITORY, type PasswordHasher, type UserRepository } from '../../identity/domain/ports.js';

export const CATALOG_SEEDER = Symbol('CatalogSeeder');
export interface CatalogSeeder {
  seed(): Promise<void>;
}

/** Idempotent startup seeding: plans, the first administrator, the technique catalog. */
@Injectable()
export class SeedService {
  private readonly logger = new Logger('Seed');

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly billing: BillingService,
    private readonly auth: AuthService,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(CATALOG_SEEDER) private readonly catalog: CatalogSeeder,
  ) {}

  async run(): Promise<void> {
    await this.billing.seedPlans();
    await this.seedAdmin();
    if (this.env.SEED_CATALOG) await this.catalog.seed();
  }

  private async seedAdmin(): Promise<void> {
    const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = this.env;
    if (!email || !password) return;
    const existing = await this.users.findByEmail(email);
    if (!existing) {
      await this.auth.createUser({ email, password, name: 'Администратор', role: 'admin' });
      this.logger.log(`administrator ${email} created`);
      return;
    }
    if (this.env.ADMIN_FORCE_RESET) {
      existing.changePassword(await this.hasher.hash(password));
      if (existing.role !== 'admin') existing.changeRole('admin', 'system');
      existing.unblock();
      await this.users.save(existing);
      this.logger.warn(`administrator ${email} password reset (ADMIN_FORCE_RESET)`);
    }
  }
}
