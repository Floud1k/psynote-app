import { Controller, Get, HttpException, Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { SkipThrottle } from '@nestjs/throttler';
import { ENV, type Env } from '../../../config/env.js';
import { DATABASE, type Database } from '../../../infrastructure/db/database.js';
import { Public } from '../../../infrastructure/http/decorators.js';

@Controller('health')
@Public()
@SkipThrottle()
export class HealthController {
  constructor(
    @Inject(DATABASE) private readonly database: Database,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get()
  async check() {
    const started = Date.now();
    try {
      await this.database.root.execute(sql`select 1`);
    } catch {
      throw new HttpException({ status: 'error', db: 'down' }, 503);
    }
    return {
      status: 'ok',
      db: 'up',
      dbLatencyMs: Date.now() - started,
      version: this.env.APP_VERSION,
      commit: this.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      uptimeSec: Math.round(process.uptime()),
    };
  }
}
