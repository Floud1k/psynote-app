import { tx } from '@/shared/i18n';

/**
 * Human names (evaluated once: a language switch reloads the page) for analytics keys. Features are recorded by the API as `method /route/pattern`;
 * unknown keys (new endpoints) are shown as they are, so nothing is ever hidden.
 */
const FEATURES: Record<string, string> = {
  'post /clients': tx('Новый клиент'),
  'patch /clients/:id': tx('Изменение клиента'),
  'delete /clients/:id': tx('Удаление клиента'),
  'post /clients/:id/archive': tx('Клиент в архив'),
  'post /clients/:id/unarchive': tx('Клиент из архива'),
  'post /clients/:id/goals': tx('Цель клиента'),
  'patch /clients/:id/goals/:goalId': tx('Изменение цели'),
  'delete /clients/:id/goals/:goalId': tx('Удаление цели'),
  'post /clients/:id/notes': tx('Заметка о клиенте'),
  'patch /client-notes/:id': tx('Изменение заметки'),
  'delete /client-notes/:id': tx('Удаление заметки'),
  'post /clients/:id/packages': tx('Пакет сессий'),
  'delete /clients/:id/packages/:packageId': tx('Удаление пакета'),
  'post /clients/:id/scales': tx('Опросник'),
  'delete /scales/:id': tx('Удаление опросника'),
  'post /sessions': tx('Запись на сессию'),
  'patch /sessions/:id': tx('Перенос сессии'),
  'delete /sessions/:id': tx('Удаление сессии'),
  'post /sessions/:id/cancel': tx('Отмена сессии'),
  'post /sessions/:id/no-show': tx('Неявка'),
  'post /sessions/:id/restore': tx('Восстановление сессии'),
  'put /sessions/:id/payment': tx('Оплата сессии'),
  'put /sessions/:id/package': tx('Сессия из пакета'),
  'put /sessions/:id/note': tx('Заметка к сессии'),
  'put /sessions/:id/techniques': tx('Техники в сессии'),
  'put /sessions/:id/goal-marks': tx('Прогресс по целям'),
  'put /sessions/:id/load': tx('Нагрузка сессии'),
  'post /series/:id/stop': tx('Остановка серии'),
  'post /finance/expenses': tx('Расход'),
  'patch /finance/expenses/:id': tx('Изменение расхода'),
  'delete /finance/expenses/:id': tx('Удаление расхода'),
  'post /finance/expenses/copy': tx('Копирование расходов'),
  'put /finance/tax-settings': tx('Налоги'),
  'post /household/expenses': tx('Домашний расход'),
  'patch /household/expenses/:id': tx('Изменение домашнего расхода'),
  'delete /household/expenses/:id': tx('Удаление домашнего расхода'),
  'put /household/budget': tx('Домашний бюджет'),
  'post /diary': tx('Запись в дневнике'),
  'patch /diary/:id': tx('Изменение записи дневника'),
  'delete /diary/:id': tx('Удаление записи дневника'),
  'post /day-notes': tx('Заметка дня'),
  'patch /day-notes/:id': tx('Изменение заметки дня'),
  'delete /day-notes/:id': tx('Удаление заметки дня'),
  'put /crisis-plan': tx('Кризисный план'),
  'post /supervision': tx('Супервизия'),
  'patch /supervision/:id': tx('Изменение супервизии'),
  'delete /supervision/:id': tx('Удаление супервизии'),
  'post /supervision-topics': tx('Тема для супервизии'),
  'patch /supervision-topics/:id': tx('Изменение темы'),
  'delete /supervision-topics/:id': tx('Удаление темы'),
  'put /library/favorites/:slug': tx('Техника в избранное'),
  'delete /library/favorites/:slug': tx('Техника из избранного'),
  'post /library/custom': tx('Своя техника'),
  'patch /library/custom/:slug': tx('Изменение своей техники'),
  'delete /library/custom/:slug': tx('Удаление своей техники'),
  'put /library/overrides/:slug': tx('Правка техники каталога'),
  'delete /library/overrides/:slug': tx('Сброс правки техники'),
  'post /library/techniques/:slug/notes': tx('Заметка к технике'),
  'delete /library/notes/:id': tx('Удаление заметки к технике'),
  'post /library/recents/:slug': tx('Открытие техники'),
  'put /settings/work': tx('График работы'),
  'post /vacations': tx('Отпуск'),
  'delete /vacations/:id': tx('Удаление отпуска'),
  'post /services': tx('Услуга'),
  'patch /services/:id': tx('Изменение услуги'),
  'delete /services/:id': tx('Удаление услуги'),
  'patch /me/profile': tx('Профиль'),
  'patch /me/settings': tx('Настройки'),
  'post /me/legal/accept': tx('Принятие условий'),
  'post /portability/import/preview': tx('Импорт: предпросмотр'),
  'post /portability/import': tx('Импорт данных'),
  'post /billing/checkout': tx('Переход к оплате'),
  'post /billing/checkout/confirm': tx('Оплата завершена'),
  'post /billing/cancel': tx('Отмена подписки'),
  'post /billing/resume': tx('Возобновление подписки'),
  'post /billing/portal': tx('Платёжный кабинет'),
  'nav.swipe': tx('Навигация свайпом'),
  'billing.pay': tx('Нажали «Оплатить»'),
  'billing.promo': tx('Применили промокод'),
};

