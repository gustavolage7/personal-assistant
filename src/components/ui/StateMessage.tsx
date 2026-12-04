import type { ReactNode } from 'react';
import { Button } from './Button';
import { Spinner } from './Spinner';
import styles from './StateMessage.module.css';

/** Estado de carregamento padrão para páginas e seções. */
export function LoadingState({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className={styles.state}>
      <Spinner label={label} />
      <p className={styles.description} aria-hidden="true">
        {label}
      </p>
    </div>
  );
}

/** Estado vazio: ausência de dados não é erro. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={styles.state}>
      <p className={styles.title}>{title}</p>
      {description && <p className={styles.description}>{description}</p>}
      {action}
    </div>
  );
}

/** Estado de erro com mensagem amigável e ação opcional de nova tentativa. */
export function ErrorState({
  title = 'Algo deu errado',
  message,
  onRetry,
  retrying = false,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div className={`${styles.state} ${styles.error}`} role="alert">
      <p className={styles.title}>{title}</p>
      <p className={styles.description}>{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} loading={retrying}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}
