export type Lang = 'ru' | 'en' | 'pl' | 'uk' | 'kk';

export const LANGUAGES: { code: Lang; label: string; locale: string }[] = [
  { code: 'ru', label: 'Русский', locale: 'ru-RU' },
  { code: 'en', label: 'English', locale: 'en-GB' },
  { code: 'pl', label: 'Polski', locale: 'pl-PL' },
  { code: 'uk', label: 'Українська', locale: 'uk-UA' },
  { code: 'kk', label: 'Қазақша', locale: 'kk-KZ' },
];

export const DEFAULT_LANG: Lang = 'ru';
export const LANG_STORAGE_KEY = 'psynote.lang';

const isLang = (v: unknown): v is Lang => LANGUAGES.some((l) => l.code === v);

/**
 * Link (`?lang=`) → saved choice → browser languages → Russian. A link that names the language
 * (an invitation written in Ukrainian) wins over a Polish phone. Belarusian speakers get Russian;
 * in Belarus and Russia (`byRu`) Ukrainian is never picked automatically (a saved choice is kept).
 */
export function detectLanguage(
  saved: string | null,
  browser: readonly string[],
  byRu = false,
  linked: string | null = null,
): Lang {
  if (isLang(linked)) return linked;
  if (isLang(saved)) return saved;
  for (const tag of browser) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'be') return 'ru';
    if (base === 'uk' && byRu) return 'ru';
    if (isLang(base)) return base;
  }
  return DEFAULT_LANG;
}

export function localeOf(lang: Lang): string {
  return LANGUAGES.find((l) => l.code === lang)?.locale ?? 'ru-RU';
}
