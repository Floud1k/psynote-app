import { Controller, Delete, Get, HttpCode, Patch, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import {
  ArchiveClientRequest,
  AvailabilityQuery,
  BookSessionRequest,
  ClientListQuery,
  ClientNoteRequest,
  CreateClientRequest,
  GoalMarksRequest,
  GoalRequest,
  LoadRequest,
  MonthKey,
  PackageRequest,
  PackageUseRequest,
  PaymentRequest,
  RecordScaleRequest,
  RescheduleSessionRequest,
  ServicePatch,
  ServiceRequest,
  SessionNote,
  SessionsQuery,
  TechniquesRequest,
  UpdateClientRequest,
  VacationRequest,
  WorkSettings,
  type ClientDetail,
  type ClientNote,
  type ScaleResult as ScaleView,
  type SessionDetail,
} from '@psynote/contracts';
import { AllowExpired, Owner } from '../../../infrastructure/http/decorators.js';
import { IdParam, ZBody, ZQuery } from '../../../infrastructure/http/zod.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { ClientsService } from '../application/clients.service.js';
import { ScheduleService } from '../application/schedule.service.js';
import { SessionsService } from '../application/sessions.service.js';
import type { ClientNoteData } from '../domain/ports.js';
import type { ScaleResult } from '../domain/scales.js';

const noteView = (n: ClientNoteData): ClientNote => ({ id: n.id, clientId: n.clientId, date: n.date, text: n.text });
const scaleView = (s: ScaleResult): ScaleView => ({
  id: s.props.id,
  clientId: s.props.clientId,
  type: s.props.type,
  date: s.props.date,
  score: s.props.score,
  level: s.level,
  item9: s.props.item9,
});

@Controller('clients')
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Get()
  list(@Owner() owner: OwnerId, @ZQuery(ClientListQuery) q: ClientListQuery) {
    return this.clients.list(owner, q);
  }

  @Post()
  async create(@Owner() owner: OwnerId, @ZBody(CreateClientRequest) body: CreateClientRequest): Promise<ClientDetail> {
    const c = await this.clients.create(owner, body);
    return this.clients.detail(owner, c.id);
  }

  @Get(':id')
  get(@Owner() owner: OwnerId, @IdParam() id: string): Promise<ClientDetail> {
    return this.clients.detail(owner, id);
  }

  @Patch(':id')
  async update(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(UpdateClientRequest) body: UpdateClientRequest) {
    await this.clients.update(owner, id, body);
    return this.clients.detail(owner, id);
  }

  @Delete(':id')
  async remove(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.clients.delete(owner, id);
    return { ok: true };
  }

  @HttpCode(200)
  @Post(':id/archive')
  async archive(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(ArchiveClientRequest) body: ArchiveClientRequest) {
    await this.clients.archive(owner, id, body);
    return this.clients.detail(owner, id);
  }

  @HttpCode(200)
  @Post(':id/unarchive')
  async unarchive(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.clients.unarchive(owner, id);
    return this.clients.detail(owner, id);
  }

  @Post(':id/goals')
  addGoal(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(GoalRequest) body: GoalRequest) {
    return this.clients.addGoal(owner, id, body.text);
  }

  @Patch(':id/goals/:goalId')
  async updateGoal(
    @Owner() owner: OwnerId,
    @IdParam() id: string,
    @IdParam('goalId') goalId: string,
    @ZBody(GoalRequest) body: GoalRequest,
  ) {
    await this.clients.updateGoal(owner, id, goalId, body.text);
    return { ok: true };
  }

  @Delete(':id/goals/:goalId')
  async removeGoal(@Owner() owner: OwnerId, @IdParam() id: string, @IdParam('goalId') goalId: string) {
    await this.clients.removeGoal(owner, id, goalId);
    return { ok: true };
  }

  @Post(':id/packages')
  addPackage(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(PackageRequest) body: PackageRequest) {
    return this.clients.addPackage(owner, id, body);
  }

  @Delete(':id/packages/:packageId')
  async removePackage(@Owner() owner: OwnerId, @IdParam() id: string, @IdParam('packageId') packageId: string) {
    await this.clients.removePackage(owner, id, packageId);
    return { ok: true };
  }

  @Get(':id/notes')
  async notes(@Owner() owner: OwnerId, @IdParam() id: string): Promise<ClientNote[]> {
    return (await this.clients.listNotes(owner, id)).map(noteView);
  }

  @Post(':id/notes')
  async addNote(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(ClientNoteRequest) body: ClientNoteRequest) {
    return noteView(await this.clients.addNote(owner, id, body));
  }

  @Get(':id/scales')
  async scales(@Owner() owner: OwnerId, @IdParam() id: string): Promise<ScaleView[]> {
    return (await this.clients.listScales(owner, id)).map(scaleView);
  }

  @Post(':id/scales')
  async addScale(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(RecordScaleRequest) body: RecordScaleRequest) {
    return scaleView(await this.clients.recordScale(owner, id, body));
  }

  @Get(':id/history')
  history(@Owner() owner: OwnerId, @IdParam() id: string) {
    return this.clients.history(owner, id);
  }

  @Get(':id/progress')
  progress(@Owner() owner: OwnerId, @IdParam() id: string) {
    return this.clients.progress(owner, id);
  }

  @Get(':id/techniques')
  techniques(@Owner() owner: OwnerId, @IdParam() id: string) {
    return this.clients.techniques(owner, id);
  }

  @Get(':id/documentation')
  documentation(@Owner() owner: OwnerId, @IdParam() id: string) {
    return this.clients.documentation(owner, id);
  }
}

