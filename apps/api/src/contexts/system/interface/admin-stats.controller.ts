import { Controller, Get } from '@nestjs/common';
import type { AdminOverview } from '@psynote/contracts';
import { Roles } from '../../../infrastructure/http/decorators.js';
import { AdminStatsQuery } from '../infrastructure/admin-stats.query.js';

@Controller('admin/stats')
@Roles('admin')
export class AdminStatsController {
  constructor(private readonly stats: AdminStatsQuery) {}

  @Get('overview')
  overview(): Promise<AdminOverview> {
    return this.stats.overview();
  }
}
