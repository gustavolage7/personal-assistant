/**
 * Sessão autenticada, independente do provedor (Supabase hoje, API Laravel
 * no futuro). Contém apenas o necessário para a interface; tokens não saem
 * da camada de dados.
 */
export interface AuthSession {
  userId: string;
  email: string | null;
  /** Momento de expiração do token de acesso, quando conhecido. */
  expiresAt: Date | null;
}

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';
