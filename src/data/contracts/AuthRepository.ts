import type { AuthSession } from '@/domain/auth';

/**
 * Contrato de autenticação. A implementação Beta usa Supabase Auth
 * (src/data/supabase); uma futura API Laravel implementará a mesma interface.
 * Não há cadastro público nem recuperação por e-mail no Beta.
 *
 * Erros: lança `AppError` com códigos como 'invalid_credentials',
 * 'rate_limited', 'weak_password', 'same_password', 'network'.
 */
export interface AuthRepository {
  getSession(): Promise<AuthSession | null>;
  /** Notifica mudanças de sessão (login, logout, refresh). Retorna a função de cancelamento. */
  onSessionChange(listener: (session: AuthSession | null) => void): () => void;
  signInWithPassword(email: string, password: string): Promise<AuthSession>;
  /** Confirma a senha atual da conta logada (reautenticação antes de trocar a senha). */
  verifyCurrentPassword(password: string): Promise<void>;
  /** Troca a senha da conta logada. O servidor libera a trava de senha provisória. */
  updatePassword(newPassword: string): Promise<void>;
  signOut(): Promise<void>;
}
