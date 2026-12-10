import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useSettings } from '@/entities/settings/api';
import { setDisplayCurrency } from '@/shared/lib/money';
import { useAuth } from '@/shared/auth/AuthContext';
import { useSection } from '@/shared/theme/section';
import { useThemeSync } from '@/shared/theme/useThemeSync';
import { useClaimPendingReferral } from '@/entities/billing/referral';
import { ScrollArea, cn, useMediaQuery } from '@/shared/ui';
import { installRipple } from '@/shared/fx/motion';
import { NewYearSnow } from '@/shared/fx/newYearEgg';

installRipple();
import { ImpersonationBanner, SubscriptionBanner } from './Banners';
import { InstallBanner, InstallHelpHost } from '@/widgets/install/Install';
import { MobileNav } from './MobileNav';
import { Railbar } from './Railbar';
import { activeItem, visibleMenu } from './menu';
import { useSwipeNav, type SwipeDirection } from './useSwipeNav';
import { tx } from '@/shared/i18n';

/**
 * App shell: a glass icon rail on the left (always visible, names as tooltips; admin sections behind
 * one icon). On phones — a bottom bar. Surfaces are tinted with the current section's colour.
 */
export function AppLayout(): ReactNode {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const { data: settings } = useSettings();
  // Money everywhere is shown in the user's currency (formatMoney reads it).
  setDisplayCurrency(settings?.currency);
  const narrow = useMediaQuery('(max-width: 767.98px)');
  useThemeSync();
  useClaimPendingReferral();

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

  // Phones: swipe between the bottom-bar sections; the new page slides in from that side.
  const mainRef = useRef<HTMLElement>(null);
  const primary = app.filter((i) => i.primary);
  const [slide, setSlide] = useState<{ dir: SwipeDirection; to: string } | null>(null);
  useSwipeNav(
    mainRef,
    primary.map((i) => i.to),
    primary.findIndex((i) => i.key === active?.key),
    (dir, to) => setSlide({ dir, to: to.split('/')[1] ?? '' }),
    narrow,
  );
  const sectionKey = pathname.split('/')[1] ?? '';
  // The direction applies to the page the swipe led to only.
  const pageAnim = slide && slide.to === sectionKey ? `md-slide-${slide.dir}` : 'md-page-in';

  return (
    <div className="relative isolate flex h-dvh gap-2 px-4 pt-4 md:gap-5 md:py-4 md:pr-3 md:pl-4">
      <div aria-hidden className="app-backdrop" />
      <NewYearSnow />
      {narrow ? (
        <MobileNav app={app} admin={admin} activeKey={active?.key} />
      ) : (
        // Icons only; the name shows as a small tooltip next to the icon (no panel sliding over the page).
        <div className="relative z-[45] flex shrink-0">
          <nav
            aria-label={tx('Навигация')}
            className="bg-glass rounded-glass shadow-glass flex min-w-0 backdrop-blur-xl backdrop-saturate-180"
          >
            <Railbar app={app} admin={admin} activeKey={active?.key} />
          </nav>
        </div>
      )}

      <InstallHelpHost />
      {/* overflow-x-clip: a page being swiped away must not make the screen scroll sideways. */}
      <main ref={mainRef} className="min-w-0 flex-1 overflow-x-clip md:min-h-0">
        <ScrollArea
          className="h-full"
          viewportClassName={cn('pt-3 md:px-1 [&>div>*]:mx-auto', narrow ? 'pb-32' : 'pb-6')}
        >
          <div className="flex w-full max-w-6xl flex-col gap-3">
            <ImpersonationBanner />
            <SubscriptionBanner />
            {sectionKey === 'today' ? <InstallBanner /> : null}
            {/* Material "fade through" when the section changes; tabs inside a page don't re-animate. */}
            <div key={sectionKey} data-swipe-page className={cn(pageAnim, 'flex flex-col gap-3')}>
              <Outlet />
            </div>
          </div>
        </ScrollArea>
      </main>
    </div>
  );
}
