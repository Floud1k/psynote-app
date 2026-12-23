import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';

/**
 * Old invitation links (`/start?utm_…&lang=uk`), from when sign-up began with a payment: now every
 * account starts with a free trial, so this is the ordinary sign-up. The query string goes along,
 * so the UTM tags and the language of the link still count.
 */
export function StartPage(): ReactNode {
  const location = useLocation();
  return <Navigate to={`/register${location.search}`} replace />;
}
