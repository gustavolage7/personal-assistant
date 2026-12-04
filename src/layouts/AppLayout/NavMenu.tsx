import { NavLink } from 'react-router';
import { Badge } from '@/components/ui';
import { mainNavigation } from '@/app/navigation';
import { paths } from '@/app/paths';
import styles from './NavMenu.module.css';

/** Lista de navegação principal, compartilhada pela sidebar e pelo menu móvel. */
export function NavMenu({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Principal" className={styles.nav}>
      <ul className={styles.list}>
        {mainNavigation.map((item) => (
          <li key={item.id}>
            <NavLink
              to={item.to}
              end={item.to === paths.dashboard}
              className={({ isActive }) => [styles.link, isActive && styles.active].filter(Boolean).join(' ')}
              onClick={onNavigate}
            >
              <span>{item.label}</span>
              {!item.available && <Badge>em preparação</Badge>}
            </NavLink>
          </li>
        ))}
      </ul>
      <div className={styles.footer}>
        <NavLink
          to={paths.aboutBeta}
          className={({ isActive }) => [styles.link, isActive && styles.active].filter(Boolean).join(' ')}
          onClick={onNavigate}
        >
          Sobre o Beta
        </NavLink>
      </div>
    </nav>
  );
}
