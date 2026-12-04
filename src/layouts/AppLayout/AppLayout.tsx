import { useState } from 'react';
import { Link, Outlet } from 'react-router';
import { Badge, Button, Drawer, useToast } from '@/components/ui';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { paths } from '@/app/paths';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { OfflineBanner } from '@/features/system/components/OfflineBanner';
import { getUserMessage } from '@/lib/errors';
import { NavMenu } from './NavMenu';
import styles from './AppLayout.module.css';

/** Shell autenticado: topbar, navegação lateral (desktop) ou gaveta (celular). */
export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { status, signOut } = useAuth();
  const toast = useToast();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } catch (error) {
      toast.show({ tone: 'error', title: 'Não foi possível sair', description: getUserMessage(error) });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className={styles.shell}>
      <a href="#conteudo" className={styles.skipLink}>
        Pular para o conteúdo
      </a>

      <header className={styles.topbar}>
        <Button
          variant="ghost"
          className={styles.menuButton}
          aria-label="Abrir menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          ☰
        </Button>
        <Link to={paths.dashboard} className={styles.brand}>
          Assistente Pessoal
        </Link>
        <Badge tone="warning">Beta</Badge>
        <div className={styles.topbarActions}>
          {status === 'authenticated' && <NotificationBell />}
          {status === 'authenticated' && (
            <Button variant="secondary" size="sm" loading={signingOut} onClick={handleSignOut}>
              Sair
            </Button>
          )}
        </div>
      </header>

      <div className={styles.betaBanner} role="note">
        Ambiente experimental: use somente dados fictícios ou genéricos.{' '}
        <Link to={paths.aboutBeta}>Saiba mais</Link>
      </div>
      <OfflineBanner />

      <div className={styles.body}>
        <aside className={styles.sidebar}>
          <NavMenu />
        </aside>

        <Drawer open={menuOpen} onOpenChange={setMenuOpen} title="Menu">
          <NavMenu onNavigate={() => setMenuOpen(false)} />
        </Drawer>

        <main id="conteudo" className={styles.main} tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
