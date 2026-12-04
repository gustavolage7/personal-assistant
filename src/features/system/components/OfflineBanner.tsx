import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import styles from './OfflineBanner.module.css';

/** Aviso amigável quando o navegador perde a conexão. */
export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div className={styles.banner} role="alert">
      Você está sem conexão com a internet. Algumas informações podem não carregar.
    </div>
  );
}
