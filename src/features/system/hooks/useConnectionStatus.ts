import { useQuery } from '@tanstack/react-query';
import { useRepositories } from '@/data/RepositoriesContext';

export const connectionStatusQueryKey = ['system', 'connection-status'] as const;

/** Verifica se o backend (Supabase hoje) está acessível. */
export function useConnectionStatus() {
  const { systemStatus } = useRepositories();
  return useQuery({
    queryKey: connectionStatusQueryKey,
    queryFn: () => systemStatus.check(),
    staleTime: 60_000,
  });
}
