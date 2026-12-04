import { Badge, Card, ErrorState, Spinner } from '@/components/ui';
import { getUserMessage } from '@/lib/errors';
import { useConnectionStatus } from '../hooks/useConnectionStatus';
import styles from './ConnectionStatusCard.module.css';

const timeFormatter = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' });

export function ConnectionStatusCard() {
  const { data, error, isPending, isError, refetch, isFetching } = useConnectionStatus();

  return (
    <Card aria-labelledby="connection-status-title">
      <div className={styles.header}>
        <h2 id="connection-status-title" className={styles.title}>
          Conexão com o servidor
        </h2>
        {isPending && <Spinner size="sm" label="Verificando conexão" />}
        {data && <Badge tone="success">Conectado</Badge>}
        {isError && <Badge tone="danger">Indisponível</Badge>}
      </div>

      {data && (
        <p className={styles.text}>Última verificação às {timeFormatter.format(data.checkedAt)}.</p>
      )}
      {isError && (
        <ErrorState
          title="Sem conexão com o servidor"
          message={getUserMessage(error)}
          onRetry={() => void refetch()}
          retrying={isFetching}
        />
      )}
    </Card>
  );
}
