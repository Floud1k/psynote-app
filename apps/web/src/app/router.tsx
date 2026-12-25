import { DelayedSkeleton } from '@/shared/fx/motion';
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { RedirectIfAuthed, RequireAdmin, RequireAuth } from '@/shared/auth/guards';
import { OnboardingGate } from '@/shared/auth/gates';
import { AppLayout } from '@/widgets/app-layout/AppLayout';
import { NotFoundPage } from '@/pages/errors/NotFoundPage';
import { adminRoutes } from '@/pages/admin/routes';
import { ADMIN_SCREENS, type APP_SCREENS } from './routes';
import { APP_ROUTES } from './app-routes';

const LoginPage = lazy(() => import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() =>
  import('@/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const PlaceholderPage = lazy(() => import('@/pages/placeholder/PlaceholderPage'));
const PrivacyPage = lazy(() => import('@/pages/legal/LegalPage').then((m) => ({ default: m.PrivacyPage })));
const WelcomePage = lazy(() => import('@/pages/onboarding/WelcomePage'));
const CheckoutPage = lazy(() => import('@/pages/checkout/CheckoutPage'));
const TermsPage = lazy(() => import('@/pages/legal/LegalPage').then((m) => ({ default: m.TermsPage })));
const RefundPage = lazy(() => import('@/pages/legal/LegalPage').then((m) => ({ default: m.RefundPage })));
const StartPage = lazy(() => import('@/pages/auth/StartPage').then((m) => ({ default: m.StartPage })));
const GuidePage = lazy(() => import('@/pages/guide/GuidePage').then((m) => ({ default: m.GuidePage })));
const PricingPage = lazy(() =>
  import('@/pages/legal/PricingPage').then((m) => ({ default: m.PricingPage })),
);

/** Lazy screen with the page skeleton as fallback. */
function page(node: ReactNode): ReactNode {
  return <Suspense fallback={<DelayedSkeleton />}>{node}</Suspense>;
}

const screens = (list: typeof APP_SCREENS): RouteObject[] =>
  list.map((s) => ({
    path: s.path,
    element: page(<PlaceholderPage title={s.title} {...(s.crumbs ? { crumbs: s.crumbs } : {})} />),
  }));

export const routes: RouteObject[] = [
  // Public documents: open for guests and signed-in users alike.
  {
    path: '/privacy',
    element: (
      <Suspense fallback={null}>
        <PrivacyPage />
      </Suspense>
    ),
  },
  {
    path: '/terms',
    element: (
      <Suspense fallback={null}>
        <TermsPage />
      </Suspense>
    ),
  },
  {
    path: '/refund',
    element: (
      <Suspense fallback={null}>
        <RefundPage />
      </Suspense>
    ),
  },
  {
    path: '/pricing',
    element: (
      <Suspense fallback={null}>
        <PricingPage />
      </Suspense>
    ),
  },
  {
    // Public guide to the records the 2026 Polish act requires (search traffic, links in groups).
    path: '/dokumentacja-psychologiczna',
    element: (
      <Suspense fallback={null}>
        <GuidePage />
      </Suspense>
    ),
  },
  {
    // Old invitation links: the ordinary sign-up (signed-in visitors go on to the app from there).
    path: '/start',
    element: (
      <Suspense fallback={null}>
        <StartPage />
      </Suspense>
    ),
  },
  {
    element: <RedirectIfAuthed />,
    children: [
      {
        path: '/login',
        element: (
          <Suspense fallback={null}>
            <LoginPage />
          </Suspense>
        ),
      },
      {
        path: '/register',
        element: (
          <Suspense fallback={null}>
            <RegisterPage />
          </Suspense>
        ),
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        path: '/checkout',
        element: (
          <Suspense fallback={null}>
            <CheckoutPage />
          </Suspense>
        ),
      },
      {
        path: '/welcome',
        element: (
          <Suspense fallback={null}>
            <WelcomePage />
          </Suspense>
        ),
      },
      {
        element: <OnboardingGate />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { index: true, element: <Navigate to="/today" replace /> },
              ...APP_ROUTES,
              {
                element: <RequireAdmin />,
                children: [
                  { path: '/admin', element: <Navigate to="/admin/users" replace /> },
                  ...adminRoutes,
                  ...screens(ADMIN_SCREENS),
                ],
              },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
