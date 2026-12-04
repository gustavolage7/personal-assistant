import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ToastProvider } from '@/components/ui';
import type { Repositories } from '@/data/contracts';
import { RepositoriesContext } from '@/data/RepositoriesContext';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { createQueryClient } from '../queryClient';

interface AppProvidersProps {
  repositories: Repositories;
  /** Permite injetar um QueryClient nos testes. */
  queryClient?: QueryClient;
  children: ReactNode;
}

/** Composição de providers: dados → cache de queries → toasts → sessão. */
export function AppProviders({ repositories, queryClient, children }: AppProvidersProps) {
  const [client] = useState(() => queryClient ?? createQueryClient());

  return (
    <RepositoriesContext.Provider value={repositories}>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </RepositoriesContext.Provider>
  );
}
