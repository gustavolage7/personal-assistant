import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRepositories } from '@/data/RepositoriesContext';
import type { AuthSession, AuthStatus } from '@/domain/auth';
import { AuthContext, type AuthContextValue } from './AuthContext';

interface AuthState {
  status: AuthStatus;
  session: AuthSession | null;
}

/** Mantém o estado da sessão sincronizado com o provedor de autenticação. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { auth } = useRepositories();
  const [state, setState] = useState<AuthState>({ status: 'loading', session: null });

  useEffect(() => {
    let active = true;

    const apply = (session: AuthSession | null) => {
      if (!active) return;
      setState({ status: session ? 'authenticated' : 'anonymous', session });
    };

    auth.getSession().then(apply, () => apply(null));
    const unsubscribe = auth.onSessionChange(apply);

    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth]);

  const signOut = useCallback(() => auth.signOut(), [auth]);

  const value = useMemo<AuthContextValue>(() => ({ ...state, signOut }), [state, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