@Controller()
export class ClientItemsController {
  constructor(private readonly clients: ClientsService) {}

  @Patch('client-notes/:id')
  async updateNote(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(ClientNoteRequest) body: ClientNoteRequest) {
    return noteView(await this.clients.updateNote(owner, id, body));
  }

  @Delete('client-notes/:id')
  async deleteNote(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.clients.deleteNote(owner, id);
    return { ok: true };
  }

  @Delete('scales/:id')
  async deleteScale(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.clients.deleteScale(owner, id);
    return { ok: true };
  }
}

@Controller('sessions')
export class SessionsController {
  constructor(
    private readonly sessions: SessionsService,
    private readonly schedule: ScheduleService,
  ) {}

  @Get()
  list(@Owner() owner: OwnerId, @ZQuery(SessionsQuery) q: SessionsQuery) {
    return this.schedule.listSessions(owner, q);
  }

  @Post()
  async book(@Owner() owner: OwnerId, @ZBody(BookSessionRequest) body: BookSessionRequest): Promise<SessionDetail> {
    const s = await this.sessions.book(owner, body);
    return this.schedule.sessionDetail(owner, s.id);
  }

  @Get(':id')
  get(@Owner() owner: OwnerId, @IdParam() id: string): Promise<SessionDetail> {
    return this.schedule.sessionDetail(owner, id);
  }

  @Patch(':id')
  async reschedule(
    @Owner() owner: OwnerId,
    @IdParam() id: string,
    @ZBody(RescheduleSessionRequest) body: RescheduleSessionRequest,
  ): Promise<SessionDetail> {
    await this.sessions.reschedule(owner, id, body);
    return this.schedule.sessionDetail(owner, id);
  }

  @Delete(':id')
  async remove(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.sessions.delete(owner, id);
    return { ok: true };
  }

  @HttpCode(200)
  @Post(':id/cancel')
  async cancel(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.sessions.cancel(owner, id);
    return this.schedule.sessionDetail(owner, id);
  }

  @HttpCode(200)
  @Post(':id/no-show')
  async noShow(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.sessions.noShow(owner, id);
    return this.schedule.sessionDetail(owner, id);
  }

  @HttpCode(200)
  @Post(':id/restore')
  async restore(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.sessions.restore(owner, id);
    return this.schedule.sessionDetail(owner, id);
  }

  @Put(':id/payment')
  async payment(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(PaymentRequest) body: PaymentRequest) {
    await this.sessions.setPayment(owner, id, body);
    return this.schedule.sessionDetail(owner, id);
  }

