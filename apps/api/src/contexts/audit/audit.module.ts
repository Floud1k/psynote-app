import { Global, Module } from '@nestjs/common';
import { AUDIT } from '../../shared-kernel/application/audit.js';
import { AUDIT_STORE, AuditService } from './application/audit.service.js';
import { DrizzleAuditStore } from './infrastructure/drizzle-audit.store.js';
import { AdminAuditController } from './interface/admin-audit.controller.js';

@Global()
@Module({
  controllers: [AdminAuditController],
  providers: [AuditService, { provide: AUDIT_STORE, useClass: DrizzleAuditStore }, { provide: AUDIT, useExisting: AuditService }],
  exports: [AUDIT, AuditService],
})
export class AuditModule {}
