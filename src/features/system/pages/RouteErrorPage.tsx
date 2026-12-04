import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { paths } from '@/app/paths';
import { getUserMessage } from '@/lib/errors';
import { NotFoundPage } from './NotFoundPage';
import styles from './SystemPage.module.css';

/** Erro inesperado durante a renderização de uma rota. */
export function RouteErrorPage() {
  const error = useRouteError();

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage />;
  }

  if (import.meta.env.DEV) {
    console.error(error);
  }

  return (
    <main className={styles.page} role="alert">
      <h1 className={styles.title}>Algo deu errado</h1>
      <p className={styles.text}>{getUserMessage(error)}</p>
      <Link to={paths.dashboard} reloadDocument>
        Recarregar o aplicativo
      </Link>
    </main>
  );
}