  @Put(':id/package')
  async packageUse(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(PackageUseRequest) body: z.infer<typeof PackageUseRequest>) {
    await this.sessions.setNoPackage(owner, id, body.noPackage);
    return this.schedule.sessionDetail(owner, id);
  }

  @Put(':id/note')
  async note(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(SessionNote) body: SessionNote) {
    await this.sessions.setNote(owner, id, body);
    return this.schedule.sessionDetail(owner, id);
  }

  @Put(':id/techniques')
  async techniques(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(TechniquesRequest) body: z.infer<typeof TechniquesRequest>) {
    await this.sessions.setTechniques(owner, id, body.techniques);
    return this.schedule.sessionDetail(owner, id);
  }

  @Put(':id/goal-marks')
  async goalMarks(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(GoalMarksRequest) body: z.infer<typeof GoalMarksRequest>) {
    await this.sessions.setGoalMarks(owner, id, body.marks);
    return this.schedule.sessionDetail(owner, id);
  }

  @Put(':id/load')
  async load(@Owner() owner: OwnerId, @IdParam() id: string, @ZBody(LoadRequest) body: z.infer<typeof LoadRequest>) {
    await this.sessions.setLoad(owner, id, body.load);
    return this.schedule.sessionDetail(owner, id);
  }
}

const MonthQuery = z.object({ month: MonthKey });

@Controller()
export class ScheduleController {
  constructor(
    private readonly schedule: ScheduleService,
    private readonly sessions: SessionsService,
  ) {}

  @Get('today')
  today(@Owner() owner: OwnerId) {
    return this.schedule.today(owner);
  }

  @Get('calendar')
  calendar(@Owner() owner: OwnerId, @ZQuery(MonthQuery) q: z.infer<typeof MonthQuery>) {
    return this.schedule.calendar(owner, q.month);
  }

  @Get('schedule/availability')
  availability(@Owner() owner: OwnerId, @ZQuery(AvailabilityQuery) q: AvailabilityQuery) {
    return this.schedule.availability(owner, q);
  }

  @HttpCode(200)
  @Post('series/:id/stop')
  async stopSeries(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.sessions.stopSeries(owner, id);
    return { ok: true };
  }

  @Get('settings/work')
  work(@Owner() owner: OwnerId) {
    return this.schedule.getWorkSettings(owner);
  }

  // Part of onboarding, which comes before the first payment when online payments are on.
  @AllowExpired()
  @Put('settings/work')
  updateWork(@Owner() owner: OwnerId, @ZBody(WorkSettings) body: WorkSettings) {
    return this.schedule.updateWorkSettings(owner, body);
  }

  @Get('vacations')
  vacations(@Owner() owner: OwnerId) {
    return this.schedule.listVacations(owner);
  }

  @Post('vacations')
  addVacation(@Owner() owner: OwnerId, @ZBody(VacationRequest) body: VacationRequest) {
    return this.schedule.addVacation(owner, body.from, body.to);
  }

  @Delete('vacations/:id')
  async removeVacation(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.schedule.removeVacation(owner, id);
    return { ok: true };
  }

  @Get('services')
  async services(@Owner() owner: OwnerId) {
    return (await this.schedule.listServices(owner)).map(({ ownerId: _o, ...s }) => s);
  }

  @Post('services')
  async createService(@Owner() owner: OwnerId, @ZBody(ServiceRequest) body: ServiceRequest) {
    const { ownerId: _o, ...s } = await this.schedule.createService(owner, body);
    return s;
  }

  @Patch('services/:id')
  async updateService(
    @Owner() owner: OwnerId,
    @IdParam() id: string,
    @ZBody(ServicePatch) body: ServicePatch,
  ) {
    const { ownerId: _o, ...s } = await this.schedule.updateService(owner, id, body);
    return s;
  }

  @Delete('services/:id')
  async deleteService(@Owner() owner: OwnerId, @IdParam() id: string) {
    await this.schedule.deleteService(owner, id);
    return { ok: true };
  }
}
