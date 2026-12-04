import type { AuthSession } from '@/domain/auth';

/**
 * Contrato de autenticação. A implementação Beta usa Supabase Auth
 * (src/data/supabase); uma futura API Laravel implementará a mesma interface.
 * Login, troca de senha e primeiro acesso serão adicionados na Etapa 3.
 */
export interface AuthRepository {
  getSession(): Promise<AuthSession | null>;
  /** Notifica mudanças de sessão (login, logout, refresh). Retorna a função de cancelamento. */
  onSessionChange(listener: (session: AuthSession | null) => void): () => void;
  signOut(): Promise<void>;
}
