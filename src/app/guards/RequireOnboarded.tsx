import { Navigate, Outlet } from 'react-router';
import { ErrorState, LoadingState } from '@/components/ui';
import { useAccessState } from '@/features/account/hooks/accountQueries';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { AccountUnavailablePage } from '@/features/onboarding/pages/AccountUnavailablePage';
import { isDevShellPreview } from '@/lib/env';
import { getUserMessage } from '@/lib/errors';
import { paths } from '../paths';

/**
 * Rotas do app exigem: sessão + perfil ativo + aviso vigente aceito + senha
 * provisória trocada (doc 03). Barreira de navegação; o banco aplica o mesmo
 * gate aos dados.
 */
export function RequireOnboarded({ allowDevPreview = isDevShellPreview }: { allowDevPreview?: boolean }) {
  const { status } = useAuth();
  const access = useAccessState();

  if (status === 'anonymous' && allowDevPreview) return <Outlet />;
  if (access.status === 'pending') return <LoadingState label="Carregando sua conta…" />;
  if (access.status === 'error') {
    return <ErrorState message={getUserMessage(access.error)} onRetry={access.retry} />;
  }

  switch (access.state.kind) {
    case 'ready':
      return <Outlet />;
    case 'blocked':
    case 'missing_profile':
      return <AccountUnavailablePage reason={access.state.kind} />;
    case 'needs_notice':
    case 'needs_password':
      return <Navigate to={paths.firstAccess} replace />;
  }
}
