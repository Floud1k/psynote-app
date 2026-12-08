import { invariant } from '../../../shared-kernel/domain/domain-error.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';

export type DiaryTag = 'after_session' | 'reflection' | 'feelings' | 'idea' | 'for_supervision' | 'learning';
export type SupervisionType = 'sup' | 'ther' | 'int' | 'edu';

export interface DiaryEntry {
  id: string;
  ownerId: OwnerId;
  date: string;
  writtenAt: Date;
  text: string;
  tag: DiaryTag | null;
  mood: number | null;
}

export interface DayNote {
  id: string;
  ownerId: OwnerId;
  date: string;
  text: string;
}

export interface SupervisionRecord {
  id: string;
  ownerId: OwnerId;
  type: SupervisionType;
  date: string;
  hours: number;
  costMinor: number;
  text: string;
  expenseId: string | null;
}

export interface SupervisionTopic {
  id: string;
  ownerId: OwnerId;
  clientId: string | null;
  date: string;
  text: string;
  resolved: boolean;
}

export function assertDiary(e: Pick<DiaryEntry, 'text' | 'mood'>): void {
  invariant(e.text.trim().length > 0, 'Запись не может быть пустой');
  invariant(e.mood === null || (Number.isInteger(e.mood) && e.mood >= 0 && e.mood <= 5), 'Настроение от 0 до 5');
}

export function assertSupervision(r: Pick<SupervisionRecord, 'hours' | 'costMinor'>): void {
  invariant(r.hours >= 0 && r.hours <= 100, 'Часы от 0 до 100');
  invariant(r.costMinor >= 0, 'Стоимость не может быть отрицательной');
}

export const SUPERVISION_EXPENSE_NAME: Record<SupervisionType, string> = {
  sup: 'Супервизия',
  ther: 'Личная терапия',
  int: 'Интервизия',
  edu: 'Обучение',
};
