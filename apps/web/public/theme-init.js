/* global window */
// Тема до загрузки бандла — без вспышки светлой страницы (см. src/shared/theme/theme.ts).
// Внешний файл, а не inline-скрипт: CSP разрешает только script-src 'self'.
try {
  var t = window.localStorage.getItem('psynote.theme');
  if (t === 'dark' || ((t === null || t === 'system') && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    window.document.documentElement.classList.add('dark');
  }
} catch {
  // Storage may be unavailable (private mode): fall back to the light theme.
}
