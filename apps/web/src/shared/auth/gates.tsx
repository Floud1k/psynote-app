import { useState, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { LEGAL_VERSION } from '@psynote/contracts';
import { useSettings } from '@/entities/settings/api';
import { api } from '@/shared/api/client';
import { errorMessage } from '@/shared/api/errors';
import { tx } from '@/shared/i18n';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  FullPageSpin,
  toast,
} from '@/shared/ui';
import { useAuth } from './AuthContext';

/** Paths a not-yet-onboarded psychologist may open. */
const FREE = ['/welcome', '/privacy', '/terms'];

/**
 * A new psychologist goes through /welcome first (time zone, currency, schedule).
 * Admins and impersonated sessions are never redirected.
 */
export function OnboardingGate(): ReactNode {
  const { user } = useAuth();
  const { data: settings, isLoading } = useSettings();
  const { pathname } = useLocation();
  const applies = user?.role === 'user' && !user.impersonatedBy;
  if (applies && isLoading) return <FullPageSpin />;
  if (applies && settings && !settings.onboarded && !FREE.includes(pathname))
    return <Navigate to="/welcome" replace />;
  return (
    <>
      <Outlet />
      <LegalGate />
    </>
  );
}

/** Existing users accept a new version of the privacy policy & terms before going on. */
export function LegalGate(): ReactNode {
  const { user, reloadUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const open = !!user && user.legalAccepted === false && !user.impersonatedBy;
  const accept = async () => {
    setBusy(true);
    try {
      await api.post('/me/legal/accept', { version: LEGAL_VERSION });
      await reloadUser();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open}>
      <DialogContent
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="[&>button:last-child]:hidden"
      >
        <DialogTitle className="text-section font-semibold">{tx('Мы обновили документы')}</DialogTitle>
        <DialogDescription className="text-body text-muted-foreground">
          {tx('Чтобы продолжить, ознакомьтесь и примите новую редакцию')}{' '}
          <Link to="/privacy" target="_blank" className="text-cta hover:underline">
            {tx('политики конфиденциальности')}
          </Link>{' '}
          {tx('и')}{' '}
          <Link to="/terms" target="_blank" className="text-cta hover:underline">
            {tx('условий использования')}
          </Link>
          .
        </DialogDescription>
        <div className="mt-5 flex justify-end">
          <Button onClick={accept} loading={busy}>
            {tx('Принимаю')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** /welcome is only for those who still need it. */
export function WelcomeGuard({ children }: { children: ReactNode }): ReactNode {
  const { user } = useAuth();
  const { data: settings, isLoading } = useSettings();
  if (isLoading || !settings) return <FullPageSpin />;
  if (user?.role !== 'user' || settings.onboarded) return <Navigate to="/today" replace />;
  return children;
}
