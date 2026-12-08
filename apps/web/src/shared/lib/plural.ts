import { currentLocale, tx } from '@/shared/i18n';

/**
 * plural(5, ['сессия', 'сессии', 'сессий']) in the UI language: the Russian forms are the
 * translation keys of the one / few / many(other) categories of Intl.PluralRules.
 */
export function plural(n: number, forms: readonly [string, string, string]): string {
  const cat = new Intl.PluralRules(currentLocale()).select(n);
  const form = cat === 'one' ? forms[0] : cat === 'few' ? forms[1] : forms[2];
  return tx(form);
}
