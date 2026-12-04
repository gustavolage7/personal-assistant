import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRepositories } from '@/data/RepositoriesContext';
import type { AuthSession, AuthStatus } from '@/domain/auth';
import { AuthContext, type AuthContextValue } from './AuthContext';

interface AuthState {
  status: AuthStatus;
  session: AuthSession | null;
  sessionExpired: boolean;
}

/** Mantém o estado da sessão sincronizado com o provedor de autenticação. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { auth } = useRepositories();
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: 'loading', session: null, sessionExpired: false });
  const userIdRef = useRef<string | null>(null);
  const signingOutRef = useRef(false);

  useEffect(() => {
    let active = true;

    const apply = (session: AuthSession | null) => {
      if (!active) return;
      const previousUserId = userIdRef.current;
      const nextUserId = session?.userId ?? null;

      // Troca de usuário (ou logout): descarta todo o cache de dados para
      // que informações de uma conta nunca apareçam para outra.
      if (previousUserId !== nextUserId) queryClient.clear();

      const expired = previousUserId !== null && nextUserId === null && !signingOutRef.current;
      signingOutRef.current = false;
      userIdRef.current = nextUserId;

      setState((current) => ({
        status: session ? 'authenticated' : 'anonymous',
        session,
        sessionExpired: session ? false : expired || (current.sessionExpired && current.status === 'anonymous'),
      }));
    };

    auth.getSession().then(apply, () => apply(null));
    const unsubscribe = auth.onSessionChange(apply);

    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth, queryClient]);

  const signOut = useCallback(async () => {
    signingOutRef.current = true;
    try {
      await auth.signOut();
    } catch (error) {
      signingOutRef.current = false;
      throw error;
    }
  }, [auth]);

  const value = useMemo<AuthContextValue>(() => ({ ...state, signOut }), [state, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
