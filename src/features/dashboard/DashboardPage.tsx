import { Link } from 'react-router';
import { Badge, Card, PageHeader } from '@/components/ui';
import { mainNavigation } from '@/app/navigation';
import { ConnectionStatusCard } from '@/features/system/components/ConnectionStatusCard';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import styles from './DashboardPage.module.css';

/** Placeholder do dashboard (doc 01). Conteúdo real chega com os módulos. */
export function DashboardPage() {
  useDocumentTitle('Início');
  const modules = mainNavigation.filter((item) => item.id !== 'dashboard');

  return (
    <>
      <PageHeader
        title="Início"
        description="Bem-vindo ao Beta do Assistente Pessoal. Os módulos são independentes: use apenas os que fizerem sentido para você."
      />

      <div className={styles.layout}>
        <ConnectionStatusCard />

        <section aria-labelledby="modules-title">
          <h2 id="modules-title" className={styles.sectionTitle}>
            Módulos
          </h2>
          <ul className={styles.grid}>
            {modules.map((item) => (
              <li key={item.id}>
                <Card as="article" className={styles.moduleCard}>
                  <div className={styles.moduleHeader}>
                    <h3 className={styles.moduleTitle}>
                      <Link to={item.to} className={styles.moduleLink}>
                        {item.label}
                      </Link>
                    </h3>
                    {!item.available && <Badge>em preparação</Badge>}
                  </div>
                  <p className={styles.moduleText}>{item.description}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
