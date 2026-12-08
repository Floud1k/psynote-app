import { Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import {
  AdminConcept,
  AdminFormat,
  AdminModality,
  AdminTechniqueRequest,
  AdminTechniqueUpdate,
  type AdminTechnique,
} from '@psynote/contracts';
import { CurrentUser, Roles, type AuthUser } from '../../../infrastructure/http/decorators.js';
import { IdParam, ZBody, ZQuery } from '../../../infrastructure/http/zod.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { CatalogService } from '../application/catalog.service.js';
import type { Technique } from '../domain/catalog.js';

const KEY = /^[a-z0-9_-]{1,60}$/;
/** Path key for vocabulary items: malformed keys are a 404, not a 500. */
const keyOf = (v: string) => {
  if (!KEY.test(v)) throw DomainError.notFound();
  return v;
};

const adminView = (t: Technique & { usage?: { sessions: number; favorites: number } }): AdminTechnique => ({
  id: t.id,
  slug: t.slug,
  title: t.title,
  modality: t.modality,
  formats: t.formats,
  durationMin: t.durationMin,
  goal: t.goal,
  materials: t.materials,
  steps: t.steps,
  reflection: t.reflection,
  limits: t.limits,
  keywords: t.keywords,
  status: t.status,
  tags: t.tags,
  version: t.version,
  updatedAt: t.updatedAt.toISOString(),
  ...(t.usage ? { usage: t.usage } : {}),
});

const SearchQuery = z.object({ q: z.string().max(500).default('') });

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('meta')
  meta() {
    return this.catalog.meta();
  }

  @Get('modalities')
  modalities() {
    return this.catalog.modalities();
  }

  @Get('modalities/:key')
  modality(@Param('key') key: string) {
    return this.catalog.modality(keyOf(key));
  }
}

@Controller('admin/catalog')
@Roles('admin')
export class AdminCatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('techniques')
  async list(): Promise<AdminTechnique[]> {
    return (await this.catalog.adminTechniques()).map(adminView);
  }

  @Post('techniques')
  async create(@CurrentUser() actor: AuthUser, @ZBody(AdminTechniqueRequest) body: AdminTechniqueRequest) {
    return adminView(await this.catalog.createTechnique(body, actor.id));
  }

  @Get('techniques/:id')
  async get(@IdParam() id: string) {
    return adminView(await this.catalog.adminTechnique(id));
  }

  @Patch('techniques/:id')
  async update(@CurrentUser() actor: AuthUser, @IdParam() id: string, @ZBody(AdminTechniqueUpdate) body: AdminTechniqueUpdate) {
    return adminView(await this.catalog.updateTechnique(id, body, actor.id));
  }

  @Delete('techniques/:id')
  async archive(@CurrentUser() actor: AuthUser, @IdParam() id: string) {
    return adminView(await this.catalog.archiveTechnique(id, actor.id));
  }

  @Get('vocabulary')
  vocabulary() {
    return this.catalog.adminVocabulary();
  }

  @Post('modalities')
  createModality(@ZBody(AdminModality) body: AdminModality) {
    return this.catalog.saveModality(body, true);
  }

  @Put('modalities/:key')
  updateModality(@Param('key') key: string, @ZBody(AdminModality) body: AdminModality) {
    return this.catalog.saveModality({ ...body, key: keyOf(key) }, false);
  }

  @Delete('modalities/:key')
  async deleteModality(@Param('key') key: string) {
    await this.catalog.deleteModality(keyOf(key));
    return { ok: true };
  }

  @Post('concepts')
  createConcept(@ZBody(AdminConcept) body: AdminConcept) {
    return this.catalog.saveConcept(body, true);
  }

  @Put('concepts/:id')
  updateConcept(@Param('id') id: string, @ZBody(AdminConcept) body: AdminConcept) {
    return this.catalog.saveConcept({ ...body, id: keyOf(id) }, false);
  }

  @Delete('concepts/:id')
  async deleteConcept(@Param('id') id: string) {
    await this.catalog.deleteConcept(keyOf(id));
    return { ok: true };
  }

  @Post('formats')
  createFormat(@ZBody(AdminFormat) body: AdminFormat) {
    return this.catalog.saveFormat(body, true);
  }

  @Put('formats/:key')
  updateFormat(@Param('key') key: string, @ZBody(AdminFormat) body: AdminFormat) {
    return this.catalog.saveFormat({ ...body, key: keyOf(key) }, false);
  }

  @Delete('formats/:key')
  async deleteFormat(@Param('key') key: string) {
    await this.catalog.deleteFormat(keyOf(key));
    return { ok: true };
  }

  @HttpCode(200)
  @Get('search-lab')
  searchLab(@ZQuery(SearchQuery) q: z.infer<typeof SearchQuery>) {
    return this.catalog.searchLab(q.q);
  }
}
