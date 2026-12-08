import { Controller, Get } from '@nestjs/common';
import { AuditQuery, type AuditEntry, type Page } from '@psynote/contracts';
import { Roles } from '../../../infrastructure/http/decorators.js';
import { ZQuery } from '../../../infrastructure/http/zod.js';
import { AuditService } from '../application/audit.service.js';

@Controller('admin/audit')
@Roles('admin')
export class AdminAuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  async list(@ZQuery(AuditQuery) q: AuditQuery): Promise<Page<AuditEntry>> {
    const page = await this.audit.query(q);
    return { ...page, items: page.items.map((r) => ({ ...r, at: r.at.toISOString() })) };
  }
}
