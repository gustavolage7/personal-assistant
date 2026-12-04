import { Navigate, Outlet, useLocation } from 'react-router';
import { LoadingState } from '@/components/ui';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { isDevShellPreview } from '@/lib/env';
import { paths } from '../paths';

/**
 * Protege as rotas privadas. É uma barreira de NAVEGAÇÃO, não de segurança:
 * a proteção dos dados é feita pelo banco (RLS). A Etapa 3 acrescenta as
 * verificações de perfil ativo, aviso aceito e senha trocada.
 */
export function RequireAuth({ allowDevPreview = isDevShellPreview }: { allowDevPreview?: boolean }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <LoadingState label="Verificando sessão…" />;
  }

  if (status === 'anonymous' && !allowDevPreview) {
    return <Navigate to={paths.login} replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
