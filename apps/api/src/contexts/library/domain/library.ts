import { randomBytes } from 'node:crypto';
import { invariant } from '../../../shared-kernel/domain/domain-error.js';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';

export const RECENTS_LIMIT = 8;
export const CUSTOM_PREFIX = 'my-';

export interface TechniqueFields {
  title: string;
  modality: string | null;
  formats: string[];
  durationMin: number;
  goal: string;
  materials: string[];
  steps: string[];
  reflection: string[];
  limits: string[];
  keywords: string;
}

export interface CustomTechnique {
  id: string;
  ownerId: OwnerId;
  slug: string;
  fields: TechniqueFields;
  legacyRef?: string | null;
}

export interface TechniqueNote {
  id: string;
  ownerId: OwnerId;
  slug: string;
  text: string;
  createdAt: Date;
  legacyRef?: string | null;
}

export function newCustomSlug(): string {
  return CUSTOM_PREFIX + Date.now().toString(36) + randomBytes(3).toString('hex');
}

export function isCustomSlug(slug: string): boolean {
  return slug.startsWith(CUSTOM_PREFIX);
}

export function validateFields(f: TechniqueFields): void {
  invariant(f.title.trim().length > 0, 'Укажите название');
  invariant(Number.isInteger(f.durationMin) && f.durationMin > 0 && f.durationMin <= 600, 'Длительность от 1 до 600 минут');
}
