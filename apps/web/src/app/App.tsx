import type { ReactNode } from 'react';
import { RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/shared/api/queryClient';
import { AuthProvider } from '@/shared/auth/AuthProvider';
import { PwaUpdater } from '@/shared/pwa/PwaUpdater';
import { Toaster } from '@/shared/ui';
import { router } from './router';

const queryClient = createQueryClient();

export function App(): ReactNode {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
      <Toaster />
      <PwaUpdater />
    </QueryClientProvider>
  );
}
