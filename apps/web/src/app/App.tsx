import type { ReactNode } from 'react';
import { RouterProvider } from 'react-router';
import { useTranslation } from 'react-i18next';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/shared/api/queryClient';
import { AuthProvider } from '@/shared/auth/AuthProvider';
import { LanguageSync } from '@/shared/i18n/useLanguageSync';
import { PwaUpdater } from '@/shared/pwa/PwaUpdater';
import { Toaster } from '@/shared/ui';
import { router } from './router';

const queryClient = createQueryClient();

export function App(): ReactNode {
  // Instant language switches re-render every screen in the new language.
  const { i18n } = useTranslation();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LanguageSync />
        <RouterProvider key={i18n.language} router={router} />
      </AuthProvider>
      <Toaster />
      <PwaUpdater />
    </QueryClientProvider>
  );
}
