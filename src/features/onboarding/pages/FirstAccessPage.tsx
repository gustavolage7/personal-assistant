import { Navigate } from 'react-router';
import { Button, ErrorState, LoadingState } from '@/components/ui';
import { paths } from '@/app/paths';
import { useAccessState } from '@/features/account/hooks/accountQueries';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { getUserMessage } from '@/lib/errors';
import { NoticeStep } from '../components/NoticeStep';
import { TemporaryPasswordStep } from '../components/TemporaryPasswordStep';
import { AccountUnavailablePage } from './AccountUnavailablePage';
import styles from './Onboarding.module.css';

/**
 * Primeiro acesso obrigatório: (1) aviso do Beta → (2) troca da senha
 * provisória. Nenhum módulo é acessível antes de concluir; o banco aplica o
 * mesmo gate (private.is_onboarded) às requisições diretas.
 */
export function FirstAccessPage() {
  useDocumentTitle('Primeiro acesso');
  const access = useAccessState();
  const { signOut } = useAuth();

  if (access.status === 'pending') return <LoadingState />;
  if (access.status === 'error') {
    return <ErrorState message={getUserMessage(access.error)} onRetry={access.retry} />;
  }

  const { state } = access;
  if (state.kind === 'ready') return <Navigate to={paths.dashboard} replace />;
  if (state.kind === 'blocked' || state.kind === 'missing_profile') {
    return <AccountUnavailablePage reason={state.kind} />;
  }

  const step = state.kind === 'needs_notice' ? 1 : 2;

  return (
    <div className={styles.page}>
      <div>
        <p className={styles.step}>Passo {step} de 2</p>
        <h1 className={styles.title}>{step === 1 ? 'Bem-vindo ao Beta' : 'Defina sua senha'}</h1>
      </div>

      {state.kind === 'needs_notice' ? <NoticeStep notice={state.notice} /> : <TemporaryPasswordStep />}

      <Button variant="ghost" size="sm" onClick={() => void signOut()}>
        Sair e continuar depois
      </Button>
    </div>
  );
}
