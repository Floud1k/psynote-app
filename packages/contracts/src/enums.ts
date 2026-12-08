import { z } from 'zod';

export const Role = z.enum(['user', 'admin']);
export type Role = z.infer<typeof Role>;

export const UserStatus = z.enum(['active', 'blocked']);
export type UserStatus = z.infer<typeof UserStatus>;

export const SessionMode = z.enum(['online', 'offline']);
export type SessionMode = z.infer<typeof SessionMode>;
export const SESSION_MODE_LABEL: Record<SessionMode, string> = { online: 'Онлайн', offline: 'Очно' };

export const PaymentMethod = z.enum(['cash', 'card']);
export type PaymentMethod = z.infer<typeof PaymentMethod>;
export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = { cash: 'Наличные', card: 'Перевод' };

export const SessionStatus = z.enum(['scheduled', 'cancelled', 'no_show']);
export type SessionStatus = z.infer<typeof SessionStatus>;

/** Time position of a session relative to now. */
export const SessionTiming = z.enum(['later', 'now', 'done']);
export type SessionTiming = z.infer<typeof SessionTiming>;

export const ArchiveReason = z.enum(['goal_reached', 'client_decided', 'lost_contact', 'referred', 'other']);
export type ArchiveReason = z.infer<typeof ArchiveReason>;
export const ARCHIVE_REASON_LABEL: Record<ArchiveReason, string> = {
  goal_reached: 'Цель достигнута',
  client_decided: 'Клиент решил закончить',
  lost_contact: 'Пропал, не выходит на связь',
  referred: 'Направлен к другому специалисту',
  other: 'Другое',
};

export const ScaleType = z.enum(['wb', 'gad7', 'phq9']);
export type ScaleType = z.infer<typeof ScaleType>;

export const SupervisionType = z.enum(['sup', 'ther', 'int', 'edu']);
export type SupervisionType = z.infer<typeof SupervisionType>;
export const SUPERVISION_TYPE_LABEL: Record<SupervisionType, string> = {
  sup: 'Супервизия',
  ther: 'Личная терапия',
  int: 'Интервизия',
  edu: 'Обучение',
};

export const DiaryTag = z.enum(['after_session', 'reflection', 'feelings', 'idea', 'for_supervision', 'learning']);
export type DiaryTag = z.infer<typeof DiaryTag>;
export const DIARY_TAG_LABEL: Record<DiaryTag, string> = {
  after_session: 'После сессии',
  reflection: 'Рефлексия',
  feelings: 'Чувства',
  idea: 'Идея',
  for_supervision: 'К супервизии',
  learning: 'Обучение',
};
export const DIARY_MOODS = [
  { v: 1, e: '😣', name: 'Очень тяжело' },
  { v: 2, e: '😕', name: 'Тяжело' },
  { v: 3, e: '😐', name: 'Нормально' },
  { v: 4, e: '🙂', name: 'Хорошо' },
  { v: 5, e: '😊', name: 'Отлично' },
] as const;

export const HouseholdCategory = z.enum([
  'food',
  'cafe',
  'clothes',
  'transport',
  'home',
  'health',
  'fun',
  'beauty',
  'gifts',
  'other',
]);
export type HouseholdCategory = z.infer<typeof HouseholdCategory>;
export const HOUSEHOLD_CATEGORIES: { key: HouseholdCategory; name: string; emo: string; color: string }[] = [
  { key: 'food', name: 'Еда', emo: '🍎', color: '#FF8A65' },
  { key: 'cafe', name: 'Кафе', emo: '☕', color: '#FFB74D' },
  { key: 'clothes', name: 'Одежда', emo: '👕', color: '#BA68C8' },
  { key: 'transport', name: 'Транспорт', emo: '🚌', color: '#4FC3F7' },
  { key: 'home', name: 'Дом', emo: '🏠', color: '#81C784' },
  { key: 'health', name: 'Здоровье', emo: '💊', color: '#E57373' },
  { key: 'fun', name: 'Отдых', emo: '🎮', color: '#9575CD' },
  { key: 'beauty', name: 'Красота', emo: '💄', color: '#F06292' },
  { key: 'gifts', name: 'Подарки', emo: '🎁', color: '#FFD54F' },
  { key: 'other', name: 'Другое', emo: '✨', color: '#90A4AE' },
];

export const TaxBase = z.enum(['income', 'profit']);
export type TaxBase = z.infer<typeof TaxBase>;

export const Theme = z.enum(['light', 'dark', 'system', 'mint', 'cream', 'sea', 'graphite']);
export type Theme = z.infer<typeof Theme>;

export const SubscriptionKind = z.enum(['trial', 'paid']);
export type SubscriptionKind = z.infer<typeof SubscriptionKind>;

export const SubscriptionState = z.enum(['trial', 'active', 'expiring', 'expired']);
export type SubscriptionState = z.infer<typeof SubscriptionState>;

export const TechniqueStatus = z.enum(['draft', 'published', 'archived']);
export type TechniqueStatus = z.infer<typeof TechniqueStatus>;

/** Effect of a technique in a session: 2 worked, 1 partly, 0 did not. Absent = planned only. */
export const TechniqueRating = z.union([z.literal(0), z.literal(1), z.literal(2)]);
export type TechniqueRating = z.infer<typeof TechniqueRating>;

/** Progress toward a goal in a session: 1 closer, 0 same, -1 further. */
export const GoalMark = z.union([z.literal(-1), z.literal(0), z.literal(1)]);
export type GoalMark = z.infer<typeof GoalMark>;
