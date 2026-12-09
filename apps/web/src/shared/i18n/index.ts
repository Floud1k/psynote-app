import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import kk from './locales/kk.json';
import pl from './locales/pl.json';
import uk from './locales/uk.json';
import { DEFAULT_LANG, detectLanguage, LANG_STORAGE_KEY, localeOf, type Lang } from './languages';
import { deviceTimeZone, isByRuTimeZone } from './region';

export * from './languages';
export * from './region';

/**
 * UI strings are keyed by their Russian source text: Russian needs no dictionary (a missing key
 * shows the key), en/pl/uk/kk map "Russian → translation". Switching language reloads the page, so
 * strings computed at module load are in the right language too.
 */
function initialLanguage(): Lang {
  try {
    const linked = new URLSearchParams(window.location.search).get('lang');
    const lang = detectLanguage(
      window.localStorage.getItem(LANG_STORAGE_KEY),
      window.navigator.languages ?? [window.navigator.language],
      isByRuTimeZone(deviceTimeZone()),
      linked,
    );
    // A language from the link is kept, so the app stays in it after sign-up and checkout.
    if (linked === lang) window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    return lang;
  } catch {
    return DEFAULT_LANG;
  }
}

void i18n.use(initReactI18next).init({
  resources: {
    ru: { translation: {} },
    en: { translation: en },
    pl: { translation: pl },
    uk: { translation: uk },
    kk: { translation: kk },
  },
  lng: typeof window === 'undefined' ? DEFAULT_LANG : initialLanguage(),
  fallbackLng: DEFAULT_LANG,
  keySeparator: false,
  nsSeparator: false,
  returnNull: false,
  returnEmptyString: false,
  interpolation: { escapeValue: false },
  initAsync: false,
});

if (typeof document !== 'undefined') document.documentElement.lang = i18n.language;

/** Translate by Russian source text. Works outside React (helpers, constants). */
export const tx = (key: string, options?: Record<string, unknown>): string =>
  String(i18n.t(key, options as never));

export function currentLang(): Lang {
  return (i18n.language as Lang) || DEFAULT_LANG;
}

/** BCP-47 locale for Intl formatting in the current language. */
export function currentLocale(): string {
  return localeOf(currentLang());
}

/**
 * Switches the UI language and remembers it. `instant` re-renders in place (screens whose
 * strings are all computed while rendering: sign-in, legal pages); otherwise the page reloads so
 * that values computed when modules loaded are in the new language too.
 */
export function setLanguage(lang: Lang, { instant = false }: { instant?: boolean } = {}): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* private mode */
  }
  if (lang === currentLang()) return;
  if (!instant) {
    window.location.reload();
    return;
  }
  void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
}

export { i18n };
