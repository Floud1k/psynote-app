import { tx } from '@/shared/i18n';
/** App and admin screens with their titles (placeholders until each screen is built). */
export const APP_SCREENS: { path: string; title: string; crumbs?: string[] }[] = [
  { path: '/today', title: tx('Сегодня') },
  { path: '/clients', title: tx('Клиенты') },
  { path: '/clients/new', title: tx('Новый клиент'), crumbs: [tx('Клиенты')] },
  { path: '/clients/:id/*', title: tx('Клиент'), crumbs: [tx('Клиенты')] },
  { path: '/sessions/new', title: tx('Новая запись') },
  { path: '/sessions/:id/*', title: tx('Сессия') },
  { path: '/calendar', title: tx('Календарь') },
  { path: '/calendar/:date', title: tx('День'), crumbs: [tx('Календарь')] },
  { path: '/money/*', title: tx('Деньги') },
  { path: '/time/*', title: tx('Время') },
  { path: '/techniques/*', title: tx('Техники') },
  { path: '/diary/*', title: tx('Дневник') },
  { path: '/home/*', title: tx('Дом') },
  { path: '/settings/*', title: tx('Настройки') },
];

/** Admin screens are real pages now (pages/admin/routes.tsx); nothing left as a placeholder. */
export const ADMIN_SCREENS: { path: string; title: string; crumbs?: string[] }[] = [];