/** Product areas: the first path segment of a feature. */
const AREAS: Record<string, string> = {
  clients: tx('Клиенты'),
  'client-notes': tx('Клиенты'),
  scales: tx('Клиенты'),
  sessions: tx('Сессии'),
  series: tx('Сессии'),
  finance: tx('Деньги'),
  household: tx('Дом'),
  diary: tx('Дневник'),
  'day-notes': tx('Дневник'),
  'crisis-plan': tx('Дневник'),
  supervision: tx('Супервизия'),
  'supervision-topics': tx('Супервизия'),
  library: tx('Техники'),
  settings: tx('Настройки'),
  vacations: tx('Настройки'),
  services: tx('Настройки'),
  me: tx('Настройки'),
  portability: tx('Импорт'),
  billing: tx('Подписка'),
  nav: tx('Навигация'),
};

export function featureLabel(key: string): string {
  const known = FEATURES[key];
  return known ?? key;
}

export function featureArea(key: string): string {
  const seg = key.includes(' ') ? key.split(' ')[1]!.split('/')[1]! : key.split('.')[0]!;
  const area = AREAS[seg ?? ''];
  return area ?? tx('Другое');
}

const SCREENS: [RegExp, string][] = [
  [/^\/today/, tx('Сегодня')],
  [/^\/clients\/:id/, tx('Карточка клиента')],
  [/^\/clients/, tx('Клиенты')],
  [/^\/sessions\/new/, tx('Запись на сессию')],
  [/^\/sessions\/:id\/reschedule/, tx('Перенос сессии')],
  [/^\/sessions/, tx('Сессия')],
  [/^\/calendar/, tx('Календарь')],
  [/^\/money/, tx('Деньги')],
  [/^\/time/, tx('Время')],
  [/^\/techniques/, tx('Техники')],
  [/^\/diary/, tx('Дневник')],
  [/^\/home/, tx('Дом')],
  [/^\/settings/, tx('Настройки')],
  [/^\/welcome/, tx('Онбординг')],
  [/^\/checkout/, tx('Оплата')],
  [/^\/login/, tx('Вход')],
  [/^\/register/, tx('Регистрация')],
  // Old invitation links: was the pay-first sign-up, now a redirect to /register.
  [/^\/start/, tx('Регистрация по старой ссылке')],
  [/^\/pricing/, tx('Цены')],
  [/^\/(privacy|terms|refund)/, tx('Документы')],
  [/^\/admin/, tx('Админка')],
];

/** `/clients/:id/*?tab=notes` → «Карточка клиента · notes». */
export function screenLabel(screen: string): string {
  if (!screen) return '—';
  const hit = SCREENS.find(([re]) => re.test(screen));
  if (!hit) return screen;
  const [path, query] = screen.split('?');
  const tab =
    query?.match(/tab=([\w-]+)/)?.[1] ??
    path!.split('/').filter((s) => s && !s.startsWith(':') && s !== '*')[1];
  return tab ? `${hit[1]} · ${tab}` : hit[1];
}

/** Click target keys: `nav.bar.clients` → «Нижнее меню → clients». */
export function targetLabel(target: string): string {
  const nav = target.match(/^nav\.(rail|bar|menu|admin)\.(.+)$/);
  if (nav) {
    const where = {
      rail: tx('Боковое меню'),
      bar: tx('Нижнее меню'),
      menu: tx('Меню «Ещё»'),
      admin: tx('Меню админки'),
    }[nav[1] as 'rail'];
    return `${where} → ${nav[2]}`;
  }
  if (target.startsWith('link:')) return `${tx('Ссылка')} ${target.slice(5)}`;
  if (target.startsWith('disabled:')) return `${tx('Неактивная кнопка')} (${target.slice(9)})`;
  return target;
}

export const FUNNEL_LABELS: Record<string, string> = {
  registered: tx('Регистрация'),
  onboarded: tx('Прошли онбординг'),
  firstClient: tx('Первый клиент'),
  firstSession: tx('Первая сессия'),
  paid: tx('Оплатили'),
};

export function formatDuration(ms: number): string {
  if (!ms) return '0';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} ${tx('с')}`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} ${tx('мин')}`;
  return `${Math.floor(m / 60)} ${tx('ч')} ${m % 60} ${tx('мин')}`;
}

export const pct = (x: number | null | undefined): string =>
  x == null ? '—' : `${Math.round(x * 1000) / 10}%`;
