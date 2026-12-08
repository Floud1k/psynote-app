import { useSyncExternalStore } from 'react';

/** In the order the pickers show them: «Графит» before «Как в системе». */
export const THEMES = ['light', 'dark', 'graphite', 'system'] as const;
export type Theme = (typeof THEMES)[number];

/** Palette themes from the original app: set `data-theme` on <html> (styles.css overrides the tokens). */
export const PALETTE_THEMES = ['graphite'] as const satisfies readonly Theme[];
const DARK_PALETTES: readonly Theme[] = ['graphite'];

const isPalette = (theme: Theme): boolean => (PALETTE_THEMES as readonly Theme[]).includes(theme);

/** Ключ тот же, что читает встроенный скрипт в index.html (тема до загрузки бандла, без вспышки светлой). */
export const THEME_KEY = 'psynote.theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

function readSaved(): Theme {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return isTheme(value) ? value : 'system';
  } catch {
    return 'system';
  }
}

let current: Theme = readSaved();
const listeners = new Set<() => void>();

function systemDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

/** Тёмная ли тема сейчас: выбранная явно или системная. */
export function isDark(theme: Theme = current): boolean {
  return theme === 'dark' || DARK_PALETTES.includes(theme) || (theme === 'system' && systemDark());
}

/** `.dark` на <html> — по нему styles.css переключает все токены кита; палитры — через `data-theme`. */
export function applyTheme(theme: Theme = current): void {
  const root = document.documentElement;
  root.classList.toggle('dark', isDark(theme));
  if (isPalette(theme)) root.dataset.theme = theme;
  else delete root.dataset.theme;
}

export function getTheme(): Theme {
  return current;
}

/** Сохраняется выбор (а не итоговая светлая/тёмная): «Системная» продолжает следовать за ОС. */
export function setTheme(theme: Theme): void {
  current = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // приватный режим — тема просто не запомнится
  }
  applyTheme(theme);
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/**
 * Применить тему до первого рендера и следить за сменой темы ОС (для «Системной»)
 * и за выбором в соседней вкладке.
 */
export function initTheme(): () => void {
  applyTheme();
  const media = typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null;
  const onSystem = () => applyTheme();
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_KEY) {
      current = isTheme(event.newValue) ? event.newValue : 'system';
      applyTheme();
      listeners.forEach((notify) => notify());
    }
  };
  media?.addEventListener('change', onSystem);
  window.addEventListener('storage', onStorage);

  return () => {
    media?.removeEventListener('change', onSystem);
    window.removeEventListener('storage', onStorage);
  };
}

/** Выбранная тема и смена её из компонентов. */
export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const theme = useSyncExternalStore(subscribe, getTheme, getTheme);

  return { theme, setTheme };
}
