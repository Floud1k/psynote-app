import { Module } from '@nestjs/common';
import { FieldCodec } from '../../infrastructure/crypto/field-codec.js';
import { IdentityModule } from '../identity/identity.module.js';
import { ClientsService } from './application/clients.service.js';
import { OWNER_TIME } from './application/owner-time.js';
import { ReconcileService } from './application/reconcile.service.js';
import { DAY_NOTE_DATES, ScheduleService } from './application/schedule.service.js';
import { SessionsService } from './application/sessions.service.js';
import {
  CLIENT_NOTE_REPOSITORY,
  CLIENT_REPOSITORY,
  SCALE_REPOSITORY,
  SCHEDULE_REPOSITORY,
  SERIES_REPOSITORY,
  SERVICE_REPOSITORY,
  SESSION_REPOSITORY,
} from './domain/ports.js';
import { DayNoteDatesQuery } from './infrastructure/day-note-dates.query.js';
import {
  DrizzleClientNoteRepository,
  DrizzleClientRepository,
  DrizzleScaleRepository,
  DrizzleSeriesRepository,
  DrizzleServiceRepository,
  DrizzleSessionRepository,
  DrizzleWorkScheduleRepository,
} from './infrastructure/drizzle-practice.repositories.js';
import { OwnerTimeAdapter } from './infrastructure/owner-time.adapter.js';
import {
  ClientItemsController,
  ClientsController,
  ScheduleController,
  SessionsController,
} from './interface/practice.controllers.js';

@Module({
  imports: [IdentityModule],
  controllers: [ClientsController, ClientItemsController, SessionsController, ScheduleController],
  providers: [
    FieldCodec,
    ClientsService,
    SessionsService,
    ScheduleService,
    ReconcileService,
    { provide: CLIENT_REPOSITORY, useClass: DrizzleClientRepository },
    { provide: SESSION_REPOSITORY, useClass: DrizzleSessionRepository },
    { provide: SERIES_REPOSITORY, useClass: DrizzleSeriesRepository },
    { provide: SCHEDULE_REPOSITORY, useClass: DrizzleWorkScheduleRepository },
    { provide: CLIENT_NOTE_REPOSITORY, useClass: DrizzleClientNoteRepository },
    { provide: SCALE_REPOSITORY, useClass: DrizzleScaleRepository },
    { provide: SERVICE_REPOSITORY, useClass: DrizzleServiceRepository },
    { provide: OWNER_TIME, useClass: OwnerTimeAdapter },
    { provide: DAY_NOTE_DATES, useClass: DayNoteDatesQuery },
  ],
  exports: [
    ClientsService,
    SessionsService,
    ScheduleService,
    ReconcileService,
    OWNER_TIME,
    CLIENT_REPOSITORY,
    SESSION_REPOSITORY,
    SCHEDULE_REPOSITORY,
    SERIES_REPOSITORY,
    CLIENT_NOTE_REPOSITORY,
    SCALE_REPOSITORY,
    SERVICE_REPOSITORY,
  ],
})
export class PracticeModule {}
