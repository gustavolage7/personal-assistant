import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';
import type { Repositories } from '@/data/contracts';
import { AppProviders } from './providers/AppProviders';
import { appRoutes } from './routes';

export function App({ repositories }: { repositories: Repositories }) {
  const [router] = useState(() => createBrowserRouter(appRoutes));

  return (
    <AppProviders repositories={repositories}>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
