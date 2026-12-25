import { z } from 'zod';
import { Id, Text } from './common.js';
import { Role, SubscriptionKind, SubscriptionState, Theme, UserStatus } from './enums.js';

export const Email = z.string().trim().toLowerCase().max(254).pipe(z.email('Неверный email'));

export const Password = z
  .string()
  .min(8, 'Минимум 8 символов')
  .max(128)
  .refine((s) => /\p{L}/u.test(s) && /\d/.test(s), 'Пароль должен содержать буквы и цифры');

/** Current version of the privacy policy & terms; bump it when the documents change. */
export const LEGAL_VERSION = '2026-12-08';

/** Days a consumer may withdraw from the contract (EU Consumer Rights Directive). */
export const WITHDRAWAL_DAYS = 14;

export const RegisterRequest = z.object({
  email: Email,
  password: Password,
  name: z.string().trim().min(1, 'Укажите имя').max(120),
  /** Consent to the privacy policy and terms (required, recorded with version, time and IP). */
  acceptLegal: z.literal(true, 'Нужно принять политику конфиденциальности и условия'),
});

export const AcceptLegalRequest = z.object({ version: z.literal(LEGAL_VERSION) });
export type AcceptLegalRequest = z.infer<typeof AcceptLegalRequest>;
export type RegisterRequest = z.infer<typeof RegisterRequest>;

export const LoginRequest = z.object({
  email: Email,
  password: z.string().min(1, 'Введите пароль').max(128),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

export const OAuthProvider = z.enum(['google', 'apple']);
export type OAuthProvider = z.infer<typeof OAuthProvider>;

/** Sign-in (or sign-up) with an ID token from Google or Apple. */
export const OAuthLoginRequest = z.object({
  provider: OAuthProvider,
  idToken: z.string().min(20).max(8192),
  /** Apple sends the name only to the page, on the very first sign-in; Google puts it in the token. */
  name: z.string().trim().max(120).optional(),
});
export type OAuthLoginRequest = z.infer<typeof OAuthLoginRequest>;

/** Client ids of the sign-in providers that are set up; null = that button is not shown. */
export const AuthProvidersView = z.object({ google: z.string().nullable(), apple: z.string().nullable() });
export type AuthProvidersView = z.infer<typeof AuthProvidersView>;

export const ChangePasswordRequest = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: Password,
});
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequest>;

export const SubscriptionView = z.object({
  kind: SubscriptionKind,
  state: SubscriptionState,
  planKey: z.string().nullable(),
  startsAt: z.string(),
  expiresAt: z.string(),
  daysLeft: z.number().int(),
});
export type SubscriptionView = z.infer<typeof SubscriptionView>;

export const MeResponse = z.object({
  id: Id,
  email: z.string(),
  name: z.string(),
  role: Role,
  subscription: SubscriptionView.nullable(),
  impersonatedBy: Id.nullable(),
  /** The current LEGAL_VERSION has been accepted. */
  legalAccepted: z.boolean(),
});
export type MeResponse = z.infer<typeof MeResponse>;

export const AuthResponse = z.object({
  accessToken: z.string(),
  expiresIn: z.number().int(),
  user: MeResponse,
});
export type AuthResponse = z.infer<typeof AuthResponse>;

/** Currencies offered in the UI (any ISO 4217 code is accepted by the API). */
export const CURRENCIES = [
  { code: 'BYN', label: 'Белорусский рубль', symbol: 'BYN' },
  { code: 'RUB', label: 'Российский рубль', symbol: '₽' },
  { code: 'KZT', label: 'Казахстанский тенге', symbol: '₸' },
  { code: 'UAH', label: 'Украинская гривна', symbol: '₴' },
  { code: 'GEL', label: 'Грузинский лари', symbol: '₾' },
  { code: 'AMD', label: 'Армянский драм', symbol: '֏' },
  { code: 'PLN', label: 'Польский злотый', symbol: 'zł' },
  { code: 'EUR', label: 'Евро', symbol: '€' },
  { code: 'USD', label: 'Доллар США', symbol: '$' },
] as const;

/** Languages of the app's interface. */
export const UiLanguage = z.enum(['ru', 'en', 'pl', 'uk', 'kk']);
export type UiLanguage = z.infer<typeof UiLanguage>;

/**
 * The psychologist's own details for the records Polish law requires (Art. 28 sec. 2 items 2-3 of
 * the Act of 23 January 2026 on the profession of psychologist): name, register number, the
 * practice's name and address. Printed on the client documentation.
 */
export const DocProfile = z.object({
  fullName: Text(200).default(''),
  registerNumber: Text(60).default(''),
  practiceName: Text(200).default(''),
  practiceAddress: Text(500).default(''),
});
export type DocProfile = z.infer<typeof DocProfile>;

export const UserSettings = z.object({
  theme: Theme,
  /** Interface language, so every device opens in it; null until the first device reports its own. */
  language: UiLanguage.nullable(),
  timezone: z.string().min(1).max(64),
  currency: z
    .string()
    .length(3)
    .regex(/^[A-Z]{3}$/, 'Код валюты из трёх латинских букв'),
  homeMode: z.boolean(),
  defaultPriceMinor: z.int().min(0),
  /** The first-run setup (time zone, currency, schedule) was completed. */
  onboarded: z.boolean(),
  /** Details printed on client documentation; null until filled in. */
  docProfile: DocProfile.nullable(),
});
export type UserSettings = z.infer<typeof UserSettings>;
export const UpdateUserSettings = UserSettings.partial();
export type UpdateUserSettings = z.infer<typeof UpdateUserSettings>;

export const UpdateProfileRequest = z.object({ name: z.string().trim().min(1).max(120) });
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequest>;

export { UserStatus };
