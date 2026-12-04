import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useUnreadCount } from '../hooks/notificationQueries';
import styles from './NotificationBell.module.css';

/** Sino da barra superior com o número de notificações não lidas. */
export function NotificationBell() {
  const { data: count = 0 } = useUnreadCount();
  const label = count > 0 ? `Notificações: ${count} não lida${count > 1 ? 's' : ''}` : 'Notificações';
  return (
    <Link to={paths.notifications} className={styles.bell} aria-label={label} title={label}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      {count > 0 && (
        <span className={styles.count} aria-hidden="true">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
