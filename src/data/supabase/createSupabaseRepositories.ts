import type { Repositories } from '@/data/contracts';
import type { PublicEnv } from '@/lib/env';
import { createSupabaseBrowserClient } from './client';
import { SupabaseAccountRepository } from './SupabaseAccountRepository';
import { SupabaseAgendaRepository } from './SupabaseAgendaRepository';
import { SupabaseAuthRepository } from './SupabaseAuthRepository';
import { SupabaseNotificationRepository } from './SupabaseNotificationRepository';
import { SupabaseSystemStatusRepository } from './SupabaseSystemStatusRepository';

/**
 * Composição dos adaptadores Beta. Para migrar para Laravel, cria-se um
 * `createLaravelRepositories(env)` com os mesmos contratos e troca-se apenas
 * a chamada em src/main.tsx.
 */
export function createSupabaseRepositories(env: PublicEnv): Repositories {
  const client = createSupabaseBrowserClient(env);
  return {
    auth: new SupabaseAuthRepository(client),
    account: new SupabaseAccountRepository(client),
    agenda: new SupabaseAgendaRepository(client),
    notifications: new SupabaseNotificationRepository(client),
    systemStatus: new SupabaseSystemStatusRepository(env),
  };
}
