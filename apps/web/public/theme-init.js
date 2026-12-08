/* global window */
// Тема до загрузки бандла — без вспышки светлой страницы (см. src/shared/theme/theme.ts).
// Внешний файл, а не inline-скрипт: CSP разрешает только script-src 'self'.
try {
  var t = window.localStorage.getItem('psynote.theme');
  if (
    t === 'dark' ||
    t === 'graphite' ||
    ((t === null || t === 'system') && window.matchMedia('(prefers-color-scheme: dark)').matches)
  ) {
    window.document.documentElement.classList.add('dark');
  }
  // Palette themes of the original app (see styles.css, [data-theme=…]).
  if (t === 'mint' || t === 'cream' || t === 'sea' || t === 'graphite') {
    window.document.documentElement.setAttribute('data-theme', t);
  }
} catch {
  // Storage may be unavailable (private mode): fall back to the light theme.
}

// Без масштабирования щипком: iOS Safari игнорирует user-scalable=no в viewport.
['gesturestart', 'gesturechange', 'gestureend'].forEach(function (type) {
  window.document.addEventListener(
    type,
    function (e) {
      e.preventDefault();
    },
    { passive: false },
  );
});
// Ctrl/⌘ + колесо (щипок на тачпаде) тоже не масштабирует страницу.
window.addEventListener(
  'wheel',
  function (e) {
    if (e.ctrlKey) e.preventDefault();
  },
  { passive: false },
);
