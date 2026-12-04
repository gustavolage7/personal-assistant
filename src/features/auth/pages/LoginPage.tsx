import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button, FormAlert, PasswordField, TextField } from '@/components/ui';
import { useRepositories } from '@/data/RepositoriesContext';
import { loginSchema } from '@/features/account/schemas';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { getUserMessage } from '@/lib/errors';
import { fieldErrors } from '@/lib/validation';
import { useAuth } from '../hooks/useAuth';
import { useLoginThrottle } from '../hooks/useLoginThrottle';
import styles from './LoginPage.module.css';

/**
 * Login com e-mail e senha para contas criadas pelo responsável pelos testes.
 * Sem "Criar conta" e sem recuperação por e-mail (Beta fechado).
 * Após o login, os guards de rota levam ao primeiro acesso, se necessário.
 */
export function LoginPage() {
  useDocumentTitle('Entrar');
  const { auth } = useRepositories();
  const { sessionExpired } = useAuth();
  const throttle = useLoginThrottle();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const signIn = useMutation({
    mutationFn: (input: { email: string; password: string }) => auth.signInWithPassword(input.email, input.password),
    onSuccess: () => throttle.reset(),
    onError: () => throttle.registerFailure(),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (signIn.isPending || throttle.locked) return;

    const parsed = loginSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    signIn.mutate(parsed.data);
  }

  const busy = signIn.isPending || signIn.isSuccess;

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Entrar</h1>

      {sessionExpired && !signIn.isError && (
        <FormAlert tone="info">Sua sessão terminou. Entre novamente para continuar.</FormAlert>
      )}
      {signIn.isError && !throttle.locked && <FormAlert>{getUserMessage(signIn.error)}</FormAlert>}
      {throttle.locked && (
        <FormAlert>
          Muitas tentativas sem sucesso. Aguarde {throttle.secondsLeft}s para tentar novamente.
        </FormAlert>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <TextField
          label="E-mail"
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          required
          value={values.email}
          onChange={(event) => setValues((v) => ({ ...v, email: event.target.value }))}
          error={errors.email}
          disabled={busy}
        />
        <PasswordField
          label="Senha"
          name="password"
          autoComplete="current-password"
          required
          value={values.password}
          onChange={(event) => setValues((v) => ({ ...v, password: event.target.value }))}
          error={errors.password}
          disabled={busy}
        />
        <Button type="submit" loading={busy} disabled={throttle.locked}>
          Entrar
        </Button>
      </form>

      <p className={styles.notice} role="note">
        <strong>Perdeu o acesso?</strong> Solicite a redefinição ao responsável pelos testes.
      </p>
    </div>
  );
}
