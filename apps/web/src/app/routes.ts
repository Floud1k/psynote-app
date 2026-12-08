/** App and admin screens with their titles (placeholders until each screen is built). */
export const APP_SCREENS: { path: string; title: string; crumbs?: string[] }[] = [
  { path: '/today', title: 'Сегодня' },
  { path: '/clients', title: 'Клиенты' },
  { path: '/clients/new', title: 'Новый клиент', crumbs: ['Клиенты'] },
  { path: '/clients/:id/*', title: 'Клиент', crumbs: ['Клиенты'] },
  { path: '/sessions/new', title: 'Новая запись' },
  { path: '/sessions/:id/*', title: 'Сессия' },
  { path: '/calendar', title: 'Календарь' },
  { path: '/calendar/:date', title: 'День', crumbs: ['Календарь'] },
  { path: '/money/*', title: 'Деньги' },
  { path: '/time/*', title: 'Время' },
  { path: '/techniques/*', title: 'Техники' },
  { path: '/diary/*', title: 'Дневник' },
  { path: '/home/*', title: 'Дом' },
  { path: '/settings/*', title: 'Настройки' },
];

export const ADMIN_SCREENS: { path: string; title: string; crumbs?: string[] }[] = [
  { path: '/admin/users', title: 'Пользователи', crumbs: ['Администрирование'] },
  { path: '/admin/users/:id/*', title: 'Пользователь', crumbs: ['Администрирование', 'Пользователи'] },
  { path: '/admin/plans', title: 'Тарифы', crumbs: ['Администрирование'] },
  { path: '/admin/catalog/*', title: 'Каталог техник', crumbs: ['Администрирование'] },
  { path: '/admin/stats', title: 'Статистика', crumbs: ['Администрирование'] },
  { path: '/admin/audit', title: 'Аудит', crumbs: ['Администрирование'] },
];
