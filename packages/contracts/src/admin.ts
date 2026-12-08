import { z } from 'zod';
import { Id, LocalDate, PageQuery } from './common.js';
import { Role, SubscriptionKind, SubscriptionState, UserStatus } from './enums.js';
import { Email, Password, SubscriptionView } from './identity.js';

export const AdminUserListQuery = PageQuery.extend({
  q: z.string().trim().max(200).optional(),
  role: Role.optional(),
  status: UserStatus.optional(),
  subscription: SubscriptionState.optional(),
  sort: z.enum(['createdAt', '-createdAt', 'email', '-email', 'lastLoginAt', '-lastLoginAt']).default('-createdAt'),
});
export type AdminUserListQuery = z.infer<typeof AdminUserListQuery>;

export const AdminUser = z.object({
  id: Id,
  email: z.string(),
  name: z.string(),
  role: Role,
  status: UserStatus,
  createdAt: z.string(),
  lastLoginAt: z.string().nullable(),
  subscription: SubscriptionView.nullable(),
});
export type AdminUser = z.infer<typeof AdminUser>;

export const AdminCreateUserRequest = z.object({
  email: Email,
  name: z.string().trim().min(1).max(120),
  password: Password,
  role: Role.default('user'),
});
export type AdminCreateUserRequest = z.infer<typeof AdminCreateUserRequest>;

export const AdminUpdateUserRequest = z
  .object({ name: z.string().trim().min(1).max(120), email: Email, role: Role })
  .partial();
export type AdminUpdateUserRequest = z.infer<typeof AdminUpdateUserRequest>;

export const AdminResetPasswordRequest = z.object({ password: Password });
export const AdminDeleteUserRequest = z.object({ confirmEmail: z.string() });

export const AdminUserStats = z.object({
  clients: z.int(),
  archivedClients: z.int(),
  sessions: z.int(),
  sessionsLast30: z.int(),
  diaryEntries: z.int(),
  customTechniques: z.int(),
  expenses: z.int(),
  lastActivityAt: z.string().nullable(),
});
export type AdminUserStats = z.infer<typeof AdminUserStats>;

export const Plan = z.object({
  key: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9_-]+$/),
  title: z.string().trim().min(1).max(120),
  // Stripe bills at most every 36 months.
  months: z.int().min(1).max(36),
  /** Net price (VAT is added at checkout by the buyer's country). */
  priceMinor: z.int().min(0),
  currency: z.string().length(3).default('EUR'),
  active: z.boolean().default(true),
  sort: z.int().default(0),
});
export type Plan = z.infer<typeof Plan>;

/** A plan in the admin list, with its Stripe catalog ids (null: not synced). */
export const AdminPlan = Plan.extend({
  stripeProductId: z.string().nullable().optional(),
  stripePriceId: z.string().nullable().optional(),
});
export type AdminPlan = z.infer<typeof AdminPlan>;

export const SetSubscriptionRequest = z.object({
  kind: SubscriptionKind,
  planKey: z.string().nullable().default(null),
  expiresAt: LocalDate,
  note: z.string().max(1000).default(''),
});
export type SetSubscriptionRequest = z.infer<typeof SetSubscriptionRequest>;

export const ExtendSubscriptionRequest = z.object({ planKey: z.string(), note: z.string().max(1000).default('') });
export type ExtendSubscriptionRequest = z.infer<typeof ExtendSubscriptionRequest>;

export const SubscriptionHistoryItem = z.object({
  id: Id,
  kind: SubscriptionKind,
  planKey: z.string().nullable(),
  startsAt: z.string(),
  expiresAt: z.string(),
  note: z.string(),
  changedBy: z.string().nullable(),
  createdAt: z.string(),
});
export type SubscriptionHistoryItem = z.infer<typeof SubscriptionHistoryItem>;

export const AuditQuery = PageQuery.extend({
  actorId: Id.optional(),
  action: z.string().max(100).optional(),
  targetType: z.string().max(60).optional(),
  targetId: z.string().max(120).optional(),
  from: LocalDate.optional(),
  to: LocalDate.optional(),
});
export type AuditQuery = z.infer<typeof AuditQuery>;

export const AuditEntry = z.object({
  id: z.string(),
  at: z.string(),
  actorId: Id.nullable(),
  actorEmail: z.string().nullable(),
  impersonatorId: Id.nullable(),
  action: z.string(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  meta: z.record(z.string(), z.unknown()),
  ip: z.string().nullable(),
});
export type AuditEntry = z.infer<typeof AuditEntry>;

export const AdminOverview = z.object({
  users: z.object({ total: z.int(), active: z.int(), blocked: z.int(), admins: z.int(), newLast30: z.int() }),
  subscriptions: z.object({ trial: z.int(), active: z.int(), expiring: z.int(), expired: z.int() }),
  data: z.object({ clients: z.int(), sessions: z.int(), techniques: z.int(), customTechniques: z.int() }),
  registrations: z.array(z.object({ date: LocalDate, count: z.int() })),
});
export type AdminOverview = z.infer<typeof AdminOverview>;

export const ImpersonateResponse = z.object({ accessToken: z.string(), expiresIn: z.int() });
