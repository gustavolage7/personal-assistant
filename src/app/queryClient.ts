import { QueryClient } from '@tanstack/react-query';
import { isRetryable } from '@/lib/errors';

const MAX_RETRIES = 2;

/**
 * Estratégia de cache/queries:
 *  - dados considerados frescos por 30s (evita refetch a cada navegação);
 *  - novas tentativas somente para falhas transitórias (rede, timeout, 5xx);
 *    erros de permissão/validação não são repetidos;
 *  - mutations nunca são repetidas automaticamente (evita gravação duplicada).
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => failureCount < MAX_RETRIES && isRetryable(error),
      },
      mutations: {
        retry: false,
      },
    },
  });
}
