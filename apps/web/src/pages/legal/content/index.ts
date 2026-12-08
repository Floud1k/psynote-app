import { currentLang, type Lang } from '@/shared/i18n';
import { en } from './en';
import { kk } from './kk';
import { ru } from './ru';
import { uk } from './uk';
import type { LegalTexts } from './types';

/** Document texts per language; a missing language falls back to Russian. */
const TEXTS: Partial<Record<Lang, LegalTexts>> = { ru, en, uk, kk };

export function legalTexts(lang: Lang = currentLang()): LegalTexts {
  return TEXTS[lang] ?? ru;
}

export function registerLegalTexts(lang: Lang, texts: LegalTexts): void {
  TEXTS[lang] = texts;
}
