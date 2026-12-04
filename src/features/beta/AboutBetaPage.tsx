import { Card, ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useCurrentBetaNotice, useOwnProfile } from '@/features/account/hooks/accountQueries';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { getUserMessage } from '@/lib/errors';
import styles from './AboutBetaPage.module.css';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' });

/** "Sobre o Beta / Avisos importantes": texto oficial e versionado do aviso. */
export function AboutBetaPage() {
  useDocumentTitle('Sobre o Beta');
  const notice = useCurrentBetaNotice();
  const profile = useOwnProfile();

  return (
    <>
      <PageHeader title="Sobre o Beta" description="Avisos importantes sobre este ambiente de testes." />
      <Card className={styles.content}>
        <h2 className={styles.heading}>Aviso de ambiente experimental</h2>
        {notice.isPending && <LoadingState />}
        {notice.isError && (
          <ErrorState message={getUserMessage(notice.error)} onRetry={() => void notice.refetch()} />
        )}
        {notice.data && (
          <>
            <p>{notice.data.text}</p>
            <p className={styles.meta}>
              Versão {notice.data.version} · publicada em {dateFormatter.format(notice.data.publishedAt)}
              {profile.data?.betaNoticeVersionAccepted === notice.data.version && ' · você já confirmou a ciência'}
            </p>
          </>
        )}
      </Card>
      <Card className={styles.content}>
        <h2 className={styles.heading}>Regras de uso</h2>
        <ul className={styles.list}>
          <li>Use descrições genéricas ou fictícias, como “Ir ao médico”.</li>
          <li>Seus registros são privados por padrão.</li>
          <li>Notificações aparecem somente dentro do aplicativo.</li>
          <li>Perdeu o acesso? Solicite a redefinição ao responsável pelos testes.</li>
        </ul>
      </Card>
    </>
  );
}
