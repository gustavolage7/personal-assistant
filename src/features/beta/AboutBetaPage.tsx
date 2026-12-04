import { Card, PageHeader } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import styles from './AboutBetaPage.module.css';

/**
 * "Sobre o Beta / Avisos importantes". O texto oficial e versionado do aviso
 * de primeiro acesso ficará no banco (beta_notice_versions) a partir da
 * Etapa 3; esta página resume as regras do ambiente experimental.
 */
export function AboutBetaPage() {
  useDocumentTitle('Sobre o Beta');

  return (
    <>
      <PageHeader
        title="Sobre o Beta"
        description="Avisos importantes sobre este ambiente de testes."
      />
      <Card className={styles.content}>
        <h2 className={styles.heading}>Ambiente experimental</h2>
        <p>
          Este aplicativo é um Beta fechado para avaliar funcionalidades, navegação e utilidade.
        </p>
        <ul className={styles.list}>
          <li>
            Não insira diagnósticos, medicamentos reais, dados bancários, documentos pessoais, senhas,
            dados de crianças ou outras informações sensíveis.
          </li>
          <li>Use descrições genéricas ou fictícias, como “Ir ao médico”.</li>
          <li>Registros podem sofrer alterações, indisponibilidade ou exclusão ao fim dos testes.</li>
          <li>Notificações aparecem somente dentro do aplicativo, não por e-mail ou celular.</li>
          <li>Seus registros são privados por padrão.</li>
        </ul>
        <p>
          Encontrou um problema ou tem uma sugestão? O menu <strong>Feedback</strong> estará
          disponível em breve. Perdeu o acesso? Solicite a redefinição ao responsável pelos testes.
        </p>
      </Card>
    </>
  );
}
