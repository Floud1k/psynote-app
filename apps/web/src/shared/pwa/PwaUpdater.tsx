import { useEffect, useRef, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { toast } from '@/shared/ui';
import { tx } from '@/shared/i18n';

/** The app stays open for days: check for a new build hourly, not only on load. */
const CHECK_EVERY_MS = 60 * 60 * 1000;
const TOAST_ID = 'pwa-update';

/** Registers the service worker and offers "Обновить" when a new build is deployed. */
export function PwaUpdater(): ReactNode {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      registrationRef.current = registration;
      window.setInterval(() => {
        if (navigator.onLine) void registration.update();
      }, CHECK_EVERY_MS);
    },
  });

  useEffect(() => {
    if (!needRefresh) return;
    toast(tx('Доступна новая версия'), {
      id: TOAST_ID,
      duration: Infinity,
      action: {
        label: tx('Обновить'),
        onClick: () => {
          if (registrationRef.current?.waiting) void updateServiceWorker(true);
          else window.location.reload();
        },
      },
      cancel: { label: tx('Позже'), onClick: () => setNeedRefresh(false) },
    });
  }, [needRefresh, setNeedRefresh, updateServiceWorker]);

  return null;
}
