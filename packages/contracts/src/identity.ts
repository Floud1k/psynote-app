import { z } from 'zod';
import { Id } from './common.js';
import { Role, SubscriptionKind, SubscriptionState, Theme, UserStatus } from './enums.js';

export const Email = z.string().trim().toLowerCase().max(254).pipe(z.email('Неверный email'));

export const Password = z
  .string()
  .min(8, 'Минимум 8 символов')
  .max(128)
  .refine((s) => /\p{L}/u.test(s) && /\d/.test(s), 'Пароль должен содержать буквы и цифры');

export const RegisterRequest = z.object({
  email: Email,
  password: Password,
  name: z.string().trim().min(1, 'Укажите имя').max(120),
});
export type RegisterRequest = z.infer<typeof RegisterRequest>;

export const LoginRequest = z.object({
  email: Email,
  password: z.string().min(1, 'Введите пароль').max(128),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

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
});
export type MeResponse = z.infer<typeof MeResponse>;

export const AuthResponse = z.object({
  accessToken: z.string(),
  expiresIn: z.number().int(),
  user: MeResponse,
});
export type AuthResponse = z.infer<typeof AuthResponse>;

export const UserSettings = z.object({
  theme: Theme,
  timezone: z.string().min(1).max(64),
  currency: z.string().length(3),
  homeMode: z.boolean(),
  defaultPriceMinor: z.int().min(0),
});
export type UserSettings = z.infer<typeof UserSettings>;
export const UpdateUserSettings = UserSettings.partial();
export type UpdateUserSettings = z.infer<typeof UpdateUserSettings>;

export const UpdateProfileRequest = z.object({ name: z.string().trim().min(1).max(120) });
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequest>;

export { UserStatus };
