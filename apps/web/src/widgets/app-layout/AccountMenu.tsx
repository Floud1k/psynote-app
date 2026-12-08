import type { ReactNode } from 'react';
import { LanguageSelect } from './LanguageSelect';
import { useNavigate } from 'react-router';
import { LogOut, Monitor, Moon, Settings, Sun } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { THEMES, useTheme, type PALETTE_THEMES, type Theme } from '@/shared/theme/theme';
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
import { tx } from '@/shared/i18n';

export const THEME_LABEL: Record<Theme, string> = {
  system: tx('Как в системе'),
  light: tx('Светлая'),
  dark: tx('Тёмная'),
  mint: tx('Мята'),
  cream: tx('Крем'),
  sea: tx('Море'),
  graphite: tx('Графит'),
};
export const THEME_ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/** Background and accent of the palette themes, for their swatches. */
export const THEME_SWATCH: Record<(typeof PALETTE_THEMES)[number], [string, string]> = {
  mint: ['#e9f1ec', '#2e6b5a'],
  cream: ['#f6f1e9', '#1f4d45'],
  sea: ['#e8eef6', '#23456e'],
  graphite: ['#111316', '#e4c07a'],
};

/** A round swatch: the theme's background with its accent in the lower half. */
export function ThemeSwatch({ theme, className }: { theme: Theme; className?: string }): ReactNode {
  const sw = (THEME_SWATCH as Partial<Record<Theme, [string, string]>>)[theme];
  if (!sw) return null;
  return (
    <span
      aria-hidden
      className={cn('ring-line inline-block size-4 shrink-0 rounded-full ring-1', className)}
      style={{ background: `linear-gradient(180deg, ${sw[0]} 50%, ${sw[1]} 50%)` }}
    />
  );
}

/** Theme picker as round toggles (used in the account menu and on the phone). */
export function ThemeSwitch({ className }: { className?: string }): ReactNode {
  const { theme, setTheme } = useTheme();
  return (
    <div
      role="radiogroup"
      aria-label={tx('Тема')}
      className={cn('bg-paper-sunk flex gap-1 rounded-full p-1', className)}
    >
      {THEMES.map((t) => {
        const Icon = t in THEME_ICON ? THEME_ICON[t as keyof typeof THEME_ICON] : null;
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
            {Icon ? <Icon className="size-4" aria-hidden /> : <ThemeSwatch theme={t} />}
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
      <RailButton label={name || tx('Аккаунт')} asChild>
        <DropdownMenuTrigger className={cn(RAIL_BUTTON, 'hover:bg-glass-fill')}>
          <Avatar name={name || '?'} className="size-8" />
        </DropdownMenuTrigger>
      </RailButton>
      <DropdownMenuContent side="right" align="end" sideOffset={12} className="w-64">
        <DropdownMenuLabel className="flex flex-col gap-0.5 px-2.5 py-2">
          <span className="text-title truncate font-semibold">{name}</span>
          <span className="text-meta text-muted-foreground truncate font-normal">{user?.email}</span>
        </DropdownMenuLabel>
        <div className="flex flex-col gap-1.5 px-1.5 pb-1.5">
          <ThemeSwitch />
          <LanguageSelect className="h-9" />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/settings')}>
          <Settings className="size-4" aria-hidden /> {tx('Настройки')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void logout()} className="text-bad">
          <LogOut className="size-4" aria-hidden /> {tx('Выйти')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
