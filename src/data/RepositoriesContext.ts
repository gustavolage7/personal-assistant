import { createContext, useContext } from 'react';
import type { Repositories } from './contracts';

export const RepositoriesContext = createContext<Repositories | null>(null);

/** Acesso aos repositórios a partir de hooks/componentes, sem conhecer o backend. */
export function useRepositories(): Repositories {
  const repositories = useContext(RepositoriesContext);
  if (!repositories) {
    throw new Error('useRepositories deve ser usado dentro de <AppProviders>.');
  }
  return repositories;
}
