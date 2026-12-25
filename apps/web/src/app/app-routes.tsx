import { DelayedSkeleton } from '@/shared/fx/motion';
import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Navigate, useParams, type RouteObject } from 'react-router';

/** Psychologist-facing screens (admin routes live in routes.ts / router.tsx). */
const load = (factory: () => Promise<{ default: ComponentType }>) => {
  const C = lazy(factory);
  return (
    <Suspense fallback={<DelayedSkeleton />}>
      <C />
    </Suspense>
  );
};
const named = <K extends string>(factory: () => Promise<Record<K, ComponentType>>, name: K) =>
  load(() => factory().then((m) => ({ default: m[name] })));

function CalendarDateRedirect(): ReactNode {
  const { date } = useParams();
  return <Navigate to={`/calendar?date=${date ?? ''}`} replace />;
}

export const APP_ROUTES: RouteObject[] = [
  { path: '/today', element: load(() => import('@/pages/today/TodayPage')) },
  { path: '/clients', element: load(() => import('@/pages/clients/ClientsPage')) },
  { path: '/clients/new', element: <Navigate to="/clients" replace /> },
  { path: '/clients/:id/documentation', element: load(() => import('@/pages/clients/DocumentationPage')) },
  { path: '/clients/:id/*', element: load(() => import('@/pages/clients/ClientPage')) },
  { path: '/sessions/new', element: load(() => import('@/pages/sessions/BookSessionPage')) },
  { path: '/sessions/:id/reschedule', element: load(() => import('@/pages/sessions/ReschedulePage')) },
  { path: '/sessions/:id', element: load(() => import('@/pages/sessions/SessionPage')) },
  { path: '/calendar', element: load(() => import('@/pages/calendar/CalendarPage')) },
  { path: '/calendar/:date', element: <CalendarDateRedirect /> },
  { path: '/money/*', element: load(() => import('@/pages/money/MoneyPage')) },
  { path: '/time/*', element: load(() => import('@/pages/time/TimePage')) },
  { path: '/techniques', element: load(() => import('@/pages/techniques/TechniquesSearchPage')) },
  {
    path: '/techniques/favorites',
    element: named(() => import('@/pages/techniques/TechniqueCollectionsPage'), 'FavoritesPage'),
  },
  {
    path: '/techniques/mine',
    element: named(() => import('@/pages/techniques/TechniqueCollectionsPage'), 'MinePage'),
  },
  {
    path: '/techniques/notes',
    element: named(() => import('@/pages/techniques/TechniqueCollectionsPage'), 'NotesPage'),
  },
  {
    path: '/techniques/modalities',
    element: named(() => import('@/pages/techniques/TechniqueCollectionsPage'), 'ModalitiesPage'),
  },
  {
    path: '/techniques/modalities/:key',
    element: named(() => import('@/pages/techniques/TechniqueCollectionsPage'), 'ModalityPage'),
  },
  {
    path: '/techniques/new',
    element: named(() => import('@/pages/techniques/TechniqueEditPage'), 'NewTechniquePage'),
  },
  {
    path: '/techniques/:slug/edit',
    element: named(() => import('@/pages/techniques/TechniqueEditPage'), 'EditTechniquePage'),
  },
  { path: '/techniques/:slug', element: load(() => import('@/pages/techniques/TechniquePage')) },
  { path: '/diary', element: named(() => import('@/pages/diary/DiaryPage'), 'DiaryPage') },
  { path: '/diary/crisis-plan', element: named(() => import('@/pages/diary/DiaryPage'), 'CrisisPlanPage') },
  { path: '/home', element: named(() => import('@/pages/home/HomePage'), 'HomePage') },
  { path: '/home/stats', element: named(() => import('@/pages/home/HomePage'), 'HomeStatsPage') },
  { path: '/settings/*', element: load(() => import('@/pages/settings/SettingsPage')) },
];
