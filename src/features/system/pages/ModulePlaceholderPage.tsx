import { Badge, Card, PageHeader } from '@/components/ui';
import { getNavItem, type ModuleId } from '@/app/navigation';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import styles from './ModulePlaceholderPage.module.css';

/**
 * Página de módulo ainda não implementado. Mostra claramente que está em
 * preparação, sem simular funcionalidades (doc 01).
 */
export function ModulePlaceholderPage({ moduleId }: { moduleId: ModuleId }) {
  const item = getNavItem(moduleId);
  useDocumentTitle(item.label);

  return (
    <>
      <PageHeader title={item.label} description={item.description} />
      <Card className={styles.card}>
        <Badge tone="info">Em preparação</Badge>
        <p>
          Este módulo ainda não está disponível
          {item.stage ? ` e será liberado na etapa ${item.stage} do Beta` : ''}.
        </p>
      </Card>
    </>
  );
}
