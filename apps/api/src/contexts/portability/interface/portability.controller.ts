import { Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { LegacyImportRequest, type ImportPreview, type ImportResult } from '@psynote/contracts';
import { AllowExpired, Owner } from '../../../infrastructure/http/decorators.js';
import { ZBody } from '../../../infrastructure/http/zod.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { PortabilityService } from '../application/portability.service.js';

@Controller('portability')
export class PortabilityController {
  constructor(private readonly portability: PortabilityService) {}

  @HttpCode(200)
  @Post('import/preview')
  preview(@Owner() owner: OwnerId, @ZBody(LegacyImportRequest) body: LegacyImportRequest): Promise<ImportPreview> {
    return this.portability.preview(owner, body);
  }

  @HttpCode(200)
  @Post('import')
  import(@Owner() owner: OwnerId, @ZBody(LegacyImportRequest) body: LegacyImportRequest): Promise<ImportResult> {
    return this.portability.importLegacy(owner, body);
  }

  /** Export stays available with an expired subscription: data always belongs to its owner. */
  @AllowExpired()
  @Get('export')
  async export(@Owner() owner: OwnerId, @Res({ passthrough: true }) res: Response) {
    const data = await this.portability.exportAll(owner);
    res.setHeader('Content-Disposition', `attachment; filename="psynote-export-${new Date().toISOString().slice(0, 10)}.json"`);
    return data;
  }
}
