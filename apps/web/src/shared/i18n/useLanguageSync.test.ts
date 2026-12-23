import { afterEach, describe, expect, it } from 'vitest';
import { forgetLanguageChoice, languageChosenHere, setLanguage } from './index';
import { decideLanguageSync } from './useLanguageSync';

describe('decideLanguageSync', () => {
  it('a new account takes the language of the device it was opened on', () => {
    expect(decideLanguageSync(null, 'uk', false)).toBe('save');
    expect(decideLanguageSync(null, 'pl', true)).toBe('save');
  });

  it('another browser opens in the account language, whatever it guessed', () => {
    expect(decideLanguageSync('uk', 'pl', false)).toBe('adopt');
    expect(decideLanguageSync('uk', 'ru', false)).toBe('adopt');
  });

  it('a language chosen on this device goes to the account', () => {
    expect(decideLanguageSync('uk', 'ru', true)).toBe('save');
  });

  it('nothing to do when they agree', () => {
    expect(decideLanguageSync('uk', 'uk', true)).toBe('none');
    expect(decideLanguageSync('ru', 'ru', false)).toBe('none');
  });
});

describe('language chosen here', () => {
  afterEach(() => forgetLanguageChoice());

  it('the picker marks a choice; applying the account language does not', () => {
    setLanguage('ru', { instant: true });
    expect(languageChosenHere()).toBe(true);
    setLanguage('ru', { instant: true, fromAccount: true });
    expect(languageChosenHere()).toBe(false);
  });
});
