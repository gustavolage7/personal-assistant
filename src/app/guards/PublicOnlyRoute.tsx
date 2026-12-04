import { Navigate, Outlet } from 'react-router';
import { LoadingState } from '@/components/ui';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { paths } from '../paths';

/** Rotas públicas (login): quem já tem sessão vai direto ao app. */
export function PublicOnlyRoute() {
  const { status } = useAuth();

  if (status === 'loading') return <LoadingState label="Verificando sessão…" />;
  if (status === 'authenticated') return <Navigate to={paths.dashboard} replace />;
  return <Outlet />;
}
