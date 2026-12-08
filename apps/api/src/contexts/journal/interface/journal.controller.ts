import { Controller, Delete, Get, Patch, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import {
  CrisisPlan,
  DayNoteRequest,
  DiaryEntryRequest,
  Id,
  MonthKey,
  SupervisionRecordRequest,
  SupervisionTopicPatch,
  SupervisionTopicRequest,
} from '@psynote/contracts';
import { Owner } from '../../../infrastructure/http/decorators.js';
import { IdParam, ZBody, ZQuery } from '../../../infrastructure/http/zod.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { JournalService } from '../application/journal.service.js';
import type { DiaryEntry } from '../domain/journal.js';

const diaryView = ({ ownerId: _o, writtenAt, ...e }: DiaryEntry) => ({ ...e, writtenAt: writtenAt.toISOString() });
const strip = <T extends { ownerId: unknown }>({ ownerId: _o, ...rest }: T) => rest;
const supView = <T extends { ownerId: unknown; expenseId: unknown }>({ ownerId: _o, expenseId: _e, ...rest }: T) => rest;

const OptionalMonth = z.object({ month: MonthKey.optional() });
const RequiredMonth = z.object({ month: MonthKey });
const YearQuery = z.object({ year: z.coerce.number().int().min(2000).max(2100).optional() });
const TopicQuery = z.object({ clientId: Id.optional() });

@Controller()
export class JournalController {
  constructor(private readonly journal: JournalService) {}

  @Get('diary')
  async diary(@Owner() owner: OwnerId, @ZQuery(OptionalMonth) q: z.infer<typeof OptionalMonth>) {
    return (await this.journal.listDiary(owner, q.month)).map(diaryView);
  }

  @Post('diary')
  async addDiary(@Owner() owner: OwnerId, @ZBody(DiaryEntryRequest) body: DiaryEntryRequest) {
    return diaryView(await this.journal.addDiary(owner, body));
  }

  @Patch('diary/:id')
  async updateDiary(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(DiaryEntryRequest) body: DiaryEntryRequest) {
    return diaryView(await this.journal.updateDiary(owner, id, body));
  }

  @Delete('diary/:id')
  async deleteDiary(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.journal.deleteDiary(owner, id);
    return { ok: true };
  }

  @Get('day-notes')
  async dayNotes(@Owner() owner: OwnerId, @ZQuery(RequiredMonth) q: z.infer<typeof RequiredMonth>) {
    return (await this.journal.listDayNotes(owner, q.month)).map(strip);
  }

  @Post('day-notes')
  async addDayNote(@Owner() owner: OwnerId, @ZBody(DayNoteRequest) body: DayNoteRequest) {
    return strip(await this.journal.addDayNote(owner, body));
  }

  @Patch('day-notes/:id')
  async updateDayNote(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(DayNoteRequest) body: DayNoteRequest) {
    return strip(await this.journal.updateDayNote(owner, id, body));
  }

  @Delete('day-notes/:id')
  async deleteDayNote(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.journal.deleteDayNote(owner, id);
    return { ok: true };
  }

  @Get('supervision')
  async supervision(@Owner() owner: OwnerId, @ZQuery(YearQuery) q: z.infer<typeof YearQuery>) {
    return (await this.journal.listSupervision(owner, q.year)).map(supView);
  }

  @Post('supervision')
  async addSupervision(@Owner() owner: OwnerId, @ZBody(SupervisionRecordRequest) body: SupervisionRecordRequest) {
    return supView(await this.journal.addSupervision(owner, body));
  }

  @Patch('supervision/:id')
  async updateSupervision(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(SupervisionRecordRequest) body: SupervisionRecordRequest) {
    return supView(await this.journal.updateSupervision(owner, id, body));
  }

  @Delete('supervision/:id')
  async deleteSupervision(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.journal.deleteSupervision(owner, id);
    return { ok: true };
  }

  @Get('supervision-topics')
  async topics(@Owner() owner: OwnerId, @ZQuery(TopicQuery) q: z.infer<typeof TopicQuery>) {
    return (await this.journal.listTopics(owner, q.clientId)).map(strip);
  }

  @Post('supervision-topics')
  async addTopic(@Owner() owner: OwnerId, @ZBody(SupervisionTopicRequest) body: SupervisionTopicRequest) {
    return strip(await this.journal.addTopic(owner, body));
  }

  @Patch('supervision-topics/:id')
  async updateTopic(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(SupervisionTopicPatch) body: SupervisionTopicPatch) {
    return strip(await this.journal.updateTopic(owner, id, body));
  }

  @Delete('supervision-topics/:id')
  async deleteTopic(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.journal.deleteTopic(owner, id);
    return { ok: true };
  }

  @Get('crisis-plan')
  async crisisPlan(@Owner() owner: OwnerId) {
    return { text: await this.journal.getCrisisPlan(owner) };
  }

  @Put('crisis-plan')
  async saveCrisisPlan(@Owner() owner: OwnerId, @ZBody(CrisisPlan) body: CrisisPlan) {
    await this.journal.saveCrisisPlan(owner, body.text);
    return body;
  }
}
