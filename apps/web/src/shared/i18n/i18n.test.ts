import { describe, expect, it } from 'vitest';
import en from './locales/en.json';
import kk from './locales/kk.json';
import pl from './locales/pl.json';
import uk from './locales/uk.json';
import { detectLanguage } from './languages';
import { dynamicKeys } from './keys';

const sources = import.meta.glob(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}', '!/src/test/**'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const unescape = (s: string) => s.replace(/\\n/g, '\n').replace(/\\(['\\])/g, '$1');

/** Every translation key used in the code: tx('…') literals, plural() forms and runtime keys. */
function usedKeys(): Set<string> {
  const keys = new Set<string>(dynamicKeys());
  for (const text of Object.values(sources)) {
    for (const m of text.matchAll(/\btx\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(unescape(m[1]!));
    for (const m of text.matchAll(/\bplural\([^,()]+(?:\([^)]*\))?,\s*\[([^\]]+)\]/g))
      for (const f of m[1]!.matchAll(/'((?:[^'\\]|\\.)*)'/g)) keys.add(unescape(f[1]!));
  }
  return keys;
}

const placeholders = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join();

describe('translations', () => {
  const keys = usedKeys();
  it('found the keys of the source', () => {
    expect(keys.size).toBeGreaterThan(900);
  });

  for (const [lang, dict] of [
    ['en', en],
    ['pl', pl],
    ['uk', uk],
    ['kk', kk],
  ] as const) {
    it(`${lang}: every key is translated with the same placeholders`, () => {
      const d = dict as Record<string, string>;
      const missing = [...keys].filter((k) => !(k in d) || !d[k]);
      expect(missing).toEqual([]);
      const broken = [...keys].filter((k) => placeholders(k) !== placeholders(d[k]!));
      expect(broken).toEqual([]);
    });
  }

  it('locales share one key set (ru is the source: keys are the Russian text)', () => {
    expect(Object.keys(uk).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(kk).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(pl).sort()).toEqual(Object.keys(en).sort());
  });
});

describe('language detection', () => {
  it('prefers the saved choice, then the browser, then Russian', () => {
    expect(detectLanguage('uk', ['en-US'])).toBe('uk');
    expect(detectLanguage(null, ['kk-KZ', 'ru'])).toBe('kk');
    expect(detectLanguage(null, ['en-GB'])).toBe('en');
    expect(detectLanguage(null, ['pl-PL', 'en'])).toBe('pl');
    expect(detectLanguage(null, ['be-BY'])).toBe('ru');
    expect(detectLanguage('xx', ['de-DE', 'fr'])).toBe('ru');
    expect(detectLanguage(null, [])).toBe('ru');
  });
  it('lets a link (?lang=) choose the language, ignoring unknown codes', () => {
    expect(detectLanguage(null, ['pl-PL'], false, 'uk')).toBe('uk');
    expect(detectLanguage('pl', ['pl-PL'], false, 'ru')).toBe('ru');
    expect(detectLanguage(null, ['uk-UA'], true, 'uk')).toBe('uk');
    expect(detectLanguage('pl', ['pl-PL'], false, 'xx')).toBe('pl');
  });
});

describe('region rules for Ukrainian', () => {
  it('treats Belarus/Russia zones as BY/RU', async () => {
    const { isByRuTimeZone, offeredLanguages } = await import('./region');
    expect(isByRuTimeZone('Europe/Minsk')).toBe(true);
    expect(isByRuTimeZone('Asia/Vladivostok')).toBe(true);
    expect(isByRuTimeZone('Europe/Kyiv')).toBe(false);
    expect(isByRuTimeZone(null)).toBe(false);
    expect(offeredLanguages('Europe/Moscow', 'ru').map((l) => l.code)).toEqual(['ru', 'en', 'pl', 'kk']);
    expect(offeredLanguages('Europe/Moscow', 'uk').map((l) => l.code)).toEqual(['ru', 'en', 'pl', 'uk', 'kk']);
    expect(offeredLanguages('Europe/Warsaw', 'ru').map((l) => l.code)).toEqual(['ru', 'en', 'pl', 'uk', 'kk']);
  });
  it('never auto-detects Ukrainian in BY/RU but keeps a saved choice', () => {
    expect(detectLanguage(null, ['uk-UA'], true)).toBe('ru');
    expect(detectLanguage(null, ['uk-UA'], false)).toBe('uk');
    expect(detectLanguage('uk', ['ru-RU'], true)).toBe('uk');
  });
});
