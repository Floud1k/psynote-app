import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { LogOut, Menu as MenuIcon, X } from 'lucide-react';
import { useAuth } from '@/shared/auth/AuthContext';
import { Avatar, cn } from '@/shared/ui';
import { ThemeSwitch } from './AccountMenu';
import { LanguageSelect } from './LanguageSelect';
import type { MenuItem } from './menu';
import { sectionVar } from './railStyles';
import { InstallMenuItem } from '@/widgets/install/Install';
import { tx } from '@/shared/i18n';

/**
 * Phone navigation: a glass bottom bar with the main sections and "Ещё", which slides up a sheet
 * with the other sections, the theme switch and sign-out.
 */
export function MobileNav({
  app,
  admin,
  activeKey,
}: {
  app: MenuItem[];
  admin: MenuItem[];
  activeKey: string | undefined;
}): ReactNode {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const primary = app.filter((i) => i.primary);
  const row =
    'rounded-well text-item text-ink flex min-h-11 w-full items-center gap-3 px-3 text-left font-medium hover:bg-glass-fill';

  return (
    <>
      <div
        aria-hidden
        onClick={() => setOpen(false)}
        className={cn(
          'bg-overlay fixed inset-0 z-[44] transition-opacity duration-300 ease-out',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label={tx('Меню')}
        className={cn(
          'bg-glass-thick rounded-t-glass shadow-glass fixed inset-x-0 bottom-0 z-[45] max-h-[85dvh] overflow-y-auto px-3 pt-3 pb-24 backdrop-blur-xl',
          // Compositor-only motion with Material easing: decelerate in, accelerate out.
          'transform-gpu will-change-transform transition-[translate,visibility]',
          open
            ? 'visible translate-y-0 duration-[380ms] ease-[cubic-bezier(0.05,0.7,0.1,1)]'
            : 'invisible translate-y-full duration-[220ms] ease-[cubic-bezier(0.3,0,0.8,0.15)]',
        )}
      >
        <div className="flex items-center gap-3 px-2 pb-3">
          <Avatar name={user?.name || '?'} className="size-10" />
          <div className="min-w-0 flex-1">
            <p className="text-title truncate font-semibold">{user?.name}</p>
            <p className="text-meta text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>
        <ul className="flex flex-col gap-0.5">
          {/* The bottom bar already shows the primary sections. */}
          {[...app.filter((i) => !i.primary), ...admin].map((i) => (
            <li key={i.key}>
              <Link
                to={i.to}
                data-track={`nav.menu.${i.key}`}
                style={sectionVar(i.section)}
                aria-current={i.key === activeKey ? 'page' : undefined}
                className={cn(row, i.key === activeKey && 'bg-paper shadow-seg')}
              >
                <i.icon className="size-5 text-(--section)" aria-hidden />
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
        <InstallMenuItem className={cn(row, 'mt-1')} />
        <div className="mt-3 flex items-center gap-2 px-1">
          <ThemeSwitch compact />
          <LanguageSelect compact />
        </div>
        <button
          type="button"
          data-track="nav.logout"
          className={cn(row, 'text-bad mt-2')}
          onClick={() => void logout()}
        >
          <LogOut className="size-5" aria-hidden /> {tx('Выйти')}
        </button>
      </div>

      <nav
        aria-label={tx('Разделы')}
        className="bg-glass-thick rounded-glass shadow-glass fixed inset-x-3 bottom-[max(0.5rem,calc(env(safe-area-inset-bottom)-0.5rem))] z-[46] flex items-center justify-around px-1.5 py-1.5 backdrop-blur-xl backdrop-saturate-180"
      >
        {primary.map((i) => {
          const active = i.key === activeKey;
          return (
            <Link
              key={i.key}
              to={i.to}
              data-track={`nav.bar.${i.key}`}
              style={sectionVar(i.section)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'text-caption flex min-w-14 flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 font-medium transition-colors',
                active ? 'text-(--section) bg-ink/6' : 'text-muted-foreground',
              )}
            >
              <i.icon className="size-5" aria-hidden />
              {i.label}
            </Link>
          );
        })}
        <button
          type="button"
          data-track="nav.bar.more"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
          className="text-caption text-muted-foreground flex min-w-14 flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 font-medium"
        >
          {open ? <X className="size-5" aria-hidden /> : <MenuIcon className="size-5" aria-hidden />}
          {tx('Ещё')}
        </button>
      </nav>
    </>
  );
}
