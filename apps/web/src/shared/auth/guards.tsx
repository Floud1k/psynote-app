import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { FullPageSpin } from '@/shared/ui';
import { useAuth } from './AuthContext';

/** Only signed-in users; guests go to /login and come back after signing in. */
export function RequireAuth(): ReactNode {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpin />;
  if (status === 'anonymous') {
    const back = location.pathname + location.search;
    return (
      <Navigate to={`/login${back && back !== '/' ? `?next=${encodeURIComponent(back)}` : ''}`} replace />
    );
  }
  return <Outlet />;
}

/** Administrators only (and not while viewing someone else's account). */
export function RequireAdmin(): ReactNode {
  const { user } = useAuth();
  if (!user || user.role !== 'admin' || user.impersonatedBy) return <Navigate to="/today" replace />;
  return <Outlet />;
}

/** Login/register pages: an already signed-in user goes straight to the app. */
export function RedirectIfAuthed(): ReactNode {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpin />;
  if (status === 'authenticated') {
    const next = new URLSearchParams(location.search).get('next');
    return <Navigate to={next && next.startsWith('/') && !next.startsWith('//') ? next : '/today'} replace />;
  }
  return <Outlet />;
}
