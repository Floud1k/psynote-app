import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { RedirectIfAuthed, RequireAdmin, RequireAuth } from '@/shared/auth/guards';
import { Skeleton } from '@/shared/ui';
import { AppLayout } from '@/widgets/app-layout/AppLayout';
import { NotFoundPage } from '@/pages/errors/NotFoundPage';
import { adminRoutes } from '@/pages/admin/routes';
import { ADMIN_SCREENS, type APP_SCREENS } from './routes';
import { APP_ROUTES } from './app-routes';

const LoginPage = lazy(() => import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const PlaceholderPage = lazy(() => import('@/pages/placeholder/PlaceholderPage'));

/** Lazy screen with the page skeleton as fallback. */
function page(node: ReactNode): ReactNode {
  return <Suspense fallback={<Skeleton className="rounded-card h-[40rem]" />}>{node}</Suspense>;
}

const screens = (list: typeof APP_SCREENS): RouteObject[] =>
  list.map((s) => ({ path: s.path, element: page(<PlaceholderPage title={s.title} {...(s.crumbs ? { crumbs: s.crumbs } : {})} />) }));

export const routes: RouteObject[] = [
  {
    element: <RedirectIfAuthed />,
    children: [
      { path: '/login', element: <Suspense fallback={null}><LoginPage /></Suspense> },
      { path: '/register', element: <Suspense fallback={null}><RegisterPage /></Suspense> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <Navigate to="/today" replace /> },
          ...APP_ROUTES,
          { element: <RequireAdmin />, children: [{ path: '/admin', element: <Navigate to="/admin/users" replace /> }, ...adminRoutes, ...screens(ADMIN_SCREENS)] },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
