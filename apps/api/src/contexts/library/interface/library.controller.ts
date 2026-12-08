import { Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { TechniqueFields, TechniqueListQuery, TechniqueNoteRequest } from '@psynote/contracts';
import { z } from 'zod';
import { Owner } from '../../../infrastructure/http/decorators.js';
import { IdParam, ZBody, ZQuery } from '../../../infrastructure/http/zod.js';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { LibraryService } from '../application/library.service.js';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slugOf = (v: string) => {
  if (!SLUG.test(v) || v.length > 120) throw DomainError.notFound('Техника');
  return v;
};

@Controller('catalog/techniques')
export class TechniquesController {
  constructor(private readonly library: LibraryService) {}

  @Get()
  list(@Owner() owner: OwnerId, @ZQuery(TechniqueListQuery) q: TechniqueListQuery) {
    return this.library.list(owner, q);
  }

  @Get(':slug')
  get(@Owner() owner: OwnerId, @Param('slug') slug: string) {
    return this.library.get(owner, slugOf(slug));
  }

  @Get(':slug/similar')
  similar(@Owner() owner: OwnerId, @Param('slug') slug: string) {
    return this.library.similar(owner, slugOf(slug));
  }
}

@Controller('library')
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get()
  overview(@Owner() owner: OwnerId) {
    return this.library.overview(owner);
  }

  @Put('favorites/:slug')
  async favorite(@Owner() owner: OwnerId, @Param('slug') slug: string) {
    await this.library.setFavorite(owner, slugOf(slug), true);
    return { ok: true };
  }

  @Delete('favorites/:slug')
  async unfavorite(@Owner() owner: OwnerId, @Param('slug') slug: string) {
    await this.library.setFavorite(owner, slugOf(slug), false);
    return { ok: true };
  }

  @HttpCode(200)
  @Post('recents/:slug')
  async recent(@Owner() owner: OwnerId, @Param('slug') slug: string) {
    await this.library.touchRecent(owner, slugOf(slug));
    return { ok: true };
  }

  @Get('notes')
  allNotes(@Owner() owner: OwnerId) {
    return this.library.notes(owner);
  }

  @Get('techniques/:slug/notes')
  notes(@Owner() owner: OwnerId, @Param('slug') slug: string) {
    return this.library.notes(owner, slugOf(slug));
  }

  @Post('techniques/:slug/notes')
  addNote(@Owner() owner: OwnerId, @Param('slug') slug: string, @ZBody(TechniqueNoteRequest) body: z.infer<typeof TechniqueNoteRequest>) {
    return this.library.addNote(owner, slugOf(slug), body.text);
  }

  @Delete('notes/:id')
  async deleteNote(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.library.deleteNote(owner, id);
    return { ok: true };
  }

  @Post('custom')
  createCustom(@Owner() owner: OwnerId, @ZBody(TechniqueFields) body: TechniqueFields) {
    return this.library.createCustom(owner, body);
  }

  @Patch('custom/:slug')
  updateCustom(@Owner() owner: OwnerId, @Param('slug') slug: string, @ZBody(TechniqueFields) body: TechniqueFields) {
    return this.library.updateCustom(owner, slugOf(slug), body);
  }

  @Delete('custom/:slug')
  async deleteCustom(@Owner() owner: OwnerId, @Param('slug') slug: string) {
    await this.library.deleteCustom(owner, slugOf(slug));
    return { ok: true };
  }

  @Put('overrides/:slug')
  setOverride(@Owner() owner: OwnerId, @Param('slug') slug: string, @ZBody(TechniqueFields) body: TechniqueFields) {
    return this.library.setOverride(owner, slugOf(slug), body);
  }

  @Delete('overrides/:slug')
  resetOverride(@Owner() owner: OwnerId, @Param('slug') slug: string) {
    return this.library.resetOverride(owner, slugOf(slug));
  }
}
