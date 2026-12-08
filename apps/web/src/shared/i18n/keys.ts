import * as C from '@psynote/contracts';
import { CODE_MESSAGE } from '@/shared/api/errors';
import { CITY } from '@/shared/lib/timezones';

/** Validation messages of the shared zod schemas shown on forms (via fieldError). */
export const SCHEMA_MESSAGES = [
  'Неверный email',
  'Минимум 8 символов',
  'Пароль должен содержать буквы и цифры',
  'Укажите имя',
  'Введите пароль',
  'Нужно принять политику конфиденциальности и условия',
];

/** Password strength labels of the registration form. */
export const STRENGTH_LABELS = ['Слишком короткий', 'Слабый', 'Нормальный', 'Хороший', 'Отличный'];

/** Translation keys built at runtime (not visible as tx('…') literals in the source). */
export function dynamicKeys(): string[] {
  const keys = new Set<string>();
  const add = (v: string) => v && keys.add(v);
  for (const m of [
    C.SESSION_MODE_LABEL,
    C.PAYMENT_METHOD_LABEL,
    C.ARCHIVE_REASON_LABEL,
    C.SUPERVISION_TYPE_LABEL,
    C.DIARY_TAG_LABEL,
  ])
    Object.values(m).forEach(add);
  C.DIARY_MOODS.forEach((m) => add(m.name));
  C.HOUSEHOLD_CATEGORIES.forEach((c) => add(c.name));
  C.QUESTIONNAIRE_OPTIONS.forEach(add);
  for (const q of Object.values(C.QUESTIONNAIRES)) {
    add(q.name);
    q.items.forEach(add);
    q.levels.forEach(([, l]) => add(l));
  }
  C.CURRENCIES.forEach((c) => add(c.label));
  Object.values(CITY).forEach((c) => c !== 'UTC' && add(c));
  Object.values(CODE_MESSAGE).forEach((m) => m && add(m));
  SCHEMA_MESSAGES.forEach(add);
  STRENGTH_LABELS.forEach(add);
  return [...keys];
}
