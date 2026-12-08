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
  Select,
  cn,
} from '@/shared/ui';
import { RailButton } from './RailButton';
import { RAIL_BUTTON } from './railStyles';
import { tx } from '@/shared/i18n';

export const THEME_LABEL: Record<Theme, string> = {
  system: tx('Как в системе'),
  light: tx('Светлая'),
  dark: tx('Тёмная'),
  graphite: tx('Графит'),
};
export const THEME_ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/** Background and accent of the palette themes, for their swatches. */
export const THEME_SWATCH: Record<(typeof PALETTE_THEMES)[number], [string, string]> = {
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

/** Icon of a theme in pickers: the mode icon, or the swatch for a palette theme. */
export function ThemeMark({ theme }: { theme: Theme }): ReactNode {
  const Icon = theme in THEME_ICON ? THEME_ICON[theme as keyof typeof THEME_ICON] : null;
  return Icon ? <Icon className="size-4" aria-hidden /> : <ThemeSwatch theme={theme} />;
}

/** Theme picker as a drop-down, like the language one (account menu and the phone menu). */
export function ThemeSwitch({ compact, className }: { compact?: boolean; className?: string }): ReactNode {
  const { theme, setTheme } = useTheme();
  return (
    <Select<Theme>
      title={tx('Тема')}
      value={theme}
      onValueChange={setTheme}
      options={THEMES.map((t) => ({ value: t, label: THEME_LABEL[t], leading: <ThemeMark theme={t} /> }))}
      className={cn(compact && 'bg-paper shadow-paper h-9 w-auto rounded-full pl-3', className)}
      {...(compact ? { align: 'end' as const } : {})}
    />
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
          <ThemeSwitch className="h-9" />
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
