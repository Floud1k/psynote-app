import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Navigate, useParams, type RouteObject } from 'react-router';
import { Skeleton } from '@/shared/ui';

/** Psychologist-facing screens (admin routes live in routes.ts / router.tsx). */
const load = (factory: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(factory);
  return (
    <Suspense fallback={<Skeleton className="rounded-card h-[40rem]" />}>
      <C />
    </Suspense>
  );
};
const named = <K extends string>(factory: () => Promise<Record<K, ComponentType>>, name: K) =>
  load(() => factory().then((m) => ({ default: m[name] })));

const Placeholder = lazy(() => import('@/pages/placeholder/PlaceholderPage'));

function CalendarDateRedirect(): ReactNode {
  const { date } = useParams();
  return <Navigate to={`/calendar?date=${date ?? ''}`} replace />;
}

export const APP_ROUTES: RouteObject[] = [
  { path: '/today', element: load(() => import('@/pages/today/TodayPage')) },
  { path: '/clients', element: load(() => import('@/pages/clients/ClientsPage')) },
  { path: '/clients/new', element: <Navigate to="/clients" replace /> },
  { path: '/clients/:id/*', element: load(() => import('@/pages/clients/ClientPage')) },
  { path: '/sessions/new', element: load(() => import('@/pages/sessions/BookSessionPage')) },
  { path: '/sessions/:id/reschedule', element: load(() => import('@/pages/sessions/ReschedulePage')) },
  { path: '/sessions/:id', element: load(() => import('@/pages/sessions/SessionPage')) },
  { path: '/calendar', element: load(() => import('@/pages/calendar/CalendarPage')) },
  { path: '/calendar/:date', element: <CalendarDateRedirect /> },
  { path: '/money/*', element: load(() => import('@/pages/money/MoneyPage')) },
  { path: '/time/*', element: load(() => import('@/pages/time/TimePage')) },
  {
    path: '/techniques/*',
    element: (
      <Suspense fallback={null}>
        <Placeholder title="Техники" />
      </Suspense>
    ),
  },
  { path: '/diary', element: named(() => import('@/pages/diary/DiaryPage'), 'DiaryPage') },
  { path: '/diary/crisis-plan', element: named(() => import('@/pages/diary/DiaryPage'), 'CrisisPlanPage') },
  { path: '/home', element: named(() => import('@/pages/home/HomePage'), 'HomePage') },
  { path: '/home/stats', element: named(() => import('@/pages/home/HomePage'), 'HomeStatsPage') },
  { path: '/settings/*', element: load(() => import('@/pages/settings/SettingsPage')) },
];
