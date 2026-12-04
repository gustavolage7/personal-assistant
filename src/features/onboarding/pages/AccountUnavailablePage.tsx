import { useState } from 'react';
import { Button } from '@/components/ui';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import styles from './Onboarding.module.css';

/** Conta bloqueada ou sem perfil: nenhum módulo é acessível. */
export function AccountUnavailablePage({ reason }: { reason: 'blocked' | 'missing_profile' }) {
  useDocumentTitle('Acesso indisponível');
  const { signOut } = useAuth();
  const [leaving, setLeaving] = useState(false);

  return (
    <div className={styles.page} role="alert">
      <h1 className={styles.title}>Acesso indisponível</h1>
      <p className={styles.text}>
        {reason === 'blocked'
          ? 'Esta conta está bloqueada no momento.'
          : 'Não foi possível carregar o perfil desta conta.'}{' '}
        Fale com o responsável pelos testes.
      </p>
      <Button
        variant="secondary"
        loading={leaving}
        onClick={() => {
          setLeaving(true);
          void signOut().finally(() => setLeaving(false));
        }}
      >
        Sair
      </Button>
    </div>
  );
}
