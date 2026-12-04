import { Link } from 'react-router';
import { Card, ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { paths } from '@/app/paths';
import { useOwnProfile } from '@/features/account/hooks/accountQueries';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { getUserMessage } from '@/lib/errors';
import { ChangePasswordForm } from '../components/ChangePasswordForm';
import { ProfileForm } from '../components/ProfileForm';
import styles from './SettingsPage.module.css';

/** Configurações básicas da conta (doc 03). Grupos e privacidade: Etapa 4. */
export function SettingsPage() {
  useDocumentTitle('Configurações');
  const { session } = useAuth();
  const profile = useOwnProfile();

  return (
    <>
      <PageHeader title="Configurações" description="Seu perfil, preferências e segurança da conta." />
      <div className={styles.sections}>
        <Card aria-labelledby="settings-profile">
          <h2 id="settings-profile" className={styles.heading}>
            Perfil
          </h2>
          {session?.email && (
            <p className={styles.muted}>
              Conta: <strong>{session.email}</strong>
            </p>
          )}
          {profile.isPending && <LoadingState />}
          {profile.isError && (
            <ErrorState message={getUserMessage(profile.error)} onRetry={() => void profile.refetch()} />
          )}
          {profile.data && <ProfileForm key={profile.data.updatedAt.getTime()} profile={profile.data} />}
        </Card>

        <Card aria-labelledby="settings-password">
          <h2 id="settings-password" className={styles.heading}>
            Senha
          </h2>
          <ChangePasswordForm />
        </Card>

        <Card aria-labelledby="settings-beta">
          <h2 id="settings-beta" className={styles.heading}>
            Sobre o Beta
          </h2>
          <p className={styles.muted}>
            Releia o aviso de ambiente experimental e as regras de uso.{' '}
            <Link to={paths.aboutBeta}>Abrir “Sobre o Beta”</Link>
          </p>
        </Card>
      </div>
    </>
  );
}
