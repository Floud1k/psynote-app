import type { AdminUserListQuery, Page, Theme, UiLanguage } from '@psynote/contracts';

export const USER_QUERIES = Symbol('UserQueries');

export interface UserListRow {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  status: 'active' | 'blocked';
  createdAt: Date;
  lastLoginAt: Date | null;
  subscription: { kind: 'trial' | 'paid'; planKey: string | null; startsAt: Date; expiresAt: Date } | null;
}

export interface UserStatsRow {
  clients: number;
  archivedClients: number;
  sessions: number;
  sessionsLast30: number;
  diaryEntries: number;
  customTechniques: number;
  expenses: number;
  lastActivityAt: Date | null;
}

/** Read side for the admin panel (counts only, never decrypts user data). */
export interface UserQueries {
  list(q: AdminUserListQuery, now: Date): Promise<Page<UserListRow>>;
  stats(userId: string, now: Date): Promise<UserStatsRow>;
}

export const SETTINGS_REPOSITORY = Symbol('SettingsRepository');

export interface UserSettingsData {
  theme: Theme;
  language: UiLanguage | null;
  timezone: string;
  currency: string;
  homeMode: boolean;
  defaultPriceMinor: number;
  onboarded: boolean;
  /** The psychologist's details printed on client documentation. */
  docProfile: DocProfileData | null;
}

export interface DocProfileData {
  fullName: string;
  registerNumber: string;
  practiceName: string;
  practiceAddress: string;
}

export interface SettingsRepository {
  get(userId: string): Promise<UserSettingsData | null>;
  save(userId: string, data: UserSettingsData): Promise<void>;
}
