import { Module } from '@nestjs/common';
import { FieldCodec } from '../../infrastructure/crypto/field-codec.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { LibraryService } from './application/library.service.js';
import { LIBRARY_REPOSITORY } from './domain/ports.js';
import { DrizzleLibraryRepository } from './infrastructure/drizzle-library.repository.js';
import { LibraryController, TechniquesController } from './interface/library.controller.js';

@Module({
  imports: [CatalogModule],
  controllers: [TechniquesController, LibraryController],
  providers: [FieldCodec, LibraryService, { provide: LIBRARY_REPOSITORY, useClass: DrizzleLibraryRepository }],
  exports: [LibraryService, LIBRARY_REPOSITORY],
})
export class LibraryModule {}
