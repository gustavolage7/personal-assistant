import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import styles from './SystemPage.module.css';

export function NotFoundPage() {
  useDocumentTitle('Página não encontrada');
  return (
    <main className={styles.page}>
      <p className={styles.code} aria-hidden="true">
        404
      </p>
      <h1 className={styles.title}>Página não encontrada</h1>
      <p className={styles.text}>O endereço acessado não existe ou foi movido.</p>
      <Link to={paths.dashboard}>Voltar ao início</Link>
    </main>
  );
}
