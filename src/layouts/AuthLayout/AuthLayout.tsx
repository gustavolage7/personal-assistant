import { Outlet } from 'react-router';
import { Badge } from '@/components/ui';
import styles from './AuthLayout.module.css';

/** Layout das telas públicas (login). */
export function AuthLayout() {
  return (
    <div className={styles.page}>
      <main className={styles.card}>
        <div className={styles.brand}>
          <span>Assistente Pessoal</span>
          <Badge tone="warning">Beta</Badge>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
