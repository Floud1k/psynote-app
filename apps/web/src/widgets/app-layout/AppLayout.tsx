import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useSettings } from '@/entities/settings/api';
import { setDisplayCurrency } from '@/shared/lib/money';
import { useAuth } from '@/shared/auth/AuthContext';
import { useSection } from '@/shared/theme/section';
import { useThemeSync } from '@/shared/theme/useThemeSync';
import { ScrollArea, cn, useMediaQuery } from '@/shared/ui';
import { Snowfall } from '@/shared/fx/Snowfall';
import { installRipple } from '@/shared/fx/motion';

installRipple();
import { ImpersonationBanner, SubscriptionBanner } from './Banners';
import { MenuPanel } from './MenuPanel';
import { MobileNav } from './MobileNav';
import { Railbar } from './Railbar';
import { activeItem, visibleMenu } from './menu';
import { tx } from '@/shared/i18n';

const OPEN_DELAY_MS = 120;
const CLOSE_DELAY_MS = 220;

/**
 * App shell: a glass icon rail on the left (always visible); hovering it slides out a labelled panel
 * over the page. On phones — a bottom bar. Surfaces are tinted with the current section's colour.
 */
export function AppLayout(): ReactNode {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { data: settings } = useSettings();
  // Money everywhere is shown in the user's currency (formatMoney reads it).
  setDisplayCurrency(settings?.currency);
  const narrow = useMediaQuery('(max-width: 767.98px)');
  useThemeSync();

  const { app, admin } = useMemo(
    () =>
      visibleMenu({
        role: user?.role,
        homeMode: settings?.homeMode ?? false,
        impersonating: Boolean(user?.impersonatedBy),
      }),
    [user?.role, user?.impersonatedBy, settings?.homeMode],
  );
  const active = activeItem(pathname, [...app, ...admin]);
  useSection(active?.section);

  // The panel closes on navigation: it is "open for this path" only.
  const [expandedAt, setExpandedAt] = useState<string | null>(null);
  const expanded = expandedAt === pathname;
  const setExpanded = (open: boolean) => setExpandedAt(open ? pathname : null);
  const timer = useRef<number | undefined>(undefined);
  const schedule = (open: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setExpanded(open), open ? OPEN_DELAY_MS : CLOSE_DELAY_MS);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div className="relative isolate flex h-dvh gap-2 px-4 pt-4 md:gap-5 md:py-4 md:pr-3 md:pl-4">
      <div aria-hidden className="app-backdrop" />
      <Snowfall className="pointer-events-none fixed inset-0 -z-[1]" />
      {narrow ? (
        <MobileNav app={app} admin={admin} activeKey={active?.key} />
      ) : (
        <div
          className="relative z-[45] flex shrink-0"
          onPointerEnter={(e) => e.pointerType === 'mouse' && schedule(true)}
          onPointerLeave={() => schedule(false)}
          onKeyDown={(e) => e.key === 'Escape' && setExpanded(false)}
        >
          <nav
            aria-label={tx('Навигация')}
            className="bg-glass rounded-glass shadow-glass flex min-w-0 backdrop-blur-xl backdrop-saturate-180"
          >
            <Railbar app={app} admin={admin} activeKey={active?.key} expanded={expanded} />
          </nav>
          <div
            className={cn(
              'absolute inset-y-0 left-full pl-2 transition-[translate,opacity,visibility] duration-200 ease-out motion-reduce:transition-none',
              expanded
                ? 'visible translate-x-0 opacity-100'
                : 'pointer-events-none invisible -translate-x-2 opacity-0',
            )}
          >
            <div className="bg-glass rounded-glass shadow-glass h-full overflow-hidden backdrop-blur-2xl backdrop-saturate-180">
              <MenuPanel
                app={app}
                admin={admin}
                activeKey={active?.key}
                onNavigate={() => setExpanded(false)}
              />
            </div>
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 md:min-h-0">
        <ScrollArea
          className="h-full"
          viewportClassName={cn('pt-3 md:px-1 [&>div>*]:mx-auto', narrow ? 'pb-32' : 'pb-6')}
        >
          <div className="flex w-full max-w-6xl flex-col gap-3">
            <ImpersonationBanner />
            <SubscriptionBanner />
            {/* Material "fade through" when the section changes; tabs inside a page don't re-animate. */}
            <div key={pathname.split('/')[1] ?? ''} className="md-page-in flex flex-col gap-3">
              <Outlet />
            </div>
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}
