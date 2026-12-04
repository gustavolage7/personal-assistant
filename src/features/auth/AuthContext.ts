import { createContext } from 'react';
import type { AuthSession, AuthStatus } from '@/domain/auth';

export interface AuthContextValue {
  status: AuthStatus;
  session: AuthSession | null;
  /** A sessão terminou sem o usuário sair (token expirado/revogado). */
  sessionExpired: boolean;
  signOut(): Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
