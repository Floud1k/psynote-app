import { DelayedSkeleton } from '@/shared/fx/motion';
import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, type RouteObject } from 'react-router';

const UsersPage = lazy(() => import('./users/UsersPage'));
const UserCardPage = lazy(() => import('./users/UserCardPage'));
const PlansPage = lazy(() => import('./plans/PlansPage'));
const TechniquesPage = lazy(() => import('./catalog/TechniquesPage'));
const TechniqueFormPage = lazy(() => import('./catalog/TechniqueFormPage'));
const VocabularyPage = lazy(() => import('./catalog/VocabularyPage'));
const SearchLabPage = lazy(() => import('./catalog/SearchLabPage'));
const StatsPage = lazy(() => import('./stats/StatsPage'));
const AuditPage = lazy(() => import('./audit/AuditPage'));
const AnalyticsPage = lazy(() => import('./analytics/AnalyticsPage'));

const page = (node: ReactNode) => <Suspense fallback={<DelayedSkeleton />}>{node}</Suspense>;

/** Admin screens (rendered inside RequireAdmin + AppLayout). */
export const adminRoutes: RouteObject[] = [
  { path: '/admin/users', element: page(<UsersPage />) },
  { path: '/admin/users/:id/*', element: page(<UserCardPage />) },
  { path: '/admin/plans', element: page(<PlansPage />) },
  { path: '/admin/catalog', element: <Navigate to="/admin/catalog/techniques" replace /> },
  { path: '/admin/catalog/techniques', element: page(<TechniquesPage />) },
  { path: '/admin/catalog/techniques/new', element: page(<TechniqueFormPage />) },
  { path: '/admin/catalog/techniques/:id', element: page(<TechniqueFormPage />) },
  { path: '/admin/catalog/vocabulary', element: page(<VocabularyPage />) },
  { path: '/admin/catalog/search-lab', element: page(<SearchLabPage />) },
  { path: '/admin/stats', element: page(<StatsPage />) },
  { path: '/admin/audit', element: page(<AuditPage />) },
  { path: '/admin/analytics', element: <Navigate to="/admin/analytics/overview" replace /> },
  { path: '/admin/analytics/:tab', element: page(<AnalyticsPage />) },
];
