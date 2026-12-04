import { Navigate, Outlet, useLocation } from 'react-router';
import { LoadingState } from '@/components/ui';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { paths } from '../paths';

/** Rotas públicas (login): quem já tem sessão vai para o app (ou para onde ia). */
export function PublicOnlyRoute() {
  const { status } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  if (status === 'loading') return <LoadingState label="Verificando sessão…" />;
  if (status === 'authenticated') {
    // Só redireciona para caminhos internos (evita open redirect).
    const target = from && from.startsWith('/') && !from.startsWith('//') ? from : paths.dashboard;
    return <Navigate to={target} replace />;
  }
  return <Outlet />;
}
