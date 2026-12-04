import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import styles from './LoginPage.module.css';

/**
 * Placeholder da tela de login (doc 01). O formulário de e-mail/senha,
 * primeiro acesso e troca de senha provisória chegam na Etapa 3.
 * Não há cadastro público nem recuperação por e-mail no Beta.
 */
export function LoginPage() {
  useDocumentTitle('Entrar');

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Entrar</h1>
      <p className={styles.text}>
        O acesso ao Beta será liberado em breve. As contas são criadas pelo responsável pelos
        testes, que entrega a senha provisória por um canal privado.
      </p>
      <p className={styles.notice} role="note">
        <strong>Perdeu o acesso?</strong> Solicite a redefinição ao responsável pelos testes.
      </p>
    </div>
  );
}
