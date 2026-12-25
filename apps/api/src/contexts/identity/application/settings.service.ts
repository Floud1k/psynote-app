import { Inject, Injectable } from '@nestjs/common';
import type { UpdateUserSettings } from '@psynote/contracts';
import { DomainError } from '../../../shared-kernel/domain/domain-error.js';
import { SETTINGS_REPOSITORY, type SettingsRepository, type UserSettingsData } from './queries.js';

export const DEFAULT_TIMEZONE = Symbol('DefaultTimezone');

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Per-user preferences; also the source of the owner's time zone for other contexts. */
@Injectable()
export class SettingsService {
  constructor(
    @Inject(SETTINGS_REPOSITORY) private readonly repo: SettingsRepository,
    @Inject(DEFAULT_TIMEZONE) private readonly defaultTz: string,
  ) {}

  defaults(): UserSettingsData {
    return { theme: 'system', language: null, timezone: this.defaultTz, currency: 'BYN', homeMode: false, defaultPriceMinor: 8000, onboarded: false, docProfile: null };
  }

  async get(userId: string): Promise<UserSettingsData> {
    return (await this.repo.get(userId)) ?? this.defaults();
  }

  async update(userId: string, patch: UpdateUserSettings): Promise<UserSettingsData> {
    if (patch.timezone !== undefined && !isValidTimeZone(patch.timezone))
      throw DomainError.rule('Неизвестный часовой пояс');
    const next = { ...(await this.get(userId)), ...patch };
    await this.repo.save(userId, next);
    return next;
  }

  async timezoneOf(userId: string): Promise<string> {
    return (await this.get(userId)).timezone;
  }
}
