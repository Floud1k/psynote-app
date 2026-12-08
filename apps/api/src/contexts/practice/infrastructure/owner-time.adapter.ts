import { Inject, Injectable } from '@nestjs/common';
import { CLOCK, type Clock, type LocalNow } from '../../../shared-kernel/application/clock.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { SettingsService } from '../../identity/application/settings.service.js';
import type { OwnerTime } from '../application/owner-time.js';

/** Resolves the owner's time zone through the identity context's settings facade. */
@Injectable()
export class OwnerTimeAdapter implements OwnerTime {
  constructor(
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly settings: SettingsService,
  ) {}

  async now(owner: OwnerId): Promise<LocalNow> {
    return this.clock.nowIn(await this.settings.timezoneOf(owner));
  }
}
