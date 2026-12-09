import type { LucideIcon } from 'lucide-react';
import {
  BookOpenText,
  CalendarDays,
  ChartColumn,
  ChartLine,
  ClipboardList,
  CreditCard,
  House,
  Library,
  NotebookPen,
  Settings,
  Sparkles,
  Timer,
  Users,
  UsersRound,
  Wallet,
} from 'lucide-react';
import type { SectionId } from '@/shared/theme/section';
import { tx } from '@/shared/i18n';

export interface MenuItem {
  key: string;
  label: string;
  to: string;
  icon: LucideIcon;
  section: SectionId;
  /** Shown in the phone bottom bar. */
  primary?: boolean;
}

export interface MenuContext {
  role: 'user' | 'admin' | undefined;
  homeMode: boolean;
  impersonating: boolean;
}

export const APP_MENU: MenuItem[] = [
  { key: 'today', label: tx('Сегодня'), to: '/today', icon: Sparkles, section: 'today', primary: true },
  { key: 'clients', label: tx('Клиенты'), to: '/clients', icon: Users, section: 'clients', primary: true },
  {
    key: 'calendar',
    label: tx('Календарь'),
    to: '/calendar',
    icon: CalendarDays,
    section: 'calendar',
    primary: true,
  },
  { key: 'money', label: tx('Деньги'), to: '/money', icon: Wallet, section: 'money' },
  { key: 'time', label: tx('Время'), to: '/time', icon: Timer, section: 'time' },
  {
    key: 'techniques',
    label: tx('Техники'),
    to: '/techniques',
    icon: BookOpenText,
    section: 'techniques',
    primary: true,
  },
  { key: 'diary', label: tx('Дневник'), to: '/diary', icon: NotebookPen, section: 'diary' },
  { key: 'home', label: tx('Дом'), to: '/home', icon: House, section: 'home' },
  { key: 'settings', label: tx('Настройки'), to: '/settings', icon: Settings, section: 'settings' },
];

export const ADMIN_MENU: MenuItem[] = [
  { key: 'admin-users', label: tx('Пользователи'), to: '/admin/users', icon: UsersRound, section: 'admin' },
  { key: 'admin-plans', label: tx('Тарифы'), to: '/admin/plans', icon: CreditCard, section: 'admin' },
  {
    key: 'admin-catalog',
    label: tx('Каталог техник'),
    to: '/admin/catalog/techniques',
    icon: Library,
    section: 'admin',
  },
  { key: 'admin-stats', label: tx('Статистика'), to: '/admin/stats', icon: ChartColumn, section: 'admin' },
  {
    key: 'admin-analytics',
    label: tx('Аналитика'),
    to: '/admin/analytics/overview',
    icon: ChartLine,
    section: 'admin',
  },
  { key: 'admin-audit', label: tx('Аудит'), to: '/admin/audit', icon: ClipboardList, section: 'admin' },
];

/** Menu for this user: "Дом" only in home mode, admin items only for (non-impersonating) admins. */
export function visibleMenu(ctx: MenuContext): { app: MenuItem[]; admin: MenuItem[] } {
  return {
    app: APP_MENU.filter((i) => i.key !== 'home' || ctx.homeMode),
    admin: ctx.role === 'admin' && !ctx.impersonating ? ADMIN_MENU : [],
  };
}

/** Menu item for the current path (longest matching prefix). */
export function activeItem(pathname: string, items: readonly MenuItem[]): MenuItem | undefined {
  return items
    .filter((i) => {
      const base =
        i.key === 'admin-catalog'
          ? '/admin/catalog'
          : i.key === 'admin-analytics'
            ? '/admin/analytics'
            : i.to;
      return pathname === base || pathname.startsWith(base + '/');
    })
    .sort((a, b) => b.to.length - a.to.length)[0];
}
