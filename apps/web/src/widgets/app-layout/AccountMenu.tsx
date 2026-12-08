import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { LogOut, Monitor, Moon, Settings, Sun } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { THEMES, useTheme, type Theme } from '@/shared/theme/theme';
import {
  Avatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  cn,
} from '@/shared/ui';
import { RailButton } from './RailButton';
import { RAIL_BUTTON } from './railStyles';

export const THEME_LABEL: Record<Theme, string> = { system: 'Как в системе', light: 'Светлая', dark: 'Тёмная' };
export const THEME_ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/** Theme picker as three round toggles (used in the account menu and on the phone). */
export function ThemeSwitch({ className }: { className?: string }): ReactNode {
  const { theme, setTheme } = useTheme();
  return (
    <div role="radiogroup" aria-label="Тема" className={cn('bg-paper-sunk flex gap-1 rounded-full p-1', className)}>
      {THEMES.map((t) => {
        const Icon = THEME_ICON[t];
        return (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={theme === t}
            aria-label={THEME_LABEL[t]}
            title={THEME_LABEL[t]}
            onClick={() => setTheme(t)}
            className={cn(
              'grid h-8 flex-1 place-items-center rounded-full transition-colors',
              theme === t ? 'bg-paper shadow-seg text-ink' : 'text-muted-foreground hover:text-ink',
            )}
          >
            <Icon className="size-4" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

export function AccountMenu(): ReactNode {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const name = user?.name ?? '';

  return (
    <DropdownMenu>
      <RailButton label={name || 'Аккаунт'} asChild>
        <DropdownMenuTrigger className={cn(RAIL_BUTTON, 'hover:bg-glass-fill')}>
          <Avatar name={name || '?'} className="size-8" />
        </DropdownMenuTrigger>
      </RailButton>
      <DropdownMenuContent side="right" align="end" sideOffset={12} className="w-64">
        <DropdownMenuLabel className="flex flex-col gap-0.5 px-2.5 py-2">
          <span className="text-title truncate font-semibold">{name}</span>
          <span className="text-meta text-muted-foreground truncate font-normal">{user?.email}</span>
        </DropdownMenuLabel>
        <div className="px-1.5 pb-1.5">
          <ThemeSwitch />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/settings')}>
          <Settings className="size-4" aria-hidden /> Настройки
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void logout()} className="text-bad">
          <LogOut className="size-4" aria-hidden /> Выйти
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
