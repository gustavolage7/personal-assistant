import styles from './SystemPage.module.css';

/**
 * Exibida quando as variáveis públicas obrigatórias estão ausentes ou
 * inválidas. Em produção, mostra apenas mensagem genérica.
 */
export function ConfigErrorScreen({ issues }: { issues: string[] }) {
  return (
    <main className={styles.page} role="alert">
      <h1 className={styles.title}>Aplicativo não configurado</h1>
      <p className={styles.text}>
        O aplicativo não está configurado corretamente. Contate o responsável pelos testes.
      </p>
      {import.meta.env.DEV && (
        <div className={styles.details}>
          <p>
            <strong>Desenvolvimento:</strong> revise o arquivo <code>.env.local</code> (veja{' '}
            <code>.env.example</code>):
          </p>
          <ul>
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}
